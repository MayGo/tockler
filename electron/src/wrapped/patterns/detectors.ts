import { daysInYear } from '../wrappedDay';
import { amongMany, Surprise, surpriseOfAtLeast, surpriseOfGap, surpriseOfShift } from './chance';
import type { FoundPattern, MonthHours, ThingKind, ThingName } from './findings.types';
import { dateOfDay, DayNumber, dayNumber, History, Thing, weekdayOf } from './history';

const HOUR = 3_600_000;

export interface Candidate {
    pattern: FoundPattern;
    /** After correction for how many places were searched. Null where the find is a record, not a pattern. */
    surprise: Surprise | null;
    /** The things it is about, so that one thing does not fill the whole list. */
    keys: string[];
    /** Time behind it, in hours. */
    hours: number;
}

export interface Search {
    history: History;
    year: number;
    first: DayNumber;
    last: DayNumber;
    /** The days of the year with use. */
    days: DayNumber[];
    /** How many days had use before a day, over the whole history. */
    usedBefore: (day: DayNumber) => number;
}

export type Detector = (search: Search) => Candidate[];

const isoDay = (day: DayNumber) => dateOfDay(day).toISOString().slice(0, 10);
const isoMonth = (day: DayNumber) => isoDay(day).slice(0, 7);
const nameOf = ({ kind, name }: Thing): ThingName => ({ kind, name });
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const lastOf = <T>(items: T[]) => items[items.length - 1]!;

/** How many of the sorted `days` come before `day`. */
export function countBefore(days: DayNumber[], day: DayNumber) {
    let low = 0;
    let high = days.length;
    while (low < high) {
        const middle = (low + high) >> 1;
        if (days[middle]! < day) {
            low = middle + 1;
        } else {
            high = middle;
        }
    }
    return low;
}

const within = (days: DayNumber[], from: DayNumber, to: DayNumber) =>
    days.slice(countBefore(days, from), countBefore(days, to + 1));

const hoursOn = (thing: Thing, days: DayNumber[]) => sum(days.map((day) => thing.use.get(day)!.time)) / HOUR;

export function searchOf(history: History, year: number): Search {
    const first = dayNumber(new Date(year, 0, 1));
    const last = first + daysInYear(year) - 1;
    return {
        history,
        year,
        first,
        last,
        days: within(history.days, first, last),
        usedBefore: (day) => countBefore(history.days, day),
    };
}

function monthsOf(thing: Thing, from: DayNumber, to: DayNumber): MonthHours {
    const totals = new Map<string, number>();
    const [start, end] = [dateOfDay(from), dateOfDay(to)];
    for (
        let month = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1);
        month <= end.getTime();
        month = new Date(month).setUTCMonth(new Date(month).getUTCMonth() + 1)
    ) {
        totals.set(new Date(month).toISOString().slice(0, 7), 0);
    }
    for (const day of within(thing.days, from, to)) {
        const month = isoMonth(day);
        totals.set(month, totals.get(month)! + thing.use.get(day)!.time / HOUR);
    }
    return [...totals].map(([month, hours]) => ({ month, hours }));
}

/** Searches come and go too fast to have habits of their own. */
const LASTING: ThingKind[] = ['app', 'task', 'site', 'project'];
const lasting = ({ history }: Search, minDays: number) =>
    history.things.filter((thing) => LASTING.includes(thing.kind) && thing.days.length >= minDays);

/** Used in the year on enough days to have a habit. */
const usedInYear = (search: Search, minDays: number) =>
    lasting(search, minDays).flatMap((thing) => {
        const days = within(thing.days, search.first, search.last);
        return days.length >= minDays ? [{ thing, days }] : [];
    });

const HABIT_DAYS = 8;
const WEEKDAY_CHOICES = [[1], [2], [3], [4], [5], [6], [7], [6, 7]];

