import { describe, expect, it } from 'vitest';
import { surpriseOfAtLeast, surpriseOfGap, surpriseOfShift } from '../wrapped/patterns/chance';
import { isSlip } from '../wrapped/patterns/detectors';
import { findPatterns } from '../wrapped/patterns/findPatterns';
import type { Finding, FindingKind } from '../wrapped/patterns/findings.types';
import { dayNumber, HistoryBuilder, keyOf, TitledSpan, weekdayOf } from '../wrapped/patterns/history';
import { readTitle } from '../wrapped/patterns/readTitle';

const MINUTE = 60_000;

/** The same numbers on every run. */
function randomOf(seed: number) {
    let state = seed;
    return () => {
        state = (state + 0x6d2b79f5) | 0;
        let t = Math.imul(state ^ (state >>> 15), 1 | state);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

type Visit = Pick<TitledSpan, 'app' | 'title'> & { minutes: number; at?: number };
interface Day {
    date: Date;
    weekday: number;
    /** 2022.5 is the middle of 2022. */
    time: number;
    chance: (part: number) => boolean;
}

/** Someone who used their computer from 2021 to 2023, and what they did on a given day. Null for a day off. */
function live(seed: number, dayOf: (day: Day) => Visit[] | null, tasks: string[] = []) {
    const random = randomOf(seed);
    const builder = new HistoryBuilder();
    for (let date = new Date(2021, 0, 1); date.getFullYear() < 2024; date.setDate(date.getDate() + 1)) {
        const time = date.getFullYear() + (date.getMonth() * 30.5 + date.getDate()) / 366;
        const visits = dayOf({ date, weekday: date.getDay() || 7, time, chance: (part) => random() < part });
        let now = date.getTime() + 9 * 60 * MINUTE;
        for (const { app, title, minutes, at } of visits ?? []) {
            now = at === undefined ? now : Math.max(now, date.getTime() + at * 60 * MINUTE);
            const endDate = now + minutes * MINUTE;
            builder.addOnline(now, endDate);
            builder.addApp({ app, title, beginDate: now, endDate });
            now = endDate;
        }
    }
    tasks.forEach((app, i) => {
        const beginDate = new Date(2023, 3, 1 + i, 10).getTime();
        builder.addTask({ app, beginDate, endDate: beginDate + 60 * MINUTE });
    });
    return builder.finish();
}

/** In no order, so that no app has an hour of its own. */
const shuffled = <T>(items: T[], chance: Day['chance']) =>
    items.reduce<T[]>((mixed, item) => {
        const at = mixed.findIndex(() => chance(1 / (mixed.length + 1)));
        mixed.splice(at === -1 ? mixed.length : at, 0, item);
        return mixed;
    }, []);

const find = (findings: Finding[], kind: FindingKind) => findings.filter((finding) => finding.kind === kind);

describe('chance', () => {
    it('counts how unlikely a run of hits is', () => {
        expect(surpriseOfAtLeast(10, 10, 0.1)).toBeCloseTo(10);
        expect(surpriseOfAtLeast(1, 2, 0.5)).toBeCloseTo(-Math.log10(0.75));
        expect(surpriseOfAtLeast(0, 10, 0.5)).toBe(0);
        expect(surpriseOfAtLeast(1000, 2000, 0.5)).toBeLessThan(1);
        expect(surpriseOfGap(0.5, 10)).toBeCloseTo(3.01, 1);
    });

    it('sees two samples apart only when they are', () => {
        const low = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
        expect(surpriseOfShift(low, low)).toBe(0);
        expect(
            surpriseOfShift(
                low,
                low.map((value) => value + 20),
            ),
        ).toBeGreaterThan(3);
    });
});

describe('readTitle', () => {
    it('reads sites, searches and projects as different apps and languages write them', () => {
        const read = (app: string, title: string) => {
            const found = readTitle(app, title);
            return found && [found.kind, found.name];
        };
        expect(read('Google Chrome', 'rust traits - Google Search')).toEqual(['search', 'rust traits']);
        expect(read('Safari', 'Wetter Berlin - Google-Suche')).toEqual(['search', 'wetter berlin']);
        expect(read('firefox', 'Rust Traits at DuckDuckGo — Mozilla Firefox')).toEqual(['search', 'rust traits']);
        expect(read('msedge', 'budget - Search - Profile 1 - Microsoft\u200b Edge')).toEqual(['search', 'budget']);
        expect(read('Google Chrome', '(3) Cats - and dogs - YouTube 🔊')).toEqual(['site', 'YouTube']);
        expect(read('Google Chrome', 'Plan - Google Docs')).toEqual(['site', 'Google Docs']);
        expect(read('Code', 'main.ts — tockler (Workspace)')).toEqual(['project', 'tockler']);
        expect(read('Code', '● main.ts - tockler - Visual Studio Code')).toEqual(['project', 'tockler']);
    });

    it('leaves alone what is not a name', () => {
        expect(readTitle('Google Chrome', 'New Tab')).toBeNull();
        expect(readTitle('Google Chrome', 'Inbox - someone@example.com')).toBeNull();
        expect(readTitle('Slack', 'general - Team')).toBeNull();
        expect(readTitle('Code', 'one.ts — two.ts')).toBeNull();
    });
});

describe('names', () => {
    it('takes one app under several names as one', () => {
        expect(keyOf('app', 'RobloxStudio')).toBe(keyOf('app', 'Roblox Studio'));
        expect(keyOf('app', 'Code')).toBe(keyOf('app', 'Visual Studio Code'));
        expect(keyOf('task', 'Game')).not.toBe(keyOf('task', 'GAME'));
    });

    it('knows a slip of the fingers from another word', () => {
        expect(isSlip('salad', 'salda')).toBe(true);
        expect(isSlip('salad', 'salaed')).toBe(true);
        expect(isSlip('salad', 'salat')).toBe(true);
        expect(isSlip('salad', 'solid')).toBe(false);
        expect(isSlip('salad', 'salad')).toBe(false);
    });

    it('knows its weekdays', () => {
        expect(weekdayOf(dayNumber(new Date(2023, 0, 2)))).toBe(1);
        expect(weekdayOf(dayNumber(new Date(2023, 0, 1)))).toBe(7);
    });
});

describe('findPatterns', () => {
    it('sees a designer change tools, and a tool looked up long before', () => {
        const history = live(1, ({ weekday, time, chance }) => {
            if (weekday > 5) {
                return null;
            }
            const tool = time < 2023.4 ? 'Sketch' : 'Figma';
            return [
                { app: 'Slack', minutes: 40 },
                ...(chance(0.8) ? [tool, 'Zeplin', tool, 'Preview', tool].map((app) => ({ app, minutes: 40 })) : []),
                { app: 'Mail', minutes: 20 },
                { app: 'Google Chrome', title: 'News of the day', minutes: 30 },
                { app: 'Mail', minutes: 5 },
                { app: 'Spotify', minutes: 10 },
                ...(Math.abs(time - 2022.5) < 0.004
                    ? [{ app: 'Google Chrome', title: 'Figma - Google Search', minutes: 1 }]
                    : []),
            ];
        });
        const findings = findPatterns(history, 2023);
        expect(find(findings, 'took-over')).toMatchObject([
            { from: { kind: 'app', name: 'Sketch' }, to: { kind: 'app', name: 'Figma' } },
        ]);
        expect(find(findings, 'looked-up')).toMatchObject([{ thing: { name: 'Figma' } }]);
        expect(find(findPatterns(history, 2022), 'took-over')).toEqual([]);
    });

    it('sees the habits and phases of someone who plays', () => {
        const history = live(2, ({ weekday, time, chance }) => [
            { app: 'firefox', minutes: 60 },
            ...(chance(0.4) ? [{ app: 'Steam', minutes: 5 }] : []),
            ...(chance(0.3) ? [{ app: 'Discord', minutes: 30 }] : []),
            ...(chance(0.3) ? [{ app: 'Excel.exe', minutes: 30 }] : []),
            ...(weekday === 5 && chance(0.6) ? [{ app: 'FIFA', minutes: 90 }] : []),
            ...(time > 2023.3 && time < 2023.42 && chance(0.7) ? [{ app: 'Chess', minutes: 120 }] : []),
            ...(chance(0.15) ? [{ app: 'vlc.exe', minutes: 100, at: 22 }] : []),
        ]);
        const findings = findPatterns(history, 2023);
        expect(find(findings, 'weekday')).toMatchObject([{ thing: { name: 'FIFA' }, on: [5] }]);
        expect(find(findings, 'phase')).toMatchObject([{ thing: { name: 'Chess' } }]);
        expect(find(findings, 'hour')).toMatchObject([{ thing: { name: 'vlc' }, from: 21, to: 4 }]);
        expect(findings).toHaveLength(3);
    });

    it('sees what comes back every year, what goes together and what returned', () => {
        const history = live(
            3,
            ({ date, weekday, time, chance }) =>
                weekday > 5
                    ? null
                    : [
                          { app: 'Outlook', minutes: 120 },
                          ...(date.getMonth() === 2 && chance(0.4) ? [{ app: 'TurboTax', minutes: 60 }] : []),
                          ...(chance(0.12)
                              ? [
                                    { app: 'Audacity', minutes: 30 },
                                    { app: 'Podcast Kit', minutes: 30 },
                                ]
                              : []),
                          ...((time < 2021.6 || time > 2023.2) && chance(0.4) ? [{ app: 'Access', minutes: 30 }] : []),
                      ],
            ['Salad', 'Salad', 'Salad', 'Salad', 'Salda', 'Sprint 12', 'Sprint 12', 'Sprint 12', 'Sprint 13'],
        );
        const findings = findPatterns(history, 2023);
        expect(find(findings, 'season')).toMatchObject([
            { thing: { name: 'TurboTax' }, month: 3, years: [2021, 2022, 2023], ofYears: 3 },
        ]);
        expect(find(findings, 'together')).toMatchObject([{ things: [{ name: 'Audacity' }, { name: 'Podcast Kit' }] }]);
        expect(find(findings, 'came-back')).toMatchObject([{ thing: { name: 'Access' } }]);
        expect(find(findings, 'spellings')).toMatchObject([
            {
                of: 'task',
                names: [
                    { name: 'Salad', days: 4 },
                    { name: 'Salda', days: 1 },
                ],
            },
        ]);
    });

    it('finds next to nothing in years without a pattern', () => {
        const apps = Array.from({ length: 40 }, (_, i) => ({ app: `App ${i}`, often: 0.02 + (i / 40) ** 2 * 0.8 }));
        const counts = Array.from({ length: 10 }, (_, seed) => {
            const history = live(seed + 10, ({ chance }) =>
                chance(0.9)
                    ? shuffled(
                          apps.flatMap(({ app, often }) => (chance(often) ? [{ app, minutes: 20 }] : [])),
                          chance,
                      )
                    : null,
            );
            return findPatterns(history, 2023).length;
        });
        expect(counts.reduce((sum, count) => sum + count, 0)).toBeLessThanOrEqual(2);
    });

    it('says nothing about a year with too little in it', () => {
        const history = live(4, ({ time }) => (time < 2021.03 ? [{ app: 'Editor', minutes: 60 }] : null));
        expect(findPatterns(history, 2021)).toEqual([]);
        expect(findPatterns(history, 2023)).toEqual([]);
        expect(findPatterns(new HistoryBuilder().finish(), 2023)).toEqual([]);
    });
});
