import { and, AnyColumn, asc, desc, eq, gte, inArray, lte, sql } from 'drizzle-orm';
import { DateTime } from 'luxon';
import { State } from '../../../enums/state';
import { TrackItemType } from '../../../enums/track-item-type';
import { ITEM_GROUP_KEYS, ItemGroupKey, OrderByKey, orderByKey } from '../../query.utils';
import { NewTrackItem, TrackItem, trackItems } from '../../schema';
import { db } from '../db';

const DEFAULT_PAGE_SIZE = 20;

/**
 * Matches `searchStr` anywhere in the title, app name or URL (SQLite LIKE, case-insensitive for ASCII).
 * `%` and `_` in the search are matched literally rather than as wildcards.
 */
const searchCondition = (searchStr: string) => {
    const pattern = `%${searchStr.trim().replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
    const matches = (column: AnyColumn) => sql`${column} LIKE ${pattern} ESCAPE '\\'`;
    return sql`(${matches(trackItems.title)} OR ${matches(trackItems.app)} OR ${matches(trackItems.url)})`;
};

const logger = console;

async function createTrackItem(trackItemAttributes: NewTrackItem): Promise<TrackItem> {
    const result = await db.insert(trackItems).values(trackItemAttributes).returning();
    return result[0]!;
}

async function updateTrackItemDb(itemData: Partial<TrackItem>, id: number) {
    logger.debug('Updating track item:', id, itemData);

    const result = await db
        .update(trackItems)
        .set({
            app: itemData.app,
            title: itemData.title,
            url: itemData.url,
            color: itemData.color,
            beginDate: itemData.beginDate,
            endDate: itemData.endDate,
        })
        .where(eq(trackItems.id, id))
        .returning();

    return result.length;
}

async function findItemsForExport(from: string, to: string, taskName: string, searchStr: string) {
    const conditions = [
        eq(trackItems.taskName, taskName),
        gte(trackItems.endDate, new Date(from).getTime()),
        lte(trackItems.endDate, new Date(to).getTime()),
    ];

    if (searchStr) {
        conditions.push(searchCondition(searchStr));
    }

    const results = await db
        .select()
        .from(trackItems)
        .where(and(...conditions));

    return results;
}

async function findAllItems(
    from: string,
    to: string,
    taskName: string,
    searchStr: string,
    paging: { limit: number; offset: number; sortByKey?: OrderByKey; sortByOrder?: 'asc' | 'desc' },
    sumTotal: boolean,
) {
    const conditions = [
        eq(trackItems.taskName, taskName),
        gte(trackItems.endDate, new Date(from).getTime()),
        lte(trackItems.endDate, new Date(to).getTime()),
    ];

    if (searchStr) {
        conditions.push(searchCondition(searchStr));
    }

    const order = orderByKey[paging.sortByKey as OrderByKey] || trackItems.endDate;
    const orderByFn = paging.sortByOrder === 'desc' ? desc : asc;

    // Create query
    let query = db
        .select()
        .from(trackItems)
        .where(and(...conditions))
        .orderBy(orderByFn(order));

    // Execute query with limit and offset
    const data = await query.limit(paging.limit || DEFAULT_PAGE_SIZE).offset(paging.offset || 0);

    // Get total count of items matching the query
    const countResult = await db
        .select({ count: sql`COUNT(*)` })
        .from(trackItems)
        .where(and(...conditions));

    const totalCount = parseInt(countResult[0]?.count as string) || 0;

    if (sumTotal) {
        // Calculate total duration using sql template literal
        const totalResult = await db
            .select({
                totalMs: sql`SUM(${trackItems.endDate}/1000 - ${trackItems.beginDate}/1000)`,
            })
            .from(trackItems)
            .where(and(...conditions))
            .orderBy(orderByFn(order));
        const totalDuration = totalResult[0]?.totalMs || 0;

        return {
            data,
            total: totalCount,
            totalDuration: parseInt(totalDuration as string) * 1000, // Convert seconds to milliseconds
        };
    }

    return { data, total: totalCount };
}

const DEFAULT_GROUP_LIMIT = 100;
const MAX_GROUP_LIMIT = 500;

/**
 * The items `findAllItems` would return, added up per app or per app and title, longest first.
 * `groupCount` is the number of groups before the limit is applied.
 */
async function findItemGroups(
    from: string,
    to: string,
    taskName: string,
    searchStr: string,
    groupBy: ItemGroupKey,
    limit = DEFAULT_GROUP_LIMIT,
) {
    if (!ITEM_GROUP_KEYS.includes(groupBy)) {
        throw new Error(`Cannot group items by ${String(groupBy)}`);
    }

    const conditions = [
        eq(trackItems.taskName, taskName),
        gte(trackItems.endDate, new Date(from).getTime()),
        lte(trackItems.endDate, new Date(to).getTime()),
    ];

    if (searchStr) {
        conditions.push(searchCondition(searchStr));
    }

    const groupColumns = groupBy === 'title' ? [trackItems.app, trackItems.title] : [trackItems.app];
    const duration = sql<number>`SUM(${trackItems.endDate} - ${trackItems.beginDate})`;
    const rowLimit = Math.min(Math.max(1, Math.floor(Number(limit)) || DEFAULT_GROUP_LIMIT), MAX_GROUP_LIMIT);

    const rows = await db
        .select({
            app: trackItems.app,
            // With a single MAX() SQLite takes the other plain columns from the row that holds the maximum,
            // so the title and colour are those of the group's latest item.
            title: trackItems.title,
            color: trackItems.color,
            lastEndDate: sql<number>`MAX(${trackItems.endDate})`,
            count: sql<number>`COUNT(*)`,
            duration,
        })
        .from(trackItems)
        .where(and(...conditions))
        .groupBy(...groupColumns)
        .orderBy(desc(duration))
        .limit(rowLimit);

    const counted = await db
        .select({ count: sql<number>`COUNT(*)` })
        .from(
            db
                .select({ app: trackItems.app })
                .from(trackItems)
                .where(and(...conditions))
                .groupBy(...groupColumns)
                .as('item_groups'),
        );

    return {
        groups: rows.map((row) => ({
            ...row,
            title: groupBy === 'title' ? row.title : null,
            lastEndDate: Number(row.lastEndDate),
            count: Number(row.count),
            duration: Number(row.duration),
        })),
        groupCount: Number(counted[0]?.count) || 0,
    };
}

async function findAllDayItemsDb(from: string, to: string, taskName: string) {
    console.log('findAllDayItems', from, to, taskName);

    const data = await db
        .select()
        .from(trackItems)
        .where(
            and(
                eq(trackItems.taskName, taskName),
                gte(trackItems.endDate, new Date(from).getTime()),
                lte(trackItems.endDate, new Date(to).getTime()),
            ),
        )
        .orderBy(asc(trackItems.beginDate));

    return data;
}

async function findFirstChunkLogItemsDb() {
    const items = await db
        .select({
            color: trackItems.color,
            app: trackItems.app,
            title: trackItems.title,
            beginDate: sql`MIN(${trackItems.beginDate})`,
            endDate: sql`MAX(${trackItems.endDate})`,
            totalDuration: sql`SUM(${trackItems.endDate} - ${trackItems.beginDate})`,
        })
        .from(trackItems)
        .where(eq(trackItems.taskName, TrackItemType.LogTrackItem))
        .groupBy(trackItems.app, trackItems.title)
        .orderBy(desc(trackItems.endDate))
        .limit(10);

    return items;
}

async function findFirstTrackItem() {
    return await db
        .select()
        .from(trackItems)
        .where(eq(trackItems.taskName, TrackItemType.AppTrackItem))
        .orderBy(trackItems.beginDate)
        .limit(1);
}

async function findLastOnlineItem() {
    const appName = State.Online;

    const results = await db
        .select()
        .from(trackItems)
        .where(and(eq(trackItems.app, appName), eq(trackItems.taskName, TrackItemType.StatusTrackItem)))
        .orderBy(desc(trackItems.endDate))
        .limit(1);

    return results[0];
}

async function updateTrackItemColor(appName: string, color: string) {
    await db.update(trackItems).set({ color }).where(eq(trackItems.app, appName));
}

async function findById(id: number) {
    const row = await db.select().from(trackItems).where(eq(trackItems.id, id));
    return row[0] as TrackItem | undefined;
}

async function deleteById(id: number) {
    logger.debug('Deleting track item:', id);

    await db.delete(trackItems).where(eq(trackItems.id, id));

    return id;
}

async function deleteByIds(ids: number[]) {
    logger.debug('Deleting track items:', ids);

    if (ids.length === 0) {
        return ids;
    }

    // Use transaction for better performance with bulk operations
    await db.delete(trackItems).where(inArray(trackItems.id, ids));

    return ids;
}

async function findAllFromLastHoursDb(hours: number) {
    const now = DateTime.now();

    const items = await db
        .select()
        .from(trackItems)
        .where(
            and(
                eq(trackItems.app, State.Online),
                eq(trackItems.taskName, TrackItemType.StatusTrackItem),
                gte(trackItems.endDate, now.minus({ hours }).toMillis()),
            ),
        )
        .orderBy(asc(trackItems.beginDate));

    return items;
}

export const trackItemService = {
    createTrackItem,
    updateTrackItemDb,
    findItemsForExport,
    findAllItems,
    findItemGroups,
    findAllDayItemsDb,
    findFirstChunkLogItemsDb,
    findFirstTrackItem,
    findLastOnlineItem,
    updateTrackItemColor,
    findById,
    deleteById,
    deleteByIds,
    findAllFromLastHoursDb,
};

export type TrackItemService = typeof trackItemService;
