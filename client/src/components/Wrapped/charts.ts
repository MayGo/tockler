import { Tone } from './palette';
import { drawText, fontOf, squarePitch, TextStyle } from './paint';
import { area, bars, Box, clamp, rectangle, Shape, spline, stream } from './shapes';

/** The room a chart gets, and what it needs to know to fit in. */
export interface Frame {
    /** Width of the whole stage: sizes of text and squares follow from it. */
    width: number;
    box: Box;
    context: CanvasRenderingContext2D;
    /** The colour a tone has on this slide, for a key beside the chart. */
    colourOf: (tone: Tone) => string;
}

export interface Drawing {
    shapes: { outline: Shape; tone: Tone }[];
    /** Writes on the frame's context, in the fill colour already set. */
    labels: () => void;
    /** What to say about the place under the pointer. */
    tip?: (x: number) => string;
}

export type Chart = (frame: Frame) => Drawing;

const NARROW = 600;
const LABEL_GAP = 9;
/** A few rows would otherwise grow into slabs. */
const MAX_ROW_HEIGHT = 96;

const snap = (value: number, pitch: number) => Math.round(value / pitch) * pitch;

/** Narrows and shifts a box so that each of `count` columns is a whole number of squares wide. */
function onGrid(box: Box, count: number, pitch: number): Box {
    const squares = Math.floor(box.w / count / pitch);
    if (squares < 3) {
        return box;
    }
    const w = squares * pitch * count;
    return { ...box, x: snap(box.x + (box.w - w) / 2, pitch), w };
}

const textWidth = (context: CanvasRenderingContext2D, text: string, style: Pick<TextStyle, 'size' | 'weight'>) => {
    context.font = fontOf(style);
    return context.measureText(text).width;
};

/** The style, smaller where that is what it takes to fit the room. */
function fitted(context: CanvasRenderingContext2D, text: string, room: number, style: TextStyle): TextStyle {
    const width = textWidth(context, text, style);
    return width <= room ? style : { ...style, size: Math.max(14, (style.size * room) / width) };
}

function shorten(context: CanvasRenderingContext2D, text: string, room: number, style: TextStyle) {
    if (textWidth(context, text, style) <= room) {
        return text;
    }
    let length = text.length;
    while (length > 1 && textWidth(context, `${text.slice(0, length)}…`, style) > room) {
        length--;
    }
    return `${text.slice(0, length).trimEnd()}…`;
}

const columnAt = (x: number, box: Box, count: number) => clamp(0, Math.floor(((x - box.x) / box.w) * count), count - 1);

export interface Row {
    name: string;
    value: number;
    label: string;
}

/** Bars from left to right, longest first, with the first one picked out. */
export const ranking =
    (rows: Row[]): Chart =>
    (frame) => {
        const { box, width, context } = frame;
        const pitch = squarePitch(frame.width);
        const isNarrow = width < NARROW;
        const nameStyle: TextStyle = { size: isNarrow ? 12.5 : 15, weight: 600, align: isNarrow ? 'left' : 'right' };
        const valueStyle = (i: number): TextStyle => ({
            size: isNarrow ? 13 : i ? 15 : 21,
            weight: i ? 600 : 700,
        });

        const longestName = Math.max(...rows.map((row) => textWidth(context, row.name, nameStyle)));
        const nameRoom = isNarrow ? 0 : Math.min(340, box.w * 0.38, longestName + 24);
        const valueRoom = Math.max(...rows.map((row, i) => textWidth(context, row.label, valueStyle(i)))) + 14;
        const rowHeight = isNarrow
            ? Math.min(box.h / rows.length, MAX_ROW_HEIGHT)
            : snap(Math.min(box.h / rows.length, MAX_ROW_HEIGHT), pitch);
        const above = isNarrow ? 18 : 0;
        const most = Math.max(...rows.map((row) => row.value), Number.EPSILON);
        const left = snap(box.x + nameRoom, pitch);
        const barHeight = isNarrow
            ? Math.max(pitch, snap((rowHeight - above) * 0.72, pitch))
            : rowHeight - Math.max(1, Math.round((rowHeight * 0.22) / pitch)) * pitch;

        const barOf = (row: Row, i: number): Box => ({
            x: left,
            y: snap(box.y + i * rowHeight + above, pitch),
            w: Math.max(pitch, ((box.x + box.w - left - valueRoom) * row.value) / most),
            h: barHeight,
        });

        return {
            shapes: rows.map((row, i) => ({ outline: rectangle(barOf(row, i)), tone: i ? 'dim' : 0 })),
            labels: () =>
                rows.forEach((row, i) => {
                    const bar = barOf(row, i);
                    const middle = bar.y + bar.h / 2 + 1;
                    if (isNarrow) {
                        drawText(context, shorten(context, row.name, box.w, nameStyle), box.x, bar.y - 9, nameStyle);
                    } else {
                        const name = shorten(context, row.name, nameRoom - 16, nameStyle);
                        drawText(context, name, bar.x - 14, middle, nameStyle);
                    }
                    drawText(context, row.label, bar.x + bar.w + 10, middle, valueStyle(i));
                }),
        };
    };