/** Things that belong to one day of the week, or to the weekend. */
export const findWeekdays: Detector = (search) => {
    const used = usedInYear(search, HABIT_DAYS);
    return used.flatMap(({ thing, days }) => {
        // Compared with the other days of the same stretch: a holiday job on Saturdays is not a habit of the thing.
        const around = within(search.days, days[0]!, lastOf(days));
        const found = WEEKDAY_CHOICES.map((on) => {
            const hits = days.filter((day) => on.includes(weekdayOf(day))).length;
            const usual = around.filter((day) => on.includes(weekdayOf(day))).length / around.length;
            const share = hits / days.length;
            const isClear = share >= (on.length > 1 ? 0.7 : 0.4) && share >= 2 * usual;
            return { on, hits, surprise: isClear ? surpriseOfAtLeast(hits, days.length, usual) : 0 };
        }).reduce((a, b) => (b.surprise > a.surprise ? b : a));
        const pattern: FoundPattern = {
            kind: 'weekday',
            thing: nameOf(thing),
            on: found.on,
            hits: found.hits,
            days: days.length,
            counts: [1, 2, 3, 4, 5, 6, 7].map((weekday) => days.filter((day) => weekdayOf(day) === weekday).length),
        };
        const surprise = amongMany(found.surprise, used.length * WEEKDAY_CHOICES.length);
        return [{ pattern, surprise, keys: [thing.key], hours: hoursOn(thing, days) }];
    });
};

const PARTS_OF_DAY = [
    { from: 4, to: 9 },
    { from: 11, to: 14 },
    { from: 18, to: 22 },
    { from: 21, to: 4 },
];
const isIn = (hour: number, { from, to }: { from: number; to: number }) =>
    from < to ? hour >= from && hour < to : hour >= from || hour < to;

/** Things that belong to one part of the day. */
export const findHours: Detector = (search) => {
    const used = usedInYear(search, HABIT_DAYS);
    const all = Array.from({ length: 24 }, () => 0);
    for (const { thing, days } of used) {
        // Each thing has the same say, or the one app that is always open would decide what is usual.
        days.forEach((day) => (all[thing.use.get(day)!.hour]! += 1 / days.length));
    }
    return used.flatMap(({ thing, days }) => {
        const counts = Array.from({ length: 24 }, () => 0);
        days.forEach((day) => counts[thing.use.get(day)!.hour]!++);
        const found = PARTS_OF_DAY.map((part) => {
            const hits = sum(counts.filter((_, hour) => isIn(hour, part)));
            const usual = sum(all.filter((_, hour) => isIn(hour, part))) / used.length;
            const share = hits / days.length;
            const isClear = share >= 0.6 && share >= 2 * usual;
            return { part, hits, surprise: isClear ? surpriseOfAtLeast(hits, days.length, usual) : 0 };
        }).reduce((a, b) => (b.surprise > a.surprise ? b : a));
        const surprise = amongMany(found.surprise, used.length * PARTS_OF_DAY.length);
        const { part, hits } = found;
        const pattern: FoundPattern = { kind: 'hour', thing: nameOf(thing), ...part, hits, days: days.length, counts };
        return [{ pattern, surprise, keys: [thing.key], hours: hoursOn(thing, days) }];
    });
};

/** One site often goes by two names, which would make a pair of it. */
const PAIRED: ThingKind[] = ['app', 'task'];
const PAIR_DAYS = 6;
/** Something used on more days than this share meets everything. */
const MAX_PAIR_SHARE = 0.5;

