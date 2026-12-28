import type { Chart, Drawing } from './charts';
import { context2d, Painter, PaintedShape } from './paint';
import { fillOf, INK, mixRgb, Rgb, ThemeName, THEMES, toRgb } from './palette';
import { bottomIndex, Box, clamp, SHAPE_COLUMNS, SHAPE_LENGTH } from './shapes';

/** The most shapes a slide has: a month grid of 12 rows, each in two colours. */
const MAX_SHAPES = 24;
const DURATION = 1700;
/** How much later the right edge of a shape sets off than the left one. */
const LAG = 0.08;
const MAX_PIXEL_RATIO = 2;

const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);
const mix = (from: number, to: number, t: number) => from + (to - from) * t;
const css = ([r, g, b]: Rgb) => `rgb(${r}, ${g}, ${b})`;

const emptyShape = (): PaintedShape => ({
    outline: new Float32Array(SHAPE_LENGTH),
    opacity: 0,
    top: [128, 128, 128],
    bottom: [128, 128, 128],
});
const emptyShapes = () => Array.from({ length: MAX_SHAPES }, emptyShape);
const copyShape = (from: PaintedShape): PaintedShape => ({ ...from, outline: from.outline.slice() });

/** What a shape without a place on the next slide turns into: a line inside the last shape, fading out. */
function collapseInto(target: PaintedShape, current: PaintedShape): PaintedShape {
    const outline = new Float32Array(SHAPE_LENGTH);
    for (let column = 0; column < SHAPE_COLUMNS; column++) {
        const above = column * 2;
        const below = bottomIndex(column);
        outline[above] = outline[below] = (target.outline[above] + target.outline[below]) / 2;
        outline[above + 1] = outline[below + 1] = (target.outline[above + 1] + target.outline[below + 1]) / 2;
    }
    return { outline, opacity: 0, top: current.top, bottom: current.bottom };
}

export interface Scene {
    chart: Chart;
    theme: ThemeName;
}

/** Works out where everything on a slide goes. Shared by the screen and the saved image. */
export function layOut({ chart, theme }: Scene, context: CanvasRenderingContext2D, width: number, box: Box) {
    const drawing = chart({
        width,
        box,
        context,
        colourOf: (tone) => css(fillOf(theme, tone).bottom),
    });
    return {
        drawing,
        shapes: drawing.shapes.map(({ outline, tone }): PaintedShape => ({
            outline,
            opacity: 1,
            ...fillOf(theme, tone),
        })),
        paper: toRgb(THEMES[theme].paper),
    };
}

/** Draws the slides on a canvas and moves the shapes of one into those of the next. */
export class WrappedStage {
    private readonly context: CanvasRenderingContext2D;
    private readonly painter = new Painter();
    private from = emptyShapes();
    private current = emptyShapes();
    private to = emptyShapes();
    private paperFrom: Rgb | null = null;
    private paper: Rgb | null = null;
    private paperTo: Rgb | null = null;
    private drawing: Drawing | null = null;
    private box: Box = { x: 0, y: 0, w: 1, h: 1 };
    private width = 1;
    private height = 1;
    private startedAt = 0;
    private request = 0;

    constructor(
        private readonly canvas: HTMLCanvasElement,
        private readonly isStill: boolean,
    ) {
        this.context = context2d(canvas);
    }

    resize(width: number, height: number) {
        const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
        this.width = Math.max(1, width);
        this.height = Math.max(1, height);
        this.canvas.width = Math.round(this.width * ratio);
        this.canvas.height = Math.round(this.height * ratio);
    }

    show(scene: Scene, box: Box, { instant = false } = {}) {
        const isFirst = this.paperTo === null;
        const { drawing, shapes, paper } = layOut(scene, this.context, this.width, box);
        this.from = this.current.map(copyShape);
        this.paperFrom = this.paper ?? paper;
        this.to = this.current.map(
            (current, i) => shapes[i] ?? collapseInto(shapes[shapes.length - 1] ?? current, current),
        );
        if (isFirst && !instant) {
            // The first slide rises from the ground.
            this.from = this.to.map((shape) => {
                const flat = copyShape(shape);
                for (let i = 1; i < SHAPE_LENGTH; i += 2) {
                    flat.outline[i] = box.y + box.h;
                }
                return flat;
            });
        }
        this.paperTo = paper;
        this.drawing = drawing;
        this.box = box;
        this.startedAt = instant || this.isStill ? -Infinity : performance.now();
        this.run();
    }

    /** What the chart has to say about a place, or null outside of it. */
    tipAt(x: number, y: number) {
        const { box, drawing } = this;
        const isInside = x >= box.x - 4 && x <= box.x + box.w + 4 && y >= box.y - 10 && y <= box.y + box.h + 10;
        return isInside && drawing?.tip ? drawing.tip(x) : null;
    }

    destroy() {
        cancelAnimationFrame(this.request);
    }

    private run() {
        cancelAnimationFrame(this.request);
        this.request = requestAnimationFrame((now) => {
            const progress = (now - this.startedAt) / DURATION;
            this.render(progress);
            if (progress < 1 + LAG) {
                this.run();
            }
        });
    }

    private render(progress: number) {
        const { context, width, height, paperFrom, paperTo, drawing } = this;
        if (!paperFrom || !paperTo || !drawing) {
            return;
        }
        const overall = ease(progress);
        this.current.forEach((shape, i) => {
            const [from, to] = [this.from[i], this.to[i]];
            for (let column = 0; column < SHAPE_COLUMNS; column++) {
                const t = ease(progress * (1 + LAG) - (LAG * column) / (SHAPE_COLUMNS - 1));
                const below = bottomIndex(column);
                for (const at of [column * 2, column * 2 + 1, below, below + 1]) {
                    shape.outline[at] = mix(from.outline[at], to.outline[at], t);
                }
            }
            shape.opacity = mix(from.opacity, to.opacity, overall);
            shape.top = mixRgb(from.top, to.top, overall);
            shape.bottom = mixRgb(from.bottom, to.bottom, overall);
        });
        this.paper = mixRgb(paperFrom, paperTo, overall);

        const ratio = this.canvas.width / width;
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        context.globalAlpha = 1;
        context.fillStyle = css(this.paper);
        context.fillRect(0, 0, width, height);
        this.painter.shapes(context, width, height, this.current);
        context.globalAlpha = clamp(0, (progress - 0.72) / 0.28, 1);
        context.fillStyle = INK;
        drawing.labels();
        context.globalAlpha = 1;
    }
}
