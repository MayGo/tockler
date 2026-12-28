import { context2d, createCanvas, drawText, fontOf, Painter } from './paint';
import { INK } from './palette';
import { Slide } from './slides';
import { layOut } from './WrappedStage';

const WIDTH = 1200;
const HEIGHT = 675;
const SCALE = 2;
const MARGIN = 50;
const TITLE = { size: 48, line: 54, weight: 700 as const };
const TEXT = { size: 18, line: 26, weight: 500 as const, width: 680 };

export function wrapText(text: string, room: number, widthOf: (text: string) => number) {
    const lines: string[] = [];
    for (const word of text.split(' ')) {
        const last: string | undefined = lines[lines.length - 1];
        const longer = last === undefined ? word : `${last} ${word}`;
        if (last === undefined || widthOf(longer) > room) {
            lines.push(word);
        } else {
            lines[lines.length - 1] = longer;
        }
    }
    return lines;
}

/** Draws a slide with its text as a picture of its own, without the controls. */
export function drawSlideImage(slide: Slide, year: number) {
    const canvas = createCanvas(WIDTH * SCALE, HEIGHT * SCALE);
    const context = context2d(canvas);
    context.scale(SCALE, SCALE);
    const widthOf = (text: string) => context.measureText(text).width;

    context.font = fontOf(TITLE);
    const title = wrapText(slide.title, WIDTH - 2 * MARGIN - 160, widthOf);
    context.font = fontOf(TEXT);
    const text = wrapText(slide.text, TEXT.width, widthOf);
    const textTop = 56 + title.length * TITLE.line;
    const top = textTop + text.length * TEXT.line + 24;

    const box = { x: MARGIN, y: top, w: WIDTH - 2 * MARGIN, h: HEIGHT - 32 - top };
    const { drawing, shapes, paper } = layOut(slide, context, WIDTH, box);
    context.fillStyle = `rgb(${paper.join(', ')})`;
    context.fillRect(0, 0, WIDTH, HEIGHT);
    new Painter().shapes(context, WIDTH, HEIGHT, shapes);

    context.fillStyle = INK;
    title.forEach((line, i) => drawText(context, line, MARGIN, 70 + i * TITLE.line, TITLE));
    text.forEach((line, i) => drawText(context, line, MARGIN, textTop + 8 + i * TEXT.line, TEXT));
    drawText(context, `Tockler Wrapped ${year}`, WIDTH - MARGIN, 34, { size: 13, weight: 600, align: 'right' });
    drawing.labels();
    return canvas;
}

/** Hands the picture to the browser's own download, which asks where to put it. */
export async function saveSlideImage(slide: Slide, year: number, position: number) {
    const canvas = drawSlideImage(slide, year);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) {
        throw new Error('The picture could not be made');
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tockler-wrapped-${year}-${String(position).padStart(2, '0')}.png`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