/** Two things that keep turning up on the same days. */
export const findPairs: Detector = (search) => {
    const used = usedInYear(search, PAIR_DAYS).filter(
        ({ thing, days }) => PAIRED.includes(thing.kind) && days.length <= search.days.length * MAX_PAIR_SHARE,
    );
    const sets = new Map(used.map(({ thing, days }) => [thing.key, new Set(days)]));
    const pairs = (used.length * (used.length - 1)) / 2;
    const inMonth = (days: DayNumber[]) => {
        const counts = new Map<string, number>();
        days.forEach((day) => counts.set(isoMonth(day), (counts.get(isoMonth(day)) ?? 0) + 1));
        return counts;
    };
    const allMonths = inMonth(search.days);
    const months = new Map(used.map(({ thing, days }) => [thing.key, inMonth(days)]));

    return used.flatMap(({ thing: a, days: aDays }, i) =>
        used.slice(i + 1).flatMap(({ thing: b, days: bDays }): Candidate[] => {
            const shorter = Math.min(aDays.length, bDays.length);
            const bSet = sets.get(b.key)!;
            const both = aDays.filter((day) => bSet.has(day)).length;
            const isOne = a.key.startsWith(b.key) || b.key.startsWith(a.key);
            if (isOne || a.kind !== b.kind || both < PAIR_DAYS || both / Math.max(aDays.length, bDays.length) < 0.5) {
                return [];
            }
            // Expected month by month: two things of the same busy spring meet often without belonging together.
            let expected = 0;
            for (const [month, count] of months.get(a.key)!) {
                expected += (count * (months.get(b.key)!.get(month) ?? 0)) / allMonths.get(month)!;
            }
            if (both < 2 * expected) {
                return [];
            }
            return [
                {
                    pattern: {
                        kind: 'together',
                        things: [nameOf(a), nameOf(b)],
                        both,
                        days: [aDays.length, bDays.length],
                    },
                    surprise: amongMany(surpriseOfAtLeast(both, shorter, expected / shorter), pairs),
                    keys: [a.key, b.key],
                    hours: hoursOn(a, aDays) + hoursOn(b, bDays),
                },
            ];
        }),
    );
};

const WEEK = 7;
const weeksOf = (days: DayNumber[]) => new Set(days.map((day) => Math.floor((day + 3) / WEEK))).size;
const LONG_GAP = 300;
const SETTLED = 45;

/** Things picked up again after most of a year or more. */
export const findComebacks: Detector = (search) => {
    const things = lasting(search, 10);
    return things.flatMap((thing): Candidate[] => {
        const at = thing.days.findIndex(
            (day, i) => i > 0 && day >= search.first && day <= search.last && day - thing.days[i - 1]! >= LONG_GAP,
        );
        const [before, after] = [thing.days.slice(0, at), within(thing.days.slice(at), 0, search.last)];
        if (at < 5 || after.length < 5 || hoursOn(thing, after) < 1) {
            return [];
        }
        const left = lastOf(before);
        const returned = after[0]!;
        const { history } = search;
        const rate = weeksOf(before) / Math.max(1, weeksOf(within(history.days, before[0]!, left)));
        const gap = weeksOf(within(history.days, left + 1, returned - 1));
        return [
            {
                pattern: {
                    kind: 'came-back',
                    thing: nameOf(thing),
                    left: isoDay(left),
                    returned: isoDay(returned),
                    months: monthsOf(thing, before[0]!, search.last),
                },
                surprise: amongMany(surpriseOfGap(Math.min(rate, 0.9), gap), things.length),
                keys: [thing.key],
                hours: hoursOn(thing, after),
            },
        ];
    });
};

/** The day by which the given part of the days of use had passed. */
const dayAt = (days: DayNumber[], part: number) => days[Math.min(days.length - 1, Math.floor(days.length * part))]!;

/** Things that had a steady place for half a year or more, and then lost it. */
export const findStops: Detector = (search) => {
    const things = lasting(search, 40);
    const end = Math.min(search.last, lastOf(search.history.days));
    return things.flatMap((thing): Candidate[] => {
        const first = thing.days[0]!;
        const last = lastOf(thing.days);
        if (last < search.first || last - first < 180 || end - last < 60) {
            return [];
        }
        const { days } = search.history;
        const rate =
            weeksOf(within(thing.days, last - 365, last)) / weeksOf(within(days, Math.max(first, last - 365), last));
        const gap = weeksOf(within(days, last + 1, end));
        return [
            {
                pattern: {
                    kind: 'stopped',
                    thing: nameOf(thing),
                    first: isoDay(first),
                    last: isoDay(last),
                    days: thing.days.length,
                    months: monthsOf(thing, Math.max(first, last - 3 * 365), end),
                },
                surprise: amongMany(surpriseOfGap(Math.min(rate, 0.9), gap), things.length),
                keys: [thing.key],
                hours: thing.time / HOUR,
            },
        ];
    });
};

const PHASE_SHARE = 0.8;
const MAX_PHASE = 120;

