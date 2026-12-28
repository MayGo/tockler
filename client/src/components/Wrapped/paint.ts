import { Rgb } from './palette';
import { clamp, Shape, SHAPE_LENGTH } from './shapes';

export interface PaintedShape {
    outline: Shape;
    opacity: number;
    top: Rgb;
    bottom: Rgb;
}

export const FONT = 'Inter, sans-serif';

export function context2d(canvas: HTMLCanvasElement, options?: CanvasRenderingContext2DSettings) {
    const context = canvas.getContext('2d', options);
    if (!context) {
        throw new Error('This window cannot draw on a canvas');
    }
    return context;
}

export function createCanvas(width: number, height: number) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
}

const css = ([r, g, b]: Rgb, opacity = 1) => `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${opacity})`;

/** The distance between two squares, for a stage of this width. */
export const squarePitch = (width: number) => (width < 500 ? 6 : clamp(7, Math.round(width / 150), 11));

export interface TextStyle {
    size: number;
    weight?: 500 | 600 | 700;
    align?: CanvasTextAlign;
    baseline?: CanvasTextBaseline;
}

export const fontOf = ({ size, weight = 500 }: Pick<TextStyle, 'size' | 'weight'>) => `${weight} ${size}px ${FONT}`;

export function drawText(context: CanvasRenderingContext2D, text: string, x: number, y: number, style: TextStyle) {
    context.font = fontOf(style);
    context.textAlign = style.align ?? 'left';
    context.textBaseline = style.baseline ?? 'middle';
    context.fillText(text, x, y);
}

function fillShapes(context: CanvasRenderingContext2D, shapes: PaintedShape[]) {
    for (const { outline, opacity, top, bottom } of shapes) {
        if (opacity < 0.01) {
            continue;
        }
        let highest = Infinity;
        let lowest = -Infinity;
        context.beginPath();
        for (let i = 0; i < SHAPE_LENGTH; i += 2) {
            highest = Math.min(highest, outline[i + 1]);
            lowest = Math.max(lowest, outline[i + 1]);
            context.lineTo(outline[i], outline[i + 1]);
        }
        context.closePath();
        if (lowest - highest > 1) {
            const gradient = context.createLinearGradient(0, highest, 0, lowest);
            gradient.addColorStop(0, css(top, opacity));
            gradient.addColorStop(1, css(bottom, opacity));
            context.fillStyle = gradient;
        } else {
            context.fillStyle = css(top, opacity);
        }
        context.fill();
    }
}

/** Samples per square and direction. */
const SAMPLES = 3;
/** Under this much cover (of SAMPLES² × 255) a square is left out. */
const MIN_COVER = 60;

/** Draws shapes as a field of squares. Keeps the small canvas it needs between frames. */
export class Painter {
    private readonly small = createCanvas(1, 1);
    private readonly smallContext = context2d(this.small, { willReadFrequently: true });

    shapes(context: CanvasRenderingContext2D, width: number, height: number, shapes: PaintedShape[]) {
        const pitch = squarePitch(width);
        const columns = Math.ceil(width / pitch);
        const rows = Math.ceil(height / pitch);
        const small = this.smallContext;
        this.small.width = columns * SAMPLES;
        this.small.height = rows * SAMPLES;
        small.setTransform(SAMPLES / pitch, 0, 0, SAMPLES / pitch, 0, 0);
        fillShapes(small, shapes);
        const { data } = small.getImageData(0, 0, columns * SAMPLES, rows * SAMPLES);

        for (let row = 0; row < rows; row++) {
            for (let column = 0; column < columns; column++) {
                let cover = 0;
                let r = 0;
                let g = 0;
                let b = 0;
                for (let j = 0; j < SAMPLES; j++) {
                    for (let i = 0; i < SAMPLES; i++) {
                        const at = ((row * SAMPLES + j) * columns * SAMPLES + column * SAMPLES + i) * 4;
                        const alpha = data[at + 3];
                        cover += alpha;
                        r += data[at] * alpha;
                        g += data[at + 1] * alpha;
                        b += data[at + 2] * alpha;
                    }
                }
                if (cover < MIN_COVER) {
                    continue;
                }
                const filled = cover / (255 * SAMPLES * SAMPLES);
                const size = (pitch - 2) * Math.min(1, Math.sqrt(filled) * 1.05);
                const inset = (pitch - size) / 2;
                context.fillStyle = css([r / cover, g / cover, b / cover]);
                context.beginPath();
                context.roundRect(column * pitch + inset, row * pitch + inset, size, size, 1.6);
                context.fill();
            }
        }
    }
}
