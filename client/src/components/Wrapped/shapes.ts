/**
 * Every shape is the same kind of outline: COLUMNS points along its top edge from left to right, then as many back
 * along the bottom. Two shapes therefore always match point for point, and any of them can move into any other.
 */
const COLUMNS = 220;
const POINTS = COLUMNS * 2;

export const SHAPE_COLUMNS = COLUMNS;
export const SHAPE_LENGTH = POINTS * 2;

export type Shape = Float32Array;

export interface Box {
    x: number;
    y: number;
    w: number;
    h: number;
}

export const clamp = (low: number, value: number, high: number) => Math.max(low, Math.min(high, value));

/** Where the bottom point under column `column` sits in a shape. */
export const bottomIndex = (column: number) => (POINTS - 1 - column) * 2;

function outline(at: (u: number, column: number) => { x: number; top: number; bottom: number }): Shape {
    const shape = new Float32Array(SHAPE_LENGTH);
    for (let column = 0; column < COLUMNS; column++) {
        const { x, top, bottom } = at(column / (COLUMNS - 1), column);
        const below = bottomIndex(column);
        shape[column * 2] = x;
        shape[column * 2 + 1] = top;
        shape[below] = x;
        shape[below + 1] = bottom;
    }
    return shape;
}

export const area = (box: Pick<Box, 'x' | 'w'>, top: (u: number) => number, bottom: (u: number) => number) =>
    outline((u) => ({ x: box.x + box.w * u, top: top(u), bottom: bottom(u) }));

export const rectangle = (box: Box) =>
    area(
        box,
        () => box.y,
        () => box.y + box.h,
    );

/** A smooth line through evenly spaced values that never swings past them. Read it with 0 to 1. */
export function spline(values: number[]): (u: number) => number {
    const count = values.length;
    if (count < 2) {
        return () => values[0] ?? 0;
    }
    const steps = values.slice(1).map((value, i) => value - values[i]);
    const slopes = values.map((_, i) => {
        if (i === 0) {
            return steps[0];
        }
        if (i === count - 1) {
            return steps[count - 2];
        }
        const [before, after] = [steps[i - 1], steps[i]];
        return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
    });

    return (u) => {
        const x = clamp(0, u, 1) * (count - 1);
        const i = Math.min(count - 2, Math.floor(x));
        const t = x - i;
        const t2 = t * t;
        const t3 = t2 * t;
        return (
            (2 * t3 - 3 * t2 + 1) * values[i] +
            (t3 - 2 * t2 + t) * slopes[i] +
            (3 * t2 - 2 * t3) * values[i + 1] +
            (t3 - t2) * slopes[i + 1]
        );
    };
}

/** Layers stacked around the middle of the box, so each is as thick as its value. */
export function stream(series: number[][], box: Box): Shape[] {
    const totals = series[0].map((_, i) => series.reduce((sum, values) => sum + values[i], 0));
    const scale = box.h / Math.max(...totals, Number.EPSILON);
    const middle = box.y + box.h / 2;
    const lines = series.map(spline);
    const thickness = (layer: number, u: number) => Math.max(0, lines[layer](u));
    const top = (layer: number, u: number) => {
        let sum = 0;
        let above = 0;
        lines.forEach((_, i) => {
            const value = thickness(i, u);
            sum += value;
            above += i < layer ? value : 0;
        });
        return middle + (above - sum / 2) * scale;
    };
    return series.map((_, layer) =>
        area(
            box,
            (u) => top(layer, u),
            (u) => top(layer, u) + thickness(layer, u) * scale,
        ),
    );
}

interface BarsOptions {
    values: number[];
    x: number;
    width: number;
    base: number;
    /** Pixels per unit of value. */
    scale: number;
    /** The part of a bar's room left empty beside it. */
    gap?: number;
    /** The size of a square: the edges of bars wide enough fall between two squares. */
    pitch: number;
}

/** All bars of a chart as one shape, so that a wave can turn into bars. */
export function bars({ values, x, width, base, scale, gap = 0.16, pitch }: BarsOptions): Shape {
    const count = values.length;
    const room = width / count;
    return outline((_, column) => {
        const bar = Math.min(count - 1, Math.floor((column * count) / COLUMNS));
        const first = Math.ceil((bar * COLUMNS) / count);
        const last = Math.ceil(((bar + 1) * COLUMNS) / count) - 1;
        const snapped = room >= 3 * pitch - 0.01;
        const left = x + bar * room + (snapped ? 0 : (room * gap) / 2);
        const right = snapped
            ? left + room - Math.max(1, Math.round((room * gap) / pitch)) * pitch
            : x + (bar + 1) * room - (room * gap) / 2;
        const across = clamp(0, (column - first - 1) / Math.max(1, last - first - 2), 1);
        const isEdge = column === first || column === last;
        return {
            x: column === last ? right : left + across * (right - left),
            top: isEdge ? base : base - values[bar] * scale,
            bottom: base,
        };
    });
}
