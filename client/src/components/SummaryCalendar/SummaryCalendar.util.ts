import _ from 'lodash';
import { DateTime } from 'luxon';
import { ITrackItem } from '../../@types/ITrackItem';
import { convertDate, DAY_START_HOUR } from '../../constants';
import { CALENDAR_MODE, DAY_MONTH_FORMAT } from '../../SummaryContext.util';

const HOUR_MS = 60 * 60 * 1000;

/**
 * Midnight of the day an instant counts towards. A day starts at `dayStartHour`: with 4, 02:30 on the 11th counts
 * towards the 10th. With 0 every day is a calendar day. Read off the clock, not counted back in hours: on the night
 * the clocks go forward, four hours before 04:30 is still the day before.
 */
export const dayOf = (ms: number, dayStartHour = DAY_START_HOUR) => {
    const time = DateTime.fromMillis(ms);
    const midnight = time.startOf('day');
    return time.hour < dayStartHour ? midnight.minus({ days: 1 }) : midnight;
};

/** A time as hours on the clock from a day's midnight: 08:30 is 8.5, and 01:00 the next night is 25. */
const clockHoursFrom = (day: DateTime, ms: number) => {
    const time = DateTime.fromMillis(ms);
    const days = Math.round(time.startOf('day').diff(day, 'days').days);
    return days * 24 + time.hour + time.minute / 60 + time.second / 3600 + time.millisecond / HOUR_MS;
};

/** The days a summary covers, first and last included. */
export interface SummaryPeriod {
    from: DateTime;
    to: DateTime;
}

/** The whole month or year a date is in. */
export const periodOf = (date: DateTime, mode: CALENDAR_MODE): SummaryPeriod => {
    const unit = mode === CALENDAR_MODE.MONTH ? 'month' : 'year';
    return { from: date.startOf(unit), to: date.endOf(unit) };
};

/** What a summary adds up: days (month view) or months (year view) of a period, each day starting at an hour. */
export interface SummaryScope {
    mode: CALENDAR_MODE;
    period: SummaryPeriod;
    /** 0 for calendar days; the hour a workday ends for workdays. */
    dayStartHour: number;
}

/** What the summaries read of an item. */
type TimedItem = Pick<ITrackItem, 'app' | 'beginDate' | 'endDate'>;

interface DayPiece {
    day: DateTime;
    beginDate: number;
    endDate: number;
}

/** An item cut where one day ends and the next begins, each piece with the day it counts towards. */
const splitByDay = (item: TimedItem, dayStartHour: number): DayPiece[] => {
    const pieces: DayPiece[] = [];
    let begin = convertDate(item.beginDate).toMillis();
    const end = convertDate(item.endDate).toMillis();
    while (begin < end) {
        const day = dayOf(begin, dayStartHour);
        const dayEnd = day.plus({ days: 1 }).set({ hour: dayStartHour }).toMillis();
        const pieceEnd = Math.min(end, dayEnd);
        pieces.push({ day, beginDate: begin, endDate: pieceEnd });
        begin = pieceEnd;
    }
    return pieces;
};

const keyOf = (day: DateTime, mode: CALENDAR_MODE) =>
    mode === CALENDAR_MODE.MONTH ? day.toFormat(DAY_MONTH_FORMAT) : String(day.month);

/** The pieces of the items that fall on the days of the period. */
const piecesIn = (items: TimedItem[], { period, dayStartHour }: SummaryScope) => {
    const from = period.from.startOf('day');
    const to = period.to.startOf('day');
    return items
        .flatMap((item) => splitByDay(item, dayStartHour))
        .filter((piece) => piece.day >= from && piece.day <= to);
};

const sumByKey = (items: TimedItem[], scope: SummaryScope): ISummary => {
    const data: ISummary = {};
    for (const piece of piecesIn(items, scope)) {
        const key = keyOf(piece.day, scope.mode);
        data[key] = (data[key] ?? 0) + piece.endDate - piece.beginDate;
    }
    return data;
};

export interface ISummary {
    [key: string]: number;
}

