import _ from 'lodash';
import { DateTime } from 'luxon';
import { ITrackItem } from '../../@types/ITrackItem';
import { BREAKPOINT_TIME, convertDate, TIME_FORMAT } from '../../constants';
import { CALENDAR_MODE, DAY_MONTH_FORMAT } from '../../SummaryContext.util';

export const groupByField = (mode) => (item) =>
    mode === CALENDAR_MODE.MONTH
        ? convertDate(item.beginDate).toFormat(DAY_MONTH_FORMAT)
        : convertDate(item.beginDate).month;

export const groupByActualDay = (item) => {
    const date = convertDate(item.beginDate);

    if (date.toFormat(TIME_FORMAT) < BREAKPOINT_TIME) {
        return date.minus({ days: 1 }).toFormat(DAY_MONTH_FORMAT);
    }
    return date.toFormat(DAY_MONTH_FORMAT);
};

export interface ISummary {
    [key: string]: number;
}

export const summariseLog = (items: ITrackItem[], mode: CALENDAR_MODE): ISummary => {
    const data: ISummary = {};

    _(items)
        .groupBy(groupByField(mode))
        .forEach((value, key) => {
            data[key] = _.sumBy(value, (c) => convertDate(c.endDate).diff(convertDate(c.beginDate)).milliseconds);
        });

    return data;
};

export const summariseOnline = (items, mode) => {
    const data: ISummary = {};

    _(items)
        .filter((item) => item.app === 'ONLINE')
        .groupBy(groupByField(mode))
        .forEach((value, key) => {
            data[key] = _.sumBy(value, (c) => convertDate(c.endDate).diff(convertDate(c.beginDate)).milliseconds);
        });
    return data;
};

interface IOnlineTime {
    beginDate: Date;
    endDate: Date;
    online: number;
}

export interface ISummaryOnlineTime {
    [key: string]: IOnlineTime;
}

export const summariseTimeOnline = (
    items: ITrackItem[],
    mode: CALENDAR_MODE,
    beginDate: DateTime,
): ISummaryOnlineTime => {
    if (mode === 'year') {
        return {};
    }
    // We are taking sleep time from next months first day, but going to remove it from end result
    const currentMonth = beginDate.month;

    const data = _(items)
        .filter((item) => item.app === 'ONLINE')
        .groupBy(groupByActualDay)
        .map((value) => {
            return {
                beginDate: _.minBy(value, (c) => convertDate(c.beginDate).toMillis())?.beginDate,
                endDate: _.maxBy(value, (c) => convertDate(c.endDate).toMillis())?.endDate,
                online: _.sumBy(value, (c) => convertDate(c.endDate).diff(convertDate(c.beginDate)).milliseconds),
            };
        })
        .reduce((result, currentValue) => {
            const key = groupByActualDay(currentValue);

            const month = DateTime.fromFormat(key, DAY_MONTH_FORMAT).month;

            if (currentMonth === month) {
                result[key] = currentValue;
            }
            return result;
        }, {});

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
