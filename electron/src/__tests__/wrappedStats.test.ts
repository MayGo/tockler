import { Client } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { trackItems } from '../drizzle/schema';
import { TrackItemType } from '../enums/track-item-type';
import { NamedSpan, Span } from '../wrapped/wrapped.types';
import { minutesIntoDay, nextClockHour, wrappedDate } from '../wrapped/wrappedDay';
import { clipToOnline, computeWrapped, mergeSpans, toVisits, WrappedInput } from '../wrapped/wrappedStats';
import { setupTestDb } from './db.testUtils';
import { getTimestamp } from './time.testUtils';

vi.mock('electron');
vi.mock('electron-is-dev');

const MINUTE = 60_000;

const span = (begin: string, minutes: number): Span => ({
    beginDate: getTimestamp(begin),
    endDate: getTimestamp(begin) + minutes * MINUTE,
});
const use = (app: string, begin: string, minutes: number): NamedSpan => ({ app, ...span(begin, minutes) });

const compute = (input: Partial<WrappedInput>) =>
    computeWrapped({
        year: 2023,
        now: getTimestamp('2023-06-01T12:00:00'),
        online: [],
        appItems: [],
        taskItems: [],
        earlierApps: [],
        ...input,
    });

describe('the day of a moment', () => {
    it('counts time before 04:00 for the evening before, over new year too', () => {
        expect(wrappedDate(getTimestamp('2023-01-10T03:59:59')).getDate()).toBe(9);
        expect(wrappedDate(getTimestamp('2023-01-10T04:00:00')).getDate()).toBe(10);
        expect(wrappedDate(getTimestamp('2023-01-01T01:00:00')).getFullYear()).toBe(2022);
        expect(minutesIntoDay(getTimestamp('2023-01-10T01:30:00'))).toBe(25 * 60 + 30);
    });

    it('always moves on to a later hour, on the days the clock changes too', () => {
        for (const day of ['2023-03-26', '2023-10-29']) {
            let time = getTimestamp(`${day}T00:00:00`);
            for (let i = 0; i < 26; i++) {
                const next = nextClockHour(time);
                expect(next).toBeGreaterThan(time);
                time = next;
            }
        }
    });
});

describe('spans', () => {
    it('joins spans that overlap or touch and drops empty ones', () => {
        const merged = mergeSpans([
            span('2023-01-10T09:00:00', 30),
            span('2023-01-10T09:20:00', 20),
            span('2023-01-10T09:40:00', 5),
            span('2023-01-10T10:00:00', 0),
            span('2023-01-10T11:00:00', 1),
        ]);
        expect(merged).toEqual([span('2023-01-10T09:00:00', 45), span('2023-01-10T11:00:00', 1)]);
    });

    it('keeps only what was used while online, and no moment twice', () => {
        const online = [span('2023-01-10T09:00:00', 10), span('2023-01-10T09:20:00', 10)];
        const clipped = clipToOnline(
            [use('Editor', '2023-01-10T08:55:00', 30), use('Browser', '2023-01-10T09:22:00', 60)],
            online,
        );
        expect(clipped).toEqual([
            use('Editor', '2023-01-10T09:00:00', 10),
            use('Editor', '2023-01-10T09:20:00', 5),
            use('Browser', '2023-01-10T09:25:00', 5),
        ]);
    });

    it('counts a change of window title as the same visit, and a break as a new one', () => {
        const visits = toVisits([
            use('Editor', '2023-01-10T09:00:00', 10),
            use('Editor', '2023-01-10T09:10:00', 5),
            use('Editor', '2023-01-10T10:00:00', 5),
        ]);
        expect(visits).toEqual([use('Editor', '2023-01-10T09:00:00', 15), use('Editor', '2023-01-10T10:00:00', 5)]);
    });
});