/** Things that filled one short stretch and had little place before or after. */
export const findPhases: Detector = (search) => {
    const things = lasting(search, 8);
    const { days } = search.history;
    const end = Math.min(search.last, lastOf(days));
    return things.flatMap((thing): Candidate[] => {
        if (thing.time < 8 * HOUR) {
            return [];
        }
        let best: [number, number] | null = null;
        let time = 0;
        let from = 0;
        thing.days.forEach((day) => {
            time += thing.use.get(day)!.time;
            while (time - thing.use.get(thing.days[from]!)!.time >= PHASE_SHARE * thing.time) {
                time -= thing.use.get(thing.days[from]!)!.time;
                from++;
            }
            const length = day - thing.days[from]!;
            if (time >= PHASE_SHARE * thing.time && (!best || length < best[1] - best[0])) {
                best = [thing.days[from]!, day];
            }
        });
        if (!best) {
            return [];
        }
        const [start, stop]: [number, number] = best;
        const inside = within(thing.days, start, stop);
        const middle = (start + stop) / 2;
        const isInYear = middle >= search.first && middle <= search.last;
        // Both sides have to be on record to say that it came and went.
        const isWhole = start - days[0]! >= SETTLED && end - stop >= SETTLED;
        if (!isInYear || !isWhole || stop - start > MAX_PHASE || inside.length < 6) {
            return [];
        }
        // Counted in weeks: one evening makes the next one likely, so days are not separate chances.
        const weeks = weeksOf(within(days, start, stop));
        const usual = weeks / weeksOf(days);
        const surprise = surpriseOfAtLeast(weeksOf(inside), weeksOf(thing.days), Math.min(0.99, usual));
        return [
            {
                pattern: {
                    kind: 'phase',
                    thing: nameOf(thing),
                    from: isoDay(start),
                    to: isoDay(stop),
                    hours: hoursOn(thing, inside),
                    share: (hoursOn(thing, inside) * HOUR) / thing.time,
                    months: monthsOf(thing, Math.max(days[0]!, start - 150), Math.min(end, stop + 150)),
                },
                surprise: amongMany(surprise, things.length * Math.max(1, weeksOf(days) / weeks)),
                keys: [thing.key],
                hours: hoursOn(thing, inside),
            },
        ];
    });
};

/** How alike two things are used, from what comes right before and after them: 0 to 1. */
function likeness(a: Thing, b: Thing, popularity: Map<string, number>) {
    const weigh = (thing: Thing) =>
        new Map(
            [...thing.neighbours]
                .filter(([key]) => key !== a.key && key !== b.key)
                // Everything borders on the browser, so rare neighbours say more.
                .map(([key, count]) => [key, Math.sqrt(count / (popularity.get(key) ?? 1))]),
        );
    const [x, y] = [weigh(a), weigh(b)];
    const size = (weights: Map<string, number>) => Math.sqrt(sum([...weights.values()].map((value) => value ** 2)));
    const shared = sum([...x].map(([key, value]) => value * (y.get(key) ?? 0)));
    return shared / (size(x) * size(y) || 1);
}

const AROUND = 180;
/** Under this a day an app is a helper, opened from everywhere, and replaces nothing. */
const MIN_DAILY = HOUR / 12;
const MIN_LIKENESS = 0.6;

/**
 * An app that ended about when another one began, and that was used among the same apps. The change is looked for in
 * two ways: where most of the use of one ends and of the other begins, and where the last day of one is about the first
 * of the other, however little the old one was used by then.
 */