/** Time logged to tasks per day or month of the period. */
export const summariseLog = (items: TimedItem[], scope: SummaryScope): ISummary => sumByKey(items, scope);

/** Online time per day or month of the period. */
export const summariseOnline = (items: TimedItem[], scope: SummaryScope): ISummary =>
    sumByKey(
        items.filter((item) => item.app === 'ONLINE'),
        scope,
    );

export interface IOnlineTime {
    /** Midnight of the day: a night past midnight counts towards it, so the times may fall on the next date. */
    day: number;
    beginDate: number;
    endDate: number;
    online: number;
    /** The first and the last time online as hours from the day's midnight: 8.5 is 08:30, 25 is 01:00 after. */
    firstHour: number;
    lastHour: number;
}

export interface ISummaryOnlineTime {
    [key: string]: IOnlineTime;
}

/** The first and the last time online on each day of the month, and the online time between. */
export const summariseTimeOnline = (items: TimedItem[], scope: SummaryScope): ISummaryOnlineTime => {
    if (scope.mode === CALENDAR_MODE.YEAR) {
        return {};
    }
    const data: ISummaryOnlineTime = {};
    const online = items.filter((item) => item.app === 'ONLINE');
    for (const piece of piecesIn(online, scope)) {
        const key = keyOf(piece.day, scope.mode);
        const day = data[key];
        const beginDate = Math.min(day?.beginDate ?? piece.beginDate, piece.beginDate);
        const endDate = Math.max(day?.endDate ?? piece.endDate, piece.endDate);
        data[key] = {
            day: piece.day.toMillis(),
            beginDate,
            endDate,
            online: (day?.online ?? 0) + piece.endDate - piece.beginDate,
            firstHour: clockHoursFrom(piece.day, beginDate),
            lastHour: clockHoursFrom(piece.day, endDate),
        };
    }
    return data;
};

export interface PeriodFigures {
    /** Days (month view) or months (year view) with any online time. */
    recorded: number;
    onlineTotal: number;
    tasksTotal: number;
    /** Online time per recorded day or month. */
    average: number;
    /** The key of the day or month with the most online time, as used in the summaries. */
    longestKey: string | null;
    longestMs: number;
    /** Recorded days whose online time reached the workday length. Zero when no length is set. */
    reachedWorkday: number;
}

/** The figures shown above the calendar for the month or year it displays. */
export const getPeriodFigures = (online: ISummary, tasks: ISummary, workdayMs = 0): PeriodFigures => {
    const recordedEntries = Object.entries(online).filter(([, ms]) => ms > 0);
    const onlineTotal = _.sumBy(recordedEntries, ([, ms]) => ms);
    const longest = _.maxBy(recordedEntries, ([, ms]) => ms);

    return {
        recorded: recordedEntries.length,
        onlineTotal,
        tasksTotal: _.sum(Object.values(tasks)),
        average: recordedEntries.length > 0 ? onlineTotal / recordedEntries.length : 0,
        longestKey: longest ? longest[0] : null,
        longestMs: longest ? longest[1] : 0,
        reachedWorkday: workdayMs > 0 ? recordedEntries.filter(([, ms]) => ms >= workdayMs).length : 0,
    };
};

/** Adds up a summary over the given keys, e.g. the days of one week. */
export const sumSummary = (summary: ISummary, keys: string[]) => _.sumBy(keys, (key) => summary[key] ?? 0);

/**
 * A summary key as a date: "10-09" is a day, "10" a month. The key's own shape decides, because for a moment
 * after switching between month and year the summaries still hold the other view's keys.
 */
export const periodKeyLabel = (key: string, year: number): string | undefined => {
    if (key.includes('-')) {
        const day = DateTime.fromFormat(key, DAY_MONTH_FORMAT).set({ year });
        return day.isValid ? day.toFormat('ccc d MMM') : undefined;
    }
    const month = Number(key);
    return Number.isInteger(month) && month >= 1 && month <= 12
        ? DateTime.fromObject({ year, month }).toFormat('MMMM')
        : undefined;
};
