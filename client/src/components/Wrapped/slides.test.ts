import { describe, expect, it } from 'vitest';
import type { WrappedApp, WrappedStats } from '../../services/wrapped.api';
import { Frame } from './charts';
import { SHAPE_LENGTH } from './shapes';
import { wrapText } from './slideImage';
import { buildSlides, longestRun } from './slides';

const app = (name: string, hours: number, longVisits = 0): WrappedApp => ({
    name,
    hours,
    visits: 100,
    longVisits,
    monthHours: Array.from({ length: 12 }, () => hours / 12),
});

const yearOf = (isUsed: (day: number) => boolean, changes: Partial<WrappedStats> = {}): WrappedStats => {
    const days = Array.from({ length: 365 }, (_, day) => isUsed(day));
    return {
        year: 2023,
        isYearOver: true,
        dayHours: days.map((used) => (used ? 5 : 0)),
        daySpans: days.map((used) => (used ? [9 * 60, 25 * 60] : null)),
        clockHours: Array.from({ length: 24 }, (_, hour) => (hour >= 9 ? 10 : 0)),
        years: [
            { year: 2022, hours: 100 },
            { year: 2023, hours: 200 },
        ],
        appHours: 300,
        appCount: 3,
        apps: [app('Editor', 150, 20), app('Browser', 100, 5), app('Chat', 50)],
        visitCounts: [10, 200, 30, 0, 0, 0, 0, 0, 0, 1],
        medianVisitSeconds: 1,
        visitsOver25Minutes: 1,
        hops: [
            { apps: ['Browser', 'Editor'], count: 50 },
            { apps: ['Browser', 'Chat'], count: 20 },
            { apps: ['Chat', 'Editor'], count: 10 },
        ],
        switchesPerHour: Array.from({ length: 12 }, (_, month) => (month === 11 ? null : 50 + month)),
        newApps: [{ name: 'Chat', hours: 50 }],
        resumed: { days: 300, of: 364 },
        tasks: [
            { name: 'planning', hours: 10 },
            { name: 'Review', hours: 5 },
            { name: 'Slip', hours: 0.01 },
        ],
        ...changes,
    };
};

const byId = (stats: WrappedStats) => new Map(buildSlides(stats).map((slide) => [slide.id, slide]));

const context = {
    font: '',
    fillStyle: '',
    measureText: (text: string) => ({ width: text.length * 8 }),
    fillText: () => undefined,
    fillRect: () => undefined,
} as unknown as CanvasRenderingContext2D;

const frame = (changes: Partial<Frame> = {}): Frame => ({
    width: 1280,
    box: { x: 50, y: 180, w: 1180, h: 400 },
    context,
    colourOf: () => '#000000',
    ...changes,
});

describe('longestRun', () => {
    it('finds the longest run, the first of equals, at either end too', () => {
        expect(longestRun([1, 1, 0, 1, 1])).toEqual([0, 1]);
        expect(longestRun([0, 1, 0, 1, 1])).toEqual([3, 4]);
        expect(longestRun([0, 0])).toEqual([0, -1]);
    });
});

describe('buildSlides', () => {
    it('has a slide for everything a full year holds', () => {
        const slides = buildSlides(yearOf(() => true));
        expect(slides).toHaveLength(18);
        expect(new Set(slides.map((slide) => slide.id)).size).toBe(18);
    });

    it('makes nothing of less than two weeks', () => {
        expect(buildSlides(yearOf((day) => day < 13))).toEqual([]);
        expect(buildSlides(yearOf((day) => day < 14)).length).toBeGreaterThan(0);
    });

    it('leaves out what was not recorded', () => {
        const slides = byId(
            yearOf(() => true, { hops: [], tasks: [], newApps: [], apps: [], years: [{ year: 2023, hours: 200 }] }),
        );
        for (const id of ['hops', 'tasks', 'new', 'apps', 'turns', 'focus', 'years']) {
            expect(slides.has(id)).toBe(false);
        }
        expect(slides.has('end')).toBe(true);
    });

    it('reads naturally for one of something', () => {
        const slides = byId(yearOf(() => true));
        expect(slides.get('visits')?.title).toBe('Half your visits to an app are over in 1 second.');
        expect(slides.get('visits')?.text).toContain('25 minutes or more once.');
        expect(slides.get('late')?.text).toContain('ended at 01:00.');
        expect(slides.get('tasks')?.title).toBe('Planning was your biggest task.');
        expect(slides.get('tasks')?.description).not.toContain('Slip');
    });

    it('says when the year is still running', () => {
        const running = byId(yearOf((day) => day < 100, { isYearOver: false }));
        expect(running.get('waves')?.text).toContain('500 hours so far');
        expect(running.get('end')?.title).toBe('That is your 2023 so far.');
    });

    it('shows only the part of the year with something in it', () => {
        // Installed on 24 November.
        const slides = byId(yearOf((day) => day >= 327));
        expect(slides.get('waves')?.description.startsWith('Week of 19 November')).toBe(true);
        expect(slides.has('turns')).toBe(false);
        expect(slides.get('late')?.description).toBe('November, 7 nights; December, 31 nights');
    });

    it('draws every slide at every size without a broken point', () => {
        const years = [yearOf(() => true), yearOf((day) => day >= 327), yearOf((day) => day % 9 !== 0 && day < 40)];
        for (const slide of years.flatMap((stats) => buildSlides(stats))) {
            for (const width of [480, 800, 1280, 2400]) {
                const drawing = slide.chart(frame({ width, box: { x: 20, y: 180, w: width - 40, h: 220 } }));
                drawing.labels();
                expect(drawing.shapes.length).toBeLessThanOrEqual(24);
                for (const { outline } of drawing.shapes) {
                    expect(outline).toHaveLength(SHAPE_LENGTH);
                    expect(outline.every(Number.isFinite)).toBe(true);
                }
                for (const x of [-100, 20, width / 2, width + 100]) {
                    expect(drawing.tip?.(x) ?? 'nothing').not.toMatch(/undefined|NaN/);
                }
            }
            expect(`${slide.title} ${slide.text} ${slide.description}`).not.toMatch(/undefined|NaN|Infinity/);
        }
    });
});

describe('wrapText', () => {
    it('breaks between words and keeps a word that is too long whole', () => {
        const widthOf = (text: string) => text.length;
        expect(wrapText('one two three', 7, widthOf)).toEqual(['one two', 'three']);
        expect(wrapText('extraordinary day', 5, widthOf)).toEqual(['extraordinary', 'day']);
    });
});