export interface Column {
    /** Under the column. Empty for none. */
    name: string;
    value: number;
    /** Over the column. Shown for the picked ones, or for all when there is room. */
    label: string;
    tip: string;
}

interface ColumnsOptions {
    /** The column in the other colour. */
    picked: number;
    showAll?: boolean;
    /** On a narrow window only every n-th name is written. */
    narrowStep?: number;
}

export const columns =
    (items: Column[], { picked, showAll = false, narrowStep = 1 }: ColumnsOptions): Chart =>
    (frame) => {
        const { width, context } = frame;
        const pitch = squarePitch(frame.width);
        const isNarrow = width < NARROW;
        const box = onGrid({ ...frame.box, y: frame.box.y + 30, h: frame.box.h - 56 }, items.length, pitch);
        const most = Math.max(...items.map((item) => item.value), Number.EPSILON);
        const base = box.y + box.h;
        const room = box.w / items.length;
        const scale = box.h / most;
        const only = (keep: (i: number) => boolean) =>
            bars({
                values: items.map((item, i) => (keep(i) ? item.value : 0)),
                x: box.x,
                width: box.w,
                base,
                scale,
                pitch,
            });

        return {
            shapes: [
                { outline: only((i) => i !== picked), tone: 0 },
                { outline: only((i) => i === picked), tone: 1 },
            ],
            labels: () =>
                items.forEach((item, i) => {
                    const middle = box.x + (i + 0.5) * room;
                    const isPicked = i === picked;
                    if (item.name && (!isNarrow || i % narrowStep === 0)) {
                        drawText(context, item.name, middle, base + LABEL_GAP, {
                            size: isNarrow ? 11.5 : 13,
                            weight: isPicked ? 700 : 500,
                            align: 'center',
                            baseline: 'top',
                        });
                    }
                    const style: TextStyle = {
                        size: isPicked ? (isNarrow ? 15 : 22) : isNarrow ? 11 : 14,
                        weight: isPicked ? 700 : 600,
                        align: 'center',
                        baseline: 'bottom',
                    };
                    if (isPicked || (showAll && item.value > 0 && textWidth(context, item.label, style) < room - 2)) {
                        drawText(context, item.label, middle, base - item.value * scale - 8, style);
                    }
                }),
            tip: (x) => items[columnAt(x, box, items.length)].tip,
        };
    };

interface WaveOptions {
    values: number[];
    names: { at: number; text: string }[];
    tip: (index: number) => string;
}

const wave = (values: number[], box: Box) => {
    const line = spline(values);
    const scale = box.h / Math.max(...values, Number.EPSILON);
    return area(
        box,
        (u) => box.y + box.h - Math.max(0, line(u)) * scale,
        () => box.y + box.h,
    );
};

const writeUnder = (
    context: CanvasRenderingContext2D,
    box: Box,
    names: { at: number; text: string }[],
    isNarrow: boolean,
) =>
    names.forEach(({ at, text }, i) => {
        if (!isNarrow || i % 2 === 0) {
            drawText(context, text, box.x + at * box.w, box.y + box.h + LABEL_GAP, { size: 12.5, baseline: 'top' });
        }
    });

/** One smooth hill line over the year. */
export const waves =
    ({ values, names, tip }: WaveOptions): Chart =>
    (frame) => {
        const { context } = frame;
        const box = { ...frame.box, h: frame.box.h - 26 };
        return {
            shapes: [{ outline: wave(values, box), tone: 0 }],
            labels: () => writeUnder(context, box, names, frame.width < NARROW),
            tip: (x) => tip(clamp(0, Math.round(((x - box.x) / box.w) * (values.length - 1)), values.length - 1)),
        };
    };

export interface Layer {
    name: string;
    values: number[];
}

