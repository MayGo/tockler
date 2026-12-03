import { Client } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { reportToCsv } from '../app/exportFile';
import { appSettings, categories, trackItems } from '../drizzle/schema';
import { TrackItemType } from '../enums/track-item-type';
import { setupTestDb } from './db.testUtils';
import { getTimestamp } from './time.testUtils';

vi.mock('electron');
vi.mock('electron-is-dev');

const HOUR = 3_600_000;

let client: Client;
let db: ReturnType<typeof drizzle>;

const item = (app: string, begin: string, hours: number, taskName = TrackItemType.AppTrackItem, title = 'x') => ({
    app,
    title,
    taskName,
    beginDate: getTimestamp(begin),
    endDate: getTimestamp(begin) + hours * HOUR,
});

describe('retention and reports', () => {
    beforeEach(async () => {
        vi.resetModules();
        ({ db, client } = await setupTestDb());
        const [work] = await db.insert(categories).values({ name: 'Work' }).returning();
        await db.insert(appSettings).values({ name: 'Code', categoryId: work!.id });
        await db
            .insert(trackItems)
            .values([
                item('Code', '2023-01-09T09:00:00', 2),
                item('Code', '2023-01-10T00:30:00', 1),
                item('Slack', '2023-01-10T10:00:00', 0.5),
                item('Planning', '2023-01-10T10:00:00', 3, TrackItemType.LogTrackItem, 'Sprint'),
            ]);
    });

    afterEach(async () => {
        await db.delete(trackItems);
        client.close();
    });

    const service = async () => (await import('../drizzle/worker/queries/track-item-service')).trackItemService;

    it('deletes only what ended before the cut', async () => {
        const { countItemsEndedBefore, deleteItemsEndedBefore } = await service();
        const cut = getTimestamp('2023-01-10T00:00:00');

        expect(await countItemsEndedBefore(cut)).toBe(1);
        expect(await deleteItemsEndedBefore(cut)).toBe(1);
        expect(await db.select().from(trackItems)).toHaveLength(3);
        expect(await deleteItemsEndedBefore(cut)).toBe(0);
    });

    it('adds up time per local day by category, with apps that have none under one name', async () => {
        const { findReportRows } = await service();
        const rows = await findReportRows(
            getTimestamp('2023-01-09T00:00:00'),
            getTimestamp('2023-01-10T23:59:59'),
            'category',
        );

        expect(rows).toEqual([
            { day: '2023-01-09', name: 'Work', description: '', duration: 2 * HOUR },
            { day: '2023-01-10', name: 'Work', description: '', duration: HOUR },
            { day: '2023-01-10', name: 'No category', description: '', duration: HOUR / 2 },
        ]);
    });

    it('lists tasks with their description, as hours to add up', async () => {
        const { findReportRows } = await service();
        const rows = await findReportRows(
            getTimestamp('2023-01-10T00:00:00'),
            getTimestamp('2023-01-10T23:59:59'),
            'task',
        );

        expect(reportToCsv('task', rows)).toBe(
            'Date;Task;Description;Hours;Duration\n2023-01-10;Planning;Sprint;3.00;3:00\n',
        );
    });
});