describe('computeWrapped', () => {
    it('puts a late night in the day it began, split by hour of the clock', () => {
        const stats = compute({ online: [span('2023-01-09T23:30:00', 120), span('2023-01-10T09:00:00', 60)] });

        expect(stats.dayHours).toHaveLength(365);
        expect(stats.dayHours.slice(7, 11)).toEqual([0, 2, 1, 0]);
        expect(stats.daySpans[8]).toEqual([23 * 60 + 30, 25 * 60 + 29]);
        expect(stats.daySpans[10]).toBeNull();
        expect([stats.clockHours[23], stats.clockHours[0], stats.clockHours[1], stats.clockHours[9]]).toEqual([
            0.5, 1, 0.5, 1,
        ]);
        expect(stats.isYearOver).toBe(false);
    });

    it('adds every year up and gives a leap year its extra day', () => {
        const stats = compute({
            year: 2024,
            online: [
                span('2022-05-01T10:00:00', 60),
                span('2024-01-01T02:00:00', 60),
                span('2024-12-31T10:00:00', 120),
            ],
        });
        expect(stats.dayHours).toHaveLength(366);
        expect(stats.dayHours[365]).toBe(2);
        expect(stats.years).toEqual([
            { year: 2022, hours: 1 },
            { year: 2023, hours: 1 },
            { year: 2024, hours: 2 },
        ]);
    });

    it('ranks apps, their visits and the moves between them', () => {
        const stats = compute({
            online: [span('2023-01-10T09:00:00', 600), span('2023-01-11T09:00:00', 60)],
            appItems: [
                use('Editor', '2023-01-10T09:00:00', 30),
                use('Browser', '2023-01-10T09:30:00', 1),
                use('Editor', '2023-01-10T09:31:00', 1),
                use('loginwindow', '2023-01-10T09:32:00', 60),
                use('Browser', '2023-01-10T12:00:00', 2),
                use('Browser', '2023-01-11T09:00:00', 2),
            ],
        });

        expect(stats.apps.map(({ name, visits, longVisits }) => ({ name, visits, longVisits }))).toEqual([
            { name: 'Editor', visits: 2, longVisits: 1 },
            { name: 'Browser', visits: 3, longVisits: 0 },
        ]);
        expect(stats.hops).toEqual([{ apps: ['Browser', 'Editor'], count: 2 }]);
        expect(stats.visitsOver25Minutes).toBe(1);
        expect(stats.medianVisitSeconds).toBe(120);
        expect(stats.visitCounts.reduce((sum, count) => sum + count, 0)).toBe(5);
        expect(stats.resumed).toEqual({ days: 1, of: 1 });
        expect(stats.switchesPerHour.every((value) => value === null)).toBe(true);
    });

    it('names apps as new only when there is an earlier time to compare with', () => {
        const input = {
            online: [span('2023-01-10T09:00:00', 600)],
            appItems: [
                use('Old', '2023-01-10T09:00:00', 90),
                use('New', '2023-01-10T11:00:00', 90),
                use('Glimpse', '2023-01-10T13:00:00', 5),
            ],
        };
        expect(compute({ ...input, earlierApps: ['Old'] }).newApps).toEqual([{ name: 'New', hours: 1.5 }]);
        expect(compute(input).newApps).toEqual([]);
    });

    it('answers for a year without anything recorded', () => {
        const stats = compute({});
        expect(stats.apps).toEqual([]);
        expect(stats.years).toEqual([]);
        expect(stats.resumed).toEqual({ days: 0, of: 0 });
        expect(stats.medianVisitSeconds).toBe(0);
    });
});

describe('findWrapped', () => {
    let client: Client;
    let db: ReturnType<typeof drizzle>;

    beforeEach(async () => {
        vi.resetModules();
        ({ db, client } = await setupTestDb());
    });

    afterEach(async () => {
        await db.delete(trackItems);
        client.close();
    });

    it('reads the year from the database and hands out no window titles', async () => {
        const row = (taskName: TrackItemType, item: NamedSpan) => ({
            ...item,
            taskName,
            title: 'Secret',
            url: 'secret',
        });
        await db
            .insert(trackItems)
            .values([
                row(TrackItemType.StatusTrackItem, use('ONLINE', '2022-05-01T09:00:00', 60)),
                row(TrackItemType.AppTrackItem, use('Editor', '2022-05-01T09:00:00', 60)),
                row(TrackItemType.StatusTrackItem, use('ONLINE', '2023-05-01T09:00:00', 180)),
                row(TrackItemType.StatusTrackItem, use('IDLE', '2023-05-01T12:00:00', 180)),
                row(TrackItemType.AppTrackItem, use('Browser', '2023-05-01T09:00:00', 400)),
                row(TrackItemType.LogTrackItem, use('Planning', '2023-05-01T09:00:00', 30)),
                row(TrackItemType.StatusTrackItem, use('ONLINE', '2024-05-01T09:00:00', 60)),
            ]);
        const { wrappedService } = await import('../drizzle/worker/queries/wrapped-service');

        const stats = await wrappedService.findWrapped(2023);

        expect(stats.years).toEqual([
            { year: 2022, hours: 1 },
            { year: 2023, hours: 3 },
        ]);
        expect(stats.apps[0]).toMatchObject({ name: 'Browser', hours: 3, visits: 1 });
        expect(stats.newApps).toEqual([{ name: 'Browser', hours: 3 }]);
        expect(stats.tasks).toEqual([{ name: 'Planning', hours: 0.5 }]);
        expect(stats.isYearOver).toBe(true);
        expect(JSON.stringify(stats)).not.toContain('ecret');
    });

    it('reads window titles for patterns only when asked to', async () => {
        const days = Array.from({ length: 200 }, (_, day) => new Date(2023, 0, 1 + day, 10).getTime());
        const row = (taskName: TrackItemType, app: string, beginDate: number, title: string | null) => ({
            app,
            taskName,
            title,
            beginDate,
            endDate: beginDate + 30 * MINUTE,
        });
        const rows = days.flatMap((day, i) => [
            row(TrackItemType.StatusTrackItem, 'ONLINE', day, null),
            row(TrackItemType.AppTrackItem, 'Safari', day, `secret ${['one', 'two', 'three'][i % 3]} - Google Search`),
        ]);
        await db.insert(trackItems).values(rows);
        const { wrappedService } = await import('../drizzle/worker/queries/wrapped-service');

        expect(JSON.stringify(await wrappedService.findWrappedPatterns(2023, false))).not.toContain('secret');
        expect(await wrappedService.findWrappedPatterns(2023, true)).toMatchObject([
            { kind: 'searches', searches: [{ days: 67 }, { days: 67 }, { days: 66 }] },
        ]);
        expect(await wrappedService.findWrappedPatterns(2022, true)).toEqual([]);
    });
});