export const findTakeovers: Detector = (search) => {
    const { history, usedBefore } = search;
    const apps = lasting(search, 20).filter(
        (thing) => thing.kind === 'app' && thing.time / thing.days.length >= MIN_DAILY,
    );
    const popularity = new Map(apps.map((app) => [app.key, sum([...app.neighbours.values()])]));
    const end = Math.min(search.last, lastOf(history.days));
    const rateOf = (thing: Thing, from: DayNumber, to: DayNumber) =>
        within(thing.days, from, to).length / Math.max(1, usedBefore(to + 1) - usedBefore(from));

    const findAt = (part: number, early: number, late: number) =>
        apps.flatMap((from): Candidate[] => {
            const stop = dayAt(from.days, 1 - part);
            if (stop < search.first || stop > search.last || end - stop < SETTLED || stop - from.days[0]! < 60) {
                return [];
            }
            const others = apps
                .filter((app) => app !== from)
                .map((app) => ({ app, like: likeness(from, app, popularity) }))
                .sort((a, b) => b.like - a.like);
            const starters = others.flatMap(({ app, like }) => {
                const start = dayAt(app.days, part);
                const isThen = start >= stop - early && start <= stop + late && start - history.days[0]! >= SETTLED;
                return isThen ? [{ to: app, start, like }] : [];
            });
            // Many things begin in any month. Only the one app most like the old one can be said to replace it.
            const [match] = starters.filter(({ to, like }) => to === others[0]!.app && like >= MIN_LIKENESS);
            if (!match) {
                return [];
            }
            const { to, start } = match;
            const before = rateOf(from, stop - AROUND, stop);
            const left = rateOf(from, stop + 1, end);
            const after = rateOf(to, start, Math.min(end, start + AROUND));
            if (left > before * 0.25 || after < before * 0.4) {
                return [];
            }
            const chartFrom = Math.max(from.days[0]!, stop - 365);
            const chartTo = Math.min(end, stop + 365);
            return [
                {
                    pattern: {
                        kind: 'took-over',
                        from: nameOf(from),
                        to: nameOf(to),
                        date: isoDay(start),
                        fromMonths: monthsOf(from, chartFrom, chartTo),
                        toMonths: monthsOf(to, chartFrom, chartTo),
                    },
                    // The chance that one of the apps begun in these weeks is the most alike of all. Few apps end at
                    // all, so an end this close to a beginning counts on top of that.
                    surprise: Math.log10(others.length / starters.length) + 1.5,
                    keys: [from.key, to.key],
                    hours: (from.time + to.time) / HOUR,
                },
            ];
        });
    return [...findAt(0.04, 75, 30), ...findAt(0, 21, 21)];
};

/** Things used most in the same month year after year. */
export const findSeasons: Detector = (search) => {
    const things = lasting(search, 12).filter((thing) => lastOf(thing.days) >= search.first);
    const years = [...new Set(search.history.days.map((day) => dateOfDay(day).getUTCFullYear()))];
    // A year counts when most of its months are on record; otherwise the peak is just where the record is.
    const monthsUsed = new Map<number, Set<number>>(years.map((year) => [year, new Set()]));
    for (const day of search.history.days) {
        const date = dateOfDay(day);
        monthsUsed.get(date.getUTCFullYear())!.add(date.getUTCMonth());
    }
    const yearly = things.flatMap((thing) => {
        const byYear = new Map<number, number[]>();
        for (const day of thing.days) {
            const date = dateOfDay(day);
            const year = date.getUTCFullYear();
            if (monthsUsed.get(year)!.size >= 11) {
                const months = byYear.get(year) ?? Array.from({ length: 12 }, () => 0);
                byYear.set(year, months);
                months[date.getUTCMonth()]!++;
            }
        }
        // Only years where one month stands out can tell a season, and only things with three of them.
        const peaks = [...byYear].flatMap(([year, months]) => {
            const most = Math.max(...months);
            return most >= 3 && most >= sum(months) / 2 ? [{ year, month: months.indexOf(most) }] : [];
        });
        return peaks.length >= 3 && peaks.length >= byYear.size / 2 ? [{ thing, byYear, peaks }] : [];
    });
    return yearly.flatMap(({ thing, byYear, peaks }): Candidate[] => {
        const counts = Array.from({ length: 12 }, (_, month) => peaks.filter((peak) => peak.month === month).length);
        const best = counts.indexOf(Math.max(...counts));
        const hits = peaks.filter(({ month }) => month === best);
        if (hits.length < 3 || !hits.some(({ year }) => year === search.year)) {
            return [];
        }
        return [
            {
                pattern: {
                    kind: 'season',
                    thing: nameOf(thing),
                    month: best + 1,
                    years: hits.map(({ year }) => year),
                    ofYears: byYear.size,
                    monthDays: counts.map((_, month) => sum([...byYear.values()].map((months) => months[month]!))),
                },
                // Twelve months to choose from, for each thing with a month that stands out.
                surprise: amongMany(surpriseOfAtLeast(hits.length, peaks.length, 1 / 12), yearly.length * 12),
                keys: [thing.key],
                hours: thing.time / HOUR,
            },
        ];
    });
};

