import { describe, expect, it } from 'vitest';
import type { Finding, MonthHours } from '../../services/wrapped.api';
import type { Frame } from './charts';
import { buildPatternSlides } from './patternSlides';
import { SHAPE_LENGTH } from './shapes';

const monthsFrom = (year: number, length: number): MonthHours =>
    Array.from({ length }, (_, i) => ({
        month: `${year + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`,
        hours: i % 5,
    }));
const app = (name: string) => ({ kind: 'app' as const, name });
const months = monthsFrom(2022, 24);

const FINDINGS: Finding[] = [
    {
        id: '1',
        kind: 'took-over',
        from: app('Sketch'),
        to: app('Figma'),
        date: '2023-07-20',
        fromMonths: months,
        toMonths: months,
    },
    { id: '2', kind: 'stopped', thing: app('Spotify'), first: '2020-02-10', last: '2023-03-20', days: 400, months },
    { id: '3', kind: 'came-back', thing: app('teams'), left: '2022-03-01', returned: '2023-01-15', months },
    {
        id: '4',
        kind: 'phase',
        thing: app('Chess'),
        from: '2023-02-01',
        to: '2023-04-20',
        hours: 113,
        share: 0.81,
        months: monthsFrom(2023, 9),
    },
    { id: '5', kind: 'weekday', thing: app('FIFA'), on: [5], hits: 24, days: 25, counts: [0, 1, 0, 0, 24, 0, 0] },
    { id: '6', kind: 'weekday', thing: app('Steam'), on: [6, 7], hits: 24, days: 25, counts: [0, 1, 0, 0, 0, 14, 10] },
    {
        id: '7',
        kind: 'hour',
        thing: app('vlc'),
        from: 21,
        to: 4,
        hits: 8,
        days: 9,
        counts: Array.from({ length: 24 }, (_, hour) => (hour > 20 ? 3 : 0)),
    },
    {
        id: '8',
        kind: 'hour',
        thing: app('teams'),
        from: 18,
        to: 22,
        hits: 9,
        days: 9,
        counts: Array.from({ length: 24 }, (_, hour) => (hour === 18 ? 9 : 0)),
    },
    { id: '9', kind: 'together', things: [app('OBS'), app('Resolve')], both: 8, days: [9, 8] },
    {
        id: '10',
        kind: 'season',
        thing: app('TurboTax'),
        month: 3,
        years: [2021, 2022, 2023],
        ofYears: 3,
        monthDays: [0, 1, 20, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    },
    { id: '11', kind: 'changed', thing: app('Blender'), before: 0.12, after: 0.004, months },
    { id: '12', kind: 'one-day', thing: app('Keynote'), date: '2023-03-14', hours: 6.2, share: 0.84, others: [] },
    {
        id: '13',
        kind: 'looked-up',
        thing: app('Figma'),
        searched: '2022-01-16',
        opened: '2023-07-20',
        searches: months.map(({ month }, i) => ({ month, days: i ? 0 : 1 })),
        use: months,
    },
    {
        id: '14',
        kind: 'searches',
        searches: [
            { name: 'a very long search that goes on and on and on', days: 12 },
            { name: 'cats', days: 3 },
        ],
    },
    {
        id: '15',
        kind: 'spellings',
        of: 'task',
        names: [
            { name: 'Salad', days: 40 },
            { name: 'Salda', days: 1 },
        ],
    },
];

const context = {
    font: '',
    fillStyle: '',
    measureText: (text: string) => ({ width: text.length * 8 }),
    fillText: () => undefined,
    fillRect: () => undefined,
} as unknown as CanvasRenderingContext2D;

const slides = buildPatternSlides(FINDINGS, 2023);
const at = (id: string) => slides.find((slide) => slide.id === id);

describe('buildPatternSlides', () => {
    it('tells each kind of find in plain words', () => {
        expect(slides.map((slide) => slide.title)).toEqual([
            'Figma took over from Sketch.',
            'Spotify went quiet.',
            'teams came back.',
            'You went through a phase of Chess.',
            'Friday is FIFA day.',
            'Steam is for the weekend.',
            'vlc is a late-night habit.',
            'teams belongs to 18:00.',
            'OBS and Resolve go together.',
            'Every March brings back TurboTax.',
            'Blender went from 12% to under 1% of your time.',
            '14 March belonged to Keynote.',
            'You looked up Figma 18 months before you used it.',
            'Some things you searched for again and again.',
            'You have a task “Salad” in 2 spellings.',
        ]);
        expect(at('3')?.text).toContain('320 days later');
        expect(at('10')?.text).toContain('2021, 2022 and 2023');
        expect(at('15')?.text).toContain('add up to 1 day.');
    });

    it('lets what came from window titles be hidden', () => {
        expect(slides.filter((slide) => slide.canHide).map(({ id }) => id)).toEqual(['13', '14']);
        const site = { ...FINDINGS[4], thing: { kind: 'site', name: 'Maps' } } as Finding;
        expect(buildPatternSlides([site], 2023)[0].canHide).toBe(true);
    });

    it('draws every one at every size without a broken point', () => {
        for (const slide of slides) {
            for (const width of [480, 800, 1280, 2400]) {
                const box = { x: 20, y: 180, w: width - 40, h: 220 };
                const frame: Frame = { width, box, context, colourOf: () => '#000000' };
                const drawing = slide.chart(frame);
                drawing.labels();
                for (const { outline } of drawing.shapes) {
                    expect(outline).toHaveLength(SHAPE_LENGTH);
                    expect(outline.every(Number.isFinite)).toBe(true);
                }
                for (const x of [-100, 20, width / 2, width + 100]) {
                    expect(drawing.tip?.(x) ?? 'nothing').not.toMatch(/undefined|NaN/);
                }
            }
            expect(`${slide.title} ${slide.text} ${slide.description}`).not.toMatch(/undefined|NaN|Infinity|Invalid/);
        }
    });
});
