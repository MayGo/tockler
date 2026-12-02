import { DateTime } from 'luxon';
import { TrackItemType } from './enum/TrackItemType';

const wholeSecond = (ms: number) => Math.floor(ms / 1000) * 1000;

/**
 * The length of an item as its two times show it. Times are shown to the second, so the length is taken between
 * those whole seconds: 17:13:38 to 17:16:00 reads 2m 22s, whatever the milliseconds were.
 */
export const clockDuration = (beginDate: number, endDate: number) =>
    Math.max(wholeSecond(endDate) - wholeSecond(beginDate), 0);

export const diffAndFormatShort = (beginDate: number, endDate: number) =>
    formatDurationInternal(clockDuration(beginDate, endDate));

const splitDuration = (dur: number) => {
    const totalSeconds = Math.floor(Math.abs(dur) / 1000);
    return {
        hours: Math.floor(totalSeconds / 3600),
        minutes: Math.floor((totalSeconds % 3600) / 60),
        seconds: totalSeconds % 60,
    };
};

/** An exact duration: "2h 4m 19s". Hours keep counting past 24, because tracked time is read in hours. */
export const formatDurationInternal = (dur: number) => {
    if (!dur) {
        return '0s';
    }
    const { hours, minutes, seconds } = splitDuration(dur);
    return [hours && `${hours}h`, minutes && `${minutes}m`, seconds && `${seconds}s`].filter(Boolean).join(' ');
};

/**
 * A duration for totals: seconds are dropped once there is an hour ("158h 1m", "45m 40s"). The minutes stay even
 * when there are none, so a column of these lines up: "10h 0m" between "11h 46m" and "10h 6m".
 */
export const formatDurationCompact = (dur: number) => {
    const { hours, minutes } = splitDuration(dur);
    if (!dur) {
        return '0m';
    }
    if (hours === 0) {
        return formatDurationInternal(dur);
    }
    return `${hours}h ${minutes}m`;
};

const HOUR_MS = 60 * 60 * 1000;

/**
 * The total under a list of durations. When any row is short enough to show its seconds, the total shows its
 * own: "52m 28s" and "37m 18s" add up to "1h 29m 46s", and a total cut to "1h 29m" looks like a wrong sum.
 */
export const formatDurationTotal = (total: number, rows: readonly number[]) =>
    rows.some((row) => row > 0 && row < HOUR_MS) ? formatDurationInternal(total) : formatDurationCompact(total);

export const ITEM_TYPES = {
    [TrackItemType.AppTrackItem]: 'App',
    [TrackItemType.StatusTrackItem]: 'Status',
    [TrackItemType.LogTrackItem]: 'Task',
};

// Constants for localStorage keys
export const STORAGE_KEYS = {
    VISIBLE_RANGE: 'tockler_visible_range',
};

/**
 * Saves the visible range to localStorage
 * @param visibleTimerange Array of DateTime objects [start, end]
 */
export const saveVisibleRange = (visibleTimerange: DateTime[]): void => {
    if (!visibleTimerange || visibleTimerange.length !== 2) {
        console.error('Invalid visible range found in localStorage');
        return;
    }

    try {
        const serialized = JSON.stringify(visibleTimerange.map((dt) => dt.toISO()));
        localStorage.setItem(STORAGE_KEYS.VISIBLE_RANGE, serialized);
        console.log('Saved visible range to localStorage:', serialized);
    } catch (error) {
        console.error('Failed to save visible range to localStorage:', error);
    }
};

/**
 * Loads the visible range from localStorage
 * @returns Array of DateTime objects [start, end] or null if not found
 */
export const loadVisibleRange = (): DateTime[] | null => {
    try {
        const serialized = localStorage.getItem(STORAGE_KEYS.VISIBLE_RANGE);
        if (!serialized) {
            return null;
        }

        const parsed = JSON.parse(serialized);
        if (!Array.isArray(parsed) || parsed.length !== 2) {
            console.error('Invalid visible range found in localStorage');
            return null;
        }

        console.log('Loaded visible range from localStorage:', parsed);
        return parsed.map((isoString) => DateTime.fromISO(isoString));
    } catch (error) {
        console.error('Failed to load visible range from localStorage:', error);
        return null;
    }
};
