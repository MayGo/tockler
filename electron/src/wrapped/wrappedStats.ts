import { dayOfYear, daysInYear, minutesIntoDay, nextClockHour, wrappedDate, yearBounds } from './wrappedDay';
import { NamedSpan, Span, WrappedApp, WrappedStats } from './wrapped.types';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;

/** The window check runs every few seconds, so items this close together follow on from one another. */
const VISIT_GAP = 5 * SECOND;
const LONG_VISIT = 10 * MINUTE;
const VERY_LONG_VISIT = 25 * MINUTE;
const VISIT_BUCKETS = 10;
const FIRST_BUCKET = 3 * SECOND;
/** Below this a month says little about how someone works. */
const MIN_MONTH_USE = 5 * HOUR;
const NEW_APP_MIN = HOUR;

const APP_LIMIT = 12;
const LIST_LIMIT = 6;

/** Recorded in place of an app when there was none to see: lock screens, screen savers and failed lookups. */
export const NOT_APPS = new Set([
    'PERMISSION_ERROR',
    'NATIVE',
    'loginwindow',
    'ScreenSaverEngine',
    'UserNotificationCenter',
    'LockApp',
    'LockApp.exe',
    'Windows Default Lock Screen',
]);

export interface WrappedInput {
    year: number;
    now: number;
    /** When the computer was in use, all years up to the end of `year`, in order of `beginDate`. */
    online: Span[];
    /** App items of the year, in order of `beginDate`. */
    appItems: NamedSpan[];
    taskItems: NamedSpan[];
    /** Apps recorded before the year began. */
    earlierApps: string[];
}

/** Joins spans that touch or overlap, so no moment counts twice. */
export function mergeSpans(spans: Span[]): Span[] {
    const merged: Span[] = [];
    for (const { beginDate, endDate } of spans) {
        if (endDate <= beginDate) {
            continue;
        }
        const last = merged[merged.length - 1];
        if (last && beginDate <= last.endDate) {
            last.endDate = Math.max(last.endDate, endDate);
        } else {
            merged.push({ beginDate, endDate });
        }
    }
    return merged;
}

/** The parts of `items` inside `online`. Both in order; where items overlap, the earlier one keeps the time. */
export function clipToOnline<T extends NamedSpan>(items: T[], online: Span[]): T[] {
    const clipped: T[] = [];
    let first = 0;
    let taken = 0;
    for (const item of items) {
        const { beginDate, endDate } = item;
        const begin = Math.max(beginDate, taken);
        if (endDate <= begin) {
            continue;
        }
        taken = endDate;
        while (first < online.length && online[first]!.endDate <= begin) {
            first++;
        }
        for (let i = first; i < online.length && online[i]!.beginDate < endDate; i++) {
            clipped.push({
                ...item,
                beginDate: Math.max(begin, online[i]!.beginDate),
                endDate: Math.min(endDate, online[i]!.endDate),
            });
        }
    }
    return clipped;
}

/** One visit is an unbroken stay in one app, whatever its windows were called. */
export function toVisits(items: NamedSpan[]): NamedSpan[] {
    const visits: NamedSpan[] = [];
    for (const item of items) {
        const last = visits[visits.length - 1];
        if (last && last.app === item.app && item.beginDate - last.endDate < VISIT_GAP) {
            last.endDate = item.endDate;
        } else {
            visits.push({ ...item });
        }
    }
    return visits;
}

const add = <K>(map: Map<K, number>, key: K, amount: number) => map.set(key, (map.get(key) ?? 0) + amount);

const longestFirst = (totals: Map<string, number>, limit: number) =>
    [...totals]
        .sort((a, b) => b[1] - a[1])
        .slice(0, limit)
        .map(([name, time]) => ({ name, hours: time / HOUR }));

const median = (values: number[]) => {
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)] ?? 0;
};

function onlineFigures(online: Span[], year: number) {
    const dayHours = Array.from({ length: daysInYear(year) }, () => 0);
    const daySpans = dayHours.map((): [number, number] | null => null);
    const clockHours = Array.from({ length: 24 }, () => 0);
    const years = new Map<number, number>();

    for (const { beginDate, endDate } of online) {
        for (let begin = beginDate; begin < endDate;) {
            const end = Math.min(endDate, nextClockHour(begin));
            const hours = (end - begin) / HOUR;
            const date = wrappedDate(begin);
            add(years, date.getFullYear(), hours);
            if (date.getFullYear() === year) {
                const day = dayOfYear(date);
                dayHours[day]! += hours;
                clockHours[new Date(begin).getHours()]! += hours;
                // Measured back from the end: a stretch up to 04:00 ends in this day, not at the start of the next.
                const last = minutesIntoDay(end - 1);
                daySpans[day] = [daySpans[day]?.[0] ?? minutesIntoDay(begin), last];
            }
            begin = end;
        }
    }

    return {
        dayHours,
        daySpans,
        clockHours,
        years: [...years].sort((a, b) => a[0] - b[0]).map(([key, hours]) => ({ year: key, hours })),
    };
}

