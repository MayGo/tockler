import { DateTime } from 'luxon';

export enum CALENDAR_MODE {
    MONTH = 'month',
    YEAR = 'year',
}

export const DAY_MONTH_FORMAT = 'MM-dd';

/** Names the month or year a date is in, to tell which period loaded figures belong to. */
export const periodKey = (date: DateTime, mode: CALENDAR_MODE) =>
    `${mode}:${date.toFormat(mode === CALENDAR_MODE.MONTH ? 'yyyy-MM' : 'yyyy')}`;

/** What a day in Summary is: midnight to midnight, or a workday that runs on until the hour set for its end. */
export enum DAY_MODE {
    CALENDAR = 'calendar',
    WORKDAY = 'workday',
}

const DAY_MODE_KEY = 'tockler_summary_day';

export const readDayMode = (): DAY_MODE => {
    try {
        return localStorage.getItem(DAY_MODE_KEY) === DAY_MODE.CALENDAR ? DAY_MODE.CALENDAR : DAY_MODE.WORKDAY;
    } catch {
        return DAY_MODE.WORKDAY;
    }
};

export const saveDayMode = (mode: DAY_MODE) => {
    try {
        localStorage.setItem(DAY_MODE_KEY, mode);
    } catch {
        // The choice then lasts for this session.
    }
};