/** Up to three layers that swell and shrink over the year, with a key in the corner. */
export const layers =
    (series: Layer[], names: WaveOptions['names'], tip: WaveOptions['tip']): Chart =>
    (frame) => {
        const { context, colourOf } = frame;
        const isNarrow = frame.width < NARROW;
        const keyHeight = 30;
        const box = { ...frame.box, y: frame.box.y + keyHeight, h: frame.box.h - keyHeight - 26 };
        const count = series[0].values.length;
        const tones: Tone[] = [0, 1, 2];
        const keyStyle: TextStyle = { size: isNarrow ? 12 : 15, weight: 600 };
        const square = 12;

        return {
            shapes: stream(
                series.map((layer) => layer.values),
                box,
            ).map((outline, i) => ({ outline, tone: tones[i % tones.length] })),
            labels: () => {
                writeUnder(context, box, names, isNarrow);
                let x = frame.box.x;
                const ink = context.fillStyle;
                for (const [i, layer] of series.entries()) {
                    const name = shorten(context, layer.name, frame.box.w / series.length - square - 20, keyStyle);
                    context.fillStyle = colourOf(tones[i % tones.length]);
                    context.fillRect(x, frame.box.y + 2, square, square);
                    context.fillStyle = ink;
                    drawText(context, name, x + square + 7, frame.box.y + square / 2 + 3, keyStyle);
                    x += square + 7 + textWidth(context, name, keyStyle) + 18;
                }
            },
            tip: (x) => tip(clamp(0, Math.round(((x - box.x) / box.w) * (count - 1)), count - 1)),
        };
    };

const DAYS_ACROSS = 31;

interface DayGridOptions {
    months: { name: string; firstDay: number; days: number }[];
    isUsed: (dayOfYear: number) => boolean;
    /** First and last day of the run to pick out, both included. */
    run: [first: number, last: number];
}

/** A row per month with a block for every day that has time on it. */
export const dayGrid =
    ({ months, isUsed, run }: DayGridOptions): Chart =>
    (frame) => {
        const { context, width } = frame;
        const pitch = squarePitch(frame.width);
        const isNarrow = width < NARROW;
        const nameRoom = 40;
        const room = Math.min(frame.box.h / months.length, MAX_ROW_HEIGHT);
        const rowHeight = Math.max(2, Math.floor(room / pitch)) * pitch;
        const box = onGrid(
            { ...frame.box, x: frame.box.x + nameRoom, w: frame.box.w - nameRoom, y: snap(frame.box.y, pitch) },
            DAYS_ACROSS,
            pitch,
        );
        const barHeight = rowHeight - pitch;

        const rows = months.map((month, i) => {
            const row = (isInRun: boolean) =>
                bars({
                    values: Array.from({ length: DAYS_ACROSS }, (_, day) => {
                        const at = month.firstDay + day;
                        const isPicked = at >= run[0] && at <= run[1];
                        return day < month.days && isUsed(at) && isPicked === isInRun ? 1 : 0;
                    }),
                    x: box.x,
                    width: box.w,
                    base: box.y + i * rowHeight + barHeight,
                    scale: barHeight,
                    gap: isNarrow ? 0.1 : 0.14,
                    pitch,
                });
            return { others: row(false), inRun: row(true) };
        });

        return {
            shapes: [
                ...rows.map((row) => ({ outline: row.inRun, tone: 1 as const })),
                ...rows.map((row) => ({ outline: row.others, tone: 0 as const })),
            ],
            labels: () =>
                months.forEach((month, i) =>
                    drawText(context, month.name, box.x - 12, box.y + i * rowHeight + barHeight / 2 + 1, {
                        size: isNarrow ? 11.5 : 13,
                        weight: 600,
                        align: 'right',
                    }),
                ),
        };
    };

/** Figures over the year's wave: the slide to share. */
export const summary =
    (figures: { value: string; name: string }[], weeks: number[]): Chart =>
    (frame) => {
        const { box, width, context } = frame;
        const across = width < NARROW ? 2 : figures.length;
        const down = Math.ceil(figures.length / across);
        const size = width < NARROW ? 24 : width < 1000 ? 30 : 42;
        const rowHeight = size * 2.3;
        const top = down * rowHeight;
        const room = box.w / across;
        const nameStyle: TextStyle = { size: width < 1000 ? 12.5 : 15 };
        const valueStyle: TextStyle = { size, weight: 700 };
        return {
            shapes: [{ outline: wave(weeks, { ...box, y: box.y + top, h: Math.max(20, box.h - top) }), tone: 0 }],
            labels: () =>
                figures.forEach(({ value, name }, i) => {
                    const x = box.x + (i % across) * room;
                    const y = box.y + Math.floor(i / across) * rowHeight + size * 0.6;
                    const style = fitted(context, value, room - 16, valueStyle);
                    drawText(context, shorten(context, value, room - 16, style), x, y, style);
                    drawText(context, shorten(context, name, room - 16, nameStyle), x, y + size * 0.95, nameStyle);
                }),
        };
    };
