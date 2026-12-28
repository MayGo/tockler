import { and, asc, eq, gt, lt, min, sql } from 'drizzle-orm';
import { State } from '../../../enums/state';
import { TrackItemType } from '../../../enums/track-item-type';
import type { Finding } from '../../../wrapped/patterns/findings.types';
import { findPatterns } from '../../../wrapped/patterns/findPatterns';
import { HistoryBuilder, TitledSpan } from '../../../wrapped/patterns/history';
import { DAY_START_HOUR, yearBounds } from '../../../wrapped/wrappedDay';
import { clipToOnline, computeWrapped, mergeSpans, NOT_APPS } from '../../../wrapped/wrappedStats';
import { trackItems } from '../../schema';
import { db } from '../db';

const findOnline = (to: number) =>
    db
        .select({ beginDate: trackItems.beginDate, endDate: trackItems.endDate })
        .from(trackItems)
        .where(
            and(
                eq(trackItems.taskName, TrackItemType.StatusTrackItem),
                eq(trackItems.app, State.Online),
                lt(trackItems.beginDate, to),
            ),
        )
        .orderBy(asc(trackItems.beginDate));

/** Lets the worker answer what came in meanwhile: new items have to be saved while years of old ones are read. */
const letOthersIn = () => new Promise((resolve) => setImmediate(resolve));

/** The figures of one year for the Wrapped page. Worked out here, in the worker: a year can hold 400,000 items. */
async function findWrapped(year: number) {
    const { from, to } = yearBounds(year);
    const columns = { app: trackItems.app, beginDate: trackItems.beginDate, endDate: trackItems.endDate };
    const itemsOfYear = (taskName: TrackItemType) =>
        db
            .select(columns)
            .from(trackItems)
            .where(and(eq(trackItems.taskName, taskName), gt(trackItems.endDate, from), lt(trackItems.beginDate, to)))
            .orderBy(asc(trackItems.beginDate));

    const online = await findOnline(to);
    const earlier = await db
        .selectDistinct({ app: trackItems.app })
        .from(trackItems)
        .where(and(eq(trackItems.taskName, TrackItemType.AppTrackItem), lt(trackItems.beginDate, from)));

    return computeWrapped({
        year,
        now: Date.now(),
        online,
        appItems: await itemsOfYear(TrackItemType.AppTrackItem),
        taskItems: await itemsOfYear(TrackItemType.LogTrackItem),
        earlierApps: earlier.map((row) => row.app),
    });
}

/**
 * What stands out in a year against everything recorded before it. Sites, searches and projects come from window
 * titles, which are read only `withTitles`.
 */
async function findWrappedPatterns(year: number, withTitles: boolean): Promise<Finding[]> {
    const { to } = yearBounds(year);
    const [begin] = await db.select({ first: min(trackItems.beginDate) }).from(trackItems);
    if (!begin?.first || begin.first >= to) {
        return [];
    }
    const online = mergeSpans(await findOnline(to));
    const builder = new HistoryBuilder();
    online.forEach((span) => builder.addOnline(span.beginDate, Math.min(span.endDate, to)));

    // Rows as they come: naming and mapping the columns of millions of them takes longer than reading them. The plus
    // keeps SQLite off the index on taskName, with which it goes through all years for each month.
    const itemsBetween = async (taskName: TrackItemType, from: number, until: number): Promise<TitledSpan[]> => {
        const rows = await db.values<[app: string, title: string | null, beginDate: number, endDate: number]>(sql`
            SELECT ${trackItems.app}, ${withTitles ? trackItems.title : sql`NULL`}, ${trackItems.beginDate}, ${trackItems.endDate}
            FROM ${trackItems}
            WHERE +${trackItems.taskName} = ${taskName}
                AND ${trackItems.beginDate} >= ${from} AND ${trackItems.beginDate} < ${until}
            ORDER BY ${trackItems.beginDate}`);
        return rows.map((row) => ({ app: row[0], title: row[1], beginDate: row[2], endDate: row[3] }));
    };

    const first = new Date(begin.first);
    let at = 0;
    for (let month = new Date(first.getFullYear(), first.getMonth(), 1); month.getTime() < to;) {
        const next = new Date(month.getFullYear(), month.getMonth() + 1, 1, DAY_START_HOUR);
        const [from, until] = [month.getTime(), Math.min(next.getTime(), to)];
        while (at < online.length && online[at]!.endDate <= from) {
            at++;
        }
        const items = await itemsBetween(TrackItemType.AppTrackItem, from, until);
        const apps = items.filter((item) => !NOT_APPS.has(item.app));
        clipToOnline(apps, online.slice(at)).forEach((item) => builder.addApp(item));
        (await itemsBetween(TrackItemType.LogTrackItem, from, until)).forEach((item) => builder.addTask(item));
        month = next;
        await letOthersIn();
    }
    return findPatterns(builder.finish(), year);
}

export const wrappedService = {
    findWrapped,
    findWrappedPatterns,
};

export type WrappedService = typeof wrappedService;
