import { DateTime } from 'luxon';
import { useEffect, useSyncExternalStore } from 'react';
import { TrackItemType } from '../enum/TrackItemType';
import { findAllDayItems, searchFromItems } from './trackItem.api';

/**
 * Which days have time recorded on them, for a calendar to mark and for an empty day to point away from.
 * A day counts when the computer was online on it.
 */
const ONLINE = 'ONLINE';

/** Day numbers with online time, per month ("2025-10"). A month being fetched has no entry yet. */
const months = new Map<string, ReadonlySet<number>>();
const loading = new Set<string>();
const listeners = new Set<() => void>();
let version = 0;

/** A month other than the current one keeps its answer; the current month is asked about again after this. */
const CURRENT_MONTH_FRESH_MS = 60 * 1000;
let currentMonthLoadedAt = 0;

const monthKey = (year: number, month: number) => `${year}-${String(month).padStart(2, '0')}`;

const isCurrentMonth = (year: number, month: number) => {
    const now = DateTime.now();
    return now.year === year && now.month === month;
};

async function load(year: number, month: number) {
    const key = monthKey(year, month);
    if (loading.has(key)) {
        return;
    }
    loading.add(key);
    try {
        const first = DateTime.local(year, month, 1);
        const items = await findAllDayItems(first, first.endOf('month'), TrackItemType.StatusTrackItem);
        const days = new Set<number>();
        for (const item of items) {
            if (item.app !== ONLINE) {
                continue;
            }
            // An item that runs over midnight counts for both days.
            const begin = DateTime.fromMillis(item.beginDate);
            const end = DateTime.fromMillis(item.endDate);
            if (begin.month === month && begin.year === year) {
                days.add(begin.day);
            }
            days.add(end.day);
        }
        months.set(key, days);
        if (isCurrentMonth(year, month)) {
            currentMonthLoadedAt = Date.now();
        }
    } catch {
        // Without an answer no day is marked, and the calendar works as before.
    } finally {
        loading.delete(key);
        version += 1;
        listeners.forEach((listener) => listener());
    }
}

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};

const getVersion = () => version;

/** The days of a month (1 to 12) with time recorded, or null until that is known. */
export function useRecordedDays(year: number, month: number): ReadonlySet<number> | null {
    useSyncExternalStore(subscribe, getVersion);

    useEffect(() => {
        const known = months.has(monthKey(year, month));
        const isStale = isCurrentMonth(year, month) && Date.now() - currentMonthLoadedAt > CURRENT_MONTH_FRESH_MS;
        if (!known || isStale) {
            void load(year, month);
        }
    }, [year, month]);

    return months.get(monthKey(year, month)) ?? null;
}

const nearestOnline = async (from: DateTime, to: DateTime, order: 'asc' | 'desc'): Promise<DateTime | null> => {
    if (to <= from) {
        return null;
    }
    const { data } = await searchFromItems({
        from,
        to,
        taskName: TrackItemType.StatusTrackItem,
        searchStr: ONLINE,
        paging: { limit: 1, offset: 0, sortByKey: 'endDate', sortByOrder: order },
    });
    const item = data[0];
    return item ? DateTime.fromMillis(item.endDate).startOf('day') : null;
};

export interface NeighbourDays {
    previous: DateTime | null;
    next: DateTime | null;
}

/** The nearest days with time recorded before and after `day`. */
export async function findNeighbourDays(day: DateTime): Promise<NeighbourDays> {
    const [previous, next] = await Promise.all([
        nearestOnline(DateTime.fromMillis(0), day.startOf('day'), 'desc'),
        nearestOnline(day.endOf('day'), DateTime.now(), 'asc'),
    ]);
    return { previous, next };
}