/** Things with a much bigger or smaller share of the time than the year before. */
export const findChanges: Detector = (search) => {
    const things = lasting(search, 30);
    const before = searchOf(search.history, search.year - 1);
    const monthsIn = ({ days }: Search) => {
        const months = new Map<string, DayNumber[]>();
        days.forEach((day) => months.set(isoMonth(day), [...(months.get(isoMonth(day)) ?? []), day]));
        return [...months.values()].filter((month) => month.length >= 5);
    };
    const [old, recent] = [monthsIn(before), monthsIn(search)];
    if (old.length < 6 || recent.length < 4) {
        return [];
    }
    const { dayTime } = search.history;
    return things.flatMap((thing): Candidate[] => {
        const shareOf = (days: DayNumber[]) =>
            sum(days.map((day) => thing.use.get(day)?.time ?? 0)) / sum(days.map((day) => dayTime.get(day)!));
        const [a, b] = [shareOf(old.flat()), shareOf(recent.flat())];
        const hours = hoursOn(thing, within(thing.days, before.first, search.last));
        // Both years need some use: what is all new or all gone is told elsewhere.
        if (Math.min(a, b) < 0.002 || Math.max(a, b) < 0.03 || Math.max(a / b, b / a) < 2.5) {
            return [];
        }
        return [
            {
                pattern: {
                    kind: 'changed',
                    thing: nameOf(thing),
                    before: a,
                    after: b,
                    months: monthsOf(thing, before.first, Math.min(search.last, lastOf(search.history.days))),
                },
                surprise: amongMany(surpriseOfShift(old.map(shareOf), recent.map(shareOf)), things.length),
                keys: [thing.key],
                hours,
            },
        ];
    });
};

/** Something that took over one day and was hardly seen on any other. */
export const findOneDays: Detector = (search) =>
    search.history.things.flatMap((thing): Candidate[] => {
        // A task can run on while the computer is off, so its hours are no share of a day at the computer.
        if (!LASTING.includes(thing.kind) || thing.kind === 'task' || thing.days.length > 5) {
            return [];
        }
        const days = [...thing.days].sort((a, b) => thing.use.get(b)!.time - thing.use.get(a)!.time);
        const [day, next] = days;
        const time = thing.use.get(day!)!.time;
        const share = time / (search.history.dayTime.get(day!) ?? Infinity);
        const isInYear = day! >= search.first && day! <= search.last;
        if (!isInYear || time < 1.5 * HOUR || share < 0.3 || (next && thing.use.get(next)!.time > time / 4)) {
            return [];
        }
        const others = days
            .slice(1)
            .map((other) => ({ date: isoDay(other), hours: thing.use.get(other)!.time / HOUR }));
        return [
            {
                pattern: {
                    kind: 'one-day',
                    thing: nameOf(thing),
                    date: isoDay(day!),
                    hours: time / HOUR,
                    share,
                    others,
                },
                surprise: null,
                keys: [thing.key],
                hours: time / HOUR,
            },
        ];
    });

/** Words people add when they look for an app rather than for the thing it is named after. */
const APP_WORDS = '(app|download|install|mac|macos|windows|linux|online|free|pricing|price|tutorial|editor|login)';

/** Searched for longer ago than this, the word more likely meant something else. */
const MAX_LEAD = 3 * 365;

