import { Client } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NewTrackItem, trackItems } from '../drizzle/schema';
import { TrackItemType } from '../enums/track-item-type';
import { setupTestDb } from './db.testUtils';
import { getTimestamp } from './time.testUtils';

vi.mock('electron');
vi.mock('electron-is-dev');
vi.mock('../utils/log-manager');

let client: Client;
let db: ReturnType<typeof drizzle>;

const MINUTE = 60_000;
const FROM = new Date(getTimestamp('2023-01-10T00:00:00')).toISOString();
const TO = new Date(getTimestamp('2023-01-10T23:59:59')).toISOString();

const appItem = (app: string, title: string, startsAt: string, minutes: number, color = '#111111'): NewTrackItem => {
    const beginDate = getTimestamp(startsAt);
    return {
        app,
        title,
        color,
        taskName: TrackItemType.AppTrackItem,
        beginDate,
        endDate: beginDate + minutes * MINUTE,
    };
};

describe('findItemGroups', () => {
    beforeEach(async () => {
        vi.resetModules();
        ({ db, client } = await setupTestDb());

        await db.insert(trackItems).values([
            appItem('Editor', 'main.ts', '2023-01-10T09:00:00', 30),
            appItem('Editor', 'main.ts', '2023-01-10T10:00:00', 20, '#222222'),
            appItem('Editor', 'README.md', '2023-01-10T11:00:00', 5),
            appItem('Browser', 'Docs', '2023-01-10T12:00:00', 40),
            appItem('Browser', '100% done', '2023-01-10T13:00:00', 1),
            // Outside the searched day.
            appItem('Editor', 'main.ts', '2023-01-11T09:00:00', 60),
            // Another kind of item.
            { ...appItem('Editor', 'Planning', '2023-01-10T14:00:00', 90), taskName: TrackItemType.LogTrackItem },
        ]);
    });

    afterEach(async () => {
        await db.delete(trackItems).execute();
        client.close();
    });

    it('adds items up per app, longest first', async () => {
        const { findItemGroups } = (await import('../drizzle/worker/queries/track-item-service')).trackItemService;

        const result = await findItemGroups(FROM, TO, TrackItemType.AppTrackItem, '', 'app');

        expect(result.groupCount).toBe(2);
        expect(result.groups.map(({ app, title, count, duration }) => ({ app, title, count, duration }))).toEqual([
            { app: 'Editor', title: null, count: 3, duration: 55 * MINUTE },
            { app: 'Browser', title: null, count: 2, duration: 41 * MINUTE },
        ]);
    });

    it('adds items up per app and title and takes the colour of the latest item', async () => {
        const { findItemGroups } = (await import('../drizzle/worker/queries/track-item-service')).trackItemService;

        const result = await findItemGroups(FROM, TO, TrackItemType.AppTrackItem, '', 'title');

        expect(result.groupCount).toBe(4);
        expect(result.groups[0]).toMatchObject({ app: 'Editor', title: 'main.ts', count: 2, duration: 50 * MINUTE });
        expect(result.groups[0]?.color).toBe('#222222');
        expect(result.groups[1]).toMatchObject({ app: 'Browser', title: 'Docs', count: 1, duration: 40 * MINUTE });
    });

    it('applies the search text and reports the number of groups before the limit', async () => {
        const { findItemGroups } = (await import('../drizzle/worker/queries/track-item-service')).trackItemService;

        const searched = await findItemGroups(FROM, TO, TrackItemType.AppTrackItem, 'main', 'title');
        expect(searched.groups.map((group) => group.title)).toEqual(['main.ts']);

        const limited = await findItemGroups(FROM, TO, TrackItemType.AppTrackItem, '', 'title', 1);
        expect(limited.groups).toHaveLength(1);
        expect(limited.groupCount).toBe(4);
    });

    it('rejects a grouping it does not know', async () => {
        const { findItemGroups } = (await import('../drizzle/worker/queries/track-item-service')).trackItemService;

        await expect(
            findItemGroups(FROM, TO, TrackItemType.AppTrackItem, '', 'url; DROP TABLE TrackItems' as never),
        ).rejects.toThrow('Cannot group items');
    });

    // The search list's Duration heading sorts by this: a length is not a column of its own.
    it('puts the items of a search in order of how long they lasted', async () => {
        const { findAllItems } = (await import('../drizzle/worker/queries/track-item-service')).trackItemService;
        const minutes = (items: { beginDate: number; endDate: number }[]) =>
            items.map((item) => (item.endDate - item.beginDate) / MINUTE);

        const longestFirst = await findAllItems(
            FROM,
            TO,
            TrackItemType.AppTrackItem,
            '',
            { limit: 10, offset: 0, sortByKey: 'duration', sortByOrder: 'desc' },
            false,
        );
        expect(minutes(longestFirst.data)).toEqual([40, 30, 20, 5, 1]);

        const shortestFirst = await findAllItems(
            FROM,
            TO,
            TrackItemType.AppTrackItem,
            '',
            { limit: 2, offset: 0, sortByKey: 'duration', sortByOrder: 'asc' },
            false,
        );
        expect(minutes(shortestFirst.data)).toEqual([1, 5]);
    });
});
