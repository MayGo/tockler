import { sql } from 'drizzle-orm';
import { trackItems } from './schema';

// Apply sorting if provided
export const orderByKey = {
    beginDate: trackItems.beginDate,
    endDate: trackItems.endDate,
    // How long an item lasted: not a column, so the search list can still be put in order of it.
    duration: sql`${trackItems.endDate} - ${trackItems.beginDate}`,
    app: trackItems.app,
    title: trackItems.title,
    taskName: trackItems.taskName,
    url: trackItems.url,
};

export type OrderByKey = keyof typeof orderByKey;

/** What search results can be grouped by. */
export const ITEM_GROUP_KEYS = ['app', 'title'] as const;

export type ItemGroupKey = (typeof ITEM_GROUP_KEYS)[number];

/** What a report adds time up by, per day. */
export const REPORT_KINDS = ['app', 'category', 'task', 'status'] as const;

export type ReportKind = (typeof REPORT_KINDS)[number];