/** Apps that were searched for long before they were first opened. */
export const findLookedUp: Detector = (search) => {
    const { history } = search;
    const searches = history.things.filter((thing) => thing.kind === 'search');
    return lasting(search, 10).flatMap((app): Candidate[] => {
        const opened = app.days[0]!;
        const isNew = opened >= search.first && opened <= search.last && opened - history.days[0]! >= SETTLED;
        if (app.kind !== 'app' || !isNew || app.name.length < 4) {
            return [];
        }
        const name = app.name.toLocaleLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const about = new RegExp(`^${name}( ${APP_WORDS})*$`);
        const days = searches.filter((item) => about.test(item.name)).flatMap((item) => item.days);
        const searched = Math.min(...days);
        if (!days.length || opened - searched < 30 || opened - searched > MAX_LEAD) {
            return [];
        }
        // An hour for every day, so that the hours of a month are its days.
        const use = new Map(days.map((day) => [day, { time: HOUR, hour: 0 }]));
        const asked: Thing = { ...app, days: [...use.keys()].sort((a, b) => a - b), use };
        const end = Math.min(search.last, lastOf(history.days));
        return [
            {
                pattern: {
                    kind: 'looked-up',
                    thing: nameOf(app),
                    searched: isoDay(searched),
                    opened: isoDay(opened),
                    searches: monthsOf(asked, searched, end).map(({ month, hours: days }) => ({ month, days })),
                    use: monthsOf(app, searched, end),
                },
                surprise: null,
                // A story of its own next to the one about how the app came to be used.
                keys: [`looked-up:${app.key}`],
                hours: app.time / HOUR,
            },
        ];
    });
};

/** Tells words from fingers run over the keyboard, like "asdas". */
const isWritten = (name: string) => new Set(name.replace(/[\s\d]/g, '')).size >= 4;

/** The searches made again and again, on different days. */
export const findSearches: Detector = (search) => {
    const searches = search.history.things
        .filter((thing) => thing.kind === 'search' && isWritten(thing.name))
        .map((thing) => ({ name: thing.name, days: within(thing.days, search.first, search.last).length }))
        .sort((a, b) => b.days - a.days)
        .slice(0, 7)
        .filter(({ days }) => days >= 3);
    if (searches.length < 3 || searches[0]!.days < 5) {
        return [];
    }
    return [{ pattern: { kind: 'searches', searches }, surprise: null, keys: ['searches'], hours: searches[0]!.days }];
};

/** Whether one name becomes the other with one letter added, dropped or changed, or two neighbours swapped. */
export function isSlip(a: string, b: string) {
    if (Math.abs(a.length - b.length) > 1 || a === b) {
        return false;
    }
    let start = 0;
    while (start < Math.min(a.length, b.length) && a[start] === b[start]) {
        start++;
    }
    let end = 0;
    while (end < Math.min(a.length, b.length) - start && a[a.length - 1 - end] === b[b.length - 1 - end]) {
        end++;
    }
    const [x, y] = [a.slice(start, a.length - end), b.slice(start, b.length - end)];
    return (x.length <= 1 && y.length <= 1) || (x.length === 2 && y.length === 2 && x[0] === y[1] && x[1] === y[0]);
}

/** One name written in several ways, with a new way added this year. */
export const findSpellings: Detector = (search) => {
    const found = (['task', 'search'] as const).flatMap((kind) => {
        const things = search.history.things
            .filter((thing) => thing.kind === kind && (kind === 'task' || isWritten(thing.name)))
            .map((thing) => ({
                name: thing.name,
                plain: thing.name.toLocaleLowerCase(),
                days: thing.days.length,
                isNew: thing.days[0]! >= search.first,
            }))
            .sort((a, b) => b.days - a.days);
        const isTwin = (a: string, b: string) =>
            a === b ||
            (a.length >= 5 &&
                isSlip(a, b) &&
                // Digits tell things apart: "Sprint 12" is not a slip of "Sprint 13". Nor is a plural one.
                a.replace(/\D/g, '') === b.replace(/\D/g, '') &&
                `${b}s` !== a &&
                b !== `${a}s`);
        // Slips are looked for around the names used most, which keeps this short with 50,000 searches.
        return things.slice(0, 60).flatMap(({ name, plain, days }) => {
            const twins = things.filter(
                (other) => other.name !== name && other.days <= days && isTwin(plain, other.plain),
            );
            if (days < 3 || twins.length < (kind === 'task' ? 1 : 2) || !twins.some((twin) => twin.isNew)) {
                return [];
            }
            const names = [{ name, days }, ...twins.slice(0, 5).map((twin) => ({ name: twin.name, days: twin.days }))];
            return [{ of: kind, names, key: `spelling:${plain}` }];
        });
    });
    return found.map(({ of, names, key }) => ({
        pattern: { kind: 'spellings', of, names },
        surprise: null,
        keys: [key],
        hours: names.length * 5,
    }));
};
