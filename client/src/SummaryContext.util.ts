import { DateTime } from 'luxon';

export enum CALENDAR_MODE {
    MONTH = 'month',
    YEAR = 'year',
}

export const DAY_MONTH_FORMAT = 'MM-dd';
export const MONTH_FORMAT = 'MM';

/** Names the month or year a date is in, to tell which period loaded figures belong to. */
export const periodKey = (date: DateTime, mode: CALENDAR_MODE) =>
    `${mode}:${date.toFormat(mode === CALENDAR_MODE.MONTH ? 'yyyy-MM' : 'yyyy')}`;