function visitFigures(visits: NamedSpan[]) {
    const totals = new Map<string, WrappedApp>();
    const visitCounts = Array.from({ length: VISIT_BUCKETS }, () => 0);
    const monthUse = Array.from({ length: 12 }, () => 0);
    const monthHops = Array.from({ length: 12 }, () => 0);
    const pairs = new Map<string, { apps: [string, string]; count: number }>();
    const ends = new Map<number, { first: string; last: string }>();

    visits.forEach((visit, i) => {
        const length = visit.endDate - visit.beginDate;
        const date = wrappedDate(visit.beginDate);
        const month = date.getMonth();

        const app = totals.get(visit.app) ?? {
            name: visit.app,
            hours: 0,
            visits: 0,
            longVisits: 0,
            monthHours: Array.from({ length: 12 }, () => 0),
        };
        totals.set(visit.app, app);
        app.hours += length / HOUR;
        app.monthHours[month]! += length / HOUR;
        app.visits++;
        app.longVisits += length >= LONG_VISIT ? 1 : 0;

        const bucket = length <= FIRST_BUCKET ? 0 : Math.ceil(Math.log2(length / FIRST_BUCKET));
        visitCounts[Math.min(bucket, VISIT_BUCKETS - 1)]!++;
        monthUse[month]! += length;

        const day = dayOfYear(date);
        ends.set(day, { first: ends.get(day)?.first ?? visit.app, last: visit.app });

        const previous = visits[i - 1];
        if (previous && previous.app !== visit.app && visit.beginDate - previous.endDate < VISIT_GAP) {
            monthHops[month]!++;
            const apps: [string, string] =
                previous.app < visit.app ? [previous.app, visit.app] : [visit.app, previous.app];
            const key = JSON.stringify(apps);
            const pair = pairs.get(key) ?? { apps, count: 0 };
            pair.count++;
            pairs.set(key, pair);
        }
    });

    const days = [...ends.values()];
    return {
        apps: [...totals.values()].sort((a, b) => b.hours - a.hours),
        visitCounts,
        medianVisitSeconds: Math.round(median(visits.map((visit) => visit.endDate - visit.beginDate)) / SECOND),
        visitsOver25Minutes: visits.filter((visit) => visit.endDate - visit.beginDate >= VERY_LONG_VISIT).length,
        hops: [...pairs.values()].sort((a, b) => b.count - a.count).slice(0, LIST_LIMIT),
        switchesPerHour: monthUse.map((use, month) => (use < MIN_MONTH_USE ? null : monthHops[month]! / (use / HOUR))),
        resumed: {
            days: days.filter((day, i) => i > 0 && day.first === days[i - 1]!.last).length,
            of: Math.max(0, days.length - 1),
        },
    };
}

export function computeWrapped({ year, now, online, appItems, taskItems, earlierApps }: WrappedInput): WrappedStats {
    const { from, to } = yearBounds(year);
    const allOnline = mergeSpans(online);
    const yearOnline = allOnline
        .filter((span) => span.endDate > from && span.beginDate < to)
        .map((span) => ({ beginDate: Math.max(span.beginDate, from), endDate: Math.min(span.endDate, to) }));

    const { apps, ...visits } = visitFigures(
        toVisits(
            clipToOnline(
                appItems.filter((item) => !NOT_APPS.has(item.app)),
                yearOnline,
            ),
        ),
    );

    const taskTotals = new Map<string, number>();
    for (const { app, beginDate, endDate } of taskItems) {
        add(taskTotals, app, Math.max(0, Math.min(endDate, to) - Math.max(beginDate, from)));
    }

    const known = new Set(earlierApps);
    return {
        year,
        isYearOver: now >= to,
        ...onlineFigures(allOnline, year),
        ...visits,
        appHours: apps.reduce((sum, app) => sum + app.hours, 0),
        appCount: apps.length,
        apps: apps.slice(0, APP_LIMIT),
        newApps: earlierApps.length
            ? apps
                  .filter((app) => !known.has(app.name) && app.hours * HOUR >= NEW_APP_MIN)
                  .slice(0, LIST_LIMIT)
                  .map(({ name, hours }) => ({ name, hours }))
            : [],
        tasks: longestFirst(taskTotals, LIST_LIMIT),
    };
}
