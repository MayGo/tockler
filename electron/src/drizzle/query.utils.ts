import { trackItems } from './schema';

// Apply sorting if provided
export const orderByKey = {
    beginDate: trackItems.beginDate,
    endDate: trackItems.endDate,
    app: trackItems.app,
    title: trackItems.title,
    taskName: trackItems.taskName,
    url: trackItems.url,
};

export type OrderByKey = keyof typeof orderByKey;

/** What search results can be grouped by. */
export const ITEM_GROUP_KEYS = ['app', 'title'] as const;

export type ItemGroupKey = (typeof ITEM_GROUP_KEYS)[number];
