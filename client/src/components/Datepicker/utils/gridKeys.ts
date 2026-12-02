import { addDays, addMonths, endOfWeek, format, isSameDay, startOfDay, startOfWeek } from 'date-fns';
import { FirstDayOfWeek, MonthType } from '@datepicker-react/hooks';

/** One cell of a month's grid: a day, or null for a blank before the 1st or after the last day. */
export type GridCell<T> = T | null;

const DAYS_IN_WEEK = 7;

/** Names a day button in the page, so the calendar can find the one to focus. */
export const dayKey = (date: Date) => format(date, 'yyyy-MM-dd');

/** The full weekday names in the order of the calendar's columns, for the column headers. */
export const weekdayNames = (firstDayOfWeek: FirstDayOfWeek): string[] => {
    const start = startOfWeek(new Date(), { weekStartsOn: firstDayOfWeek });
    return Array.from({ length: DAYS_IN_WEEK }, (_, index) => format(addDays(start, index), 'EEEE'));
};

/**
 * Cuts a month's cells into rows of seven. The date library marks the blanks before the 1st with a number and
 * leaves the last week short; here every blank is null and the last week is filled, so each row is a whole row.
 */
export const toWeeks = <T extends object>(cells: readonly (T | number)[]): GridCell<T>[][] => {
    const weeks: GridCell<T>[][] = [];
    for (let start = 0; start < cells.length; start += DAYS_IN_WEEK) {
        const week: GridCell<T>[] = cells
            .slice(start, start + DAYS_IN_WEEK)
            .map((cell) => (typeof cell === 'number' ? null : cell));
        while (week.length < DAYS_IN_WEEK) {
            week.push(null);
        }
        weeks.push(week);
    }
    return weeks;
};

interface MoveDayOptions {
    from: Date;
    /** The `key` of the keyboard event. */
    key: string;
    firstDayOfWeek: FirstDayOfWeek;
    /** True for a day that cannot be chosen, such as one after the maximum date. */
    isDisabled: (date: Date) => boolean;
}

const rawTarget = (from: Date, key: string, firstDayOfWeek: FirstDayOfWeek): Date | null => {
    switch (key) {
        case 'ArrowLeft':
            return addDays(from, -1);
        case 'ArrowRight':
            return addDays(from, 1);
        case 'ArrowUp':
            return addDays(from, -DAYS_IN_WEEK);
        case 'ArrowDown':
            return addDays(from, DAYS_IN_WEEK);
        case 'Home':
            return startOfWeek(from, { weekStartsOn: firstDayOfWeek });
        case 'End':
            return startOfDay(endOfWeek(from, { weekStartsOn: firstDayOfWeek }));
        // A month with fewer days ends the move on its last day: 31 March goes to 30 April.
        case 'PageUp':
            return addMonths(from, -1);
        case 'PageDown':
            return addMonths(from, 1);
        default:
            return null;
    }
};

/**
 * The day the keyboard focus moves to from `from` for a key, or null when the key does not move the focus.
 * Arrows move by a day and by a week, Home and End go to the ends of the week, Page Up and Page Down move by a
 * month. A move that would land on a day that cannot be chosen stops at the last day before it that can, which
 * may be the day the focus is already on.
 */
export const moveDay = ({ from, key, firstDayOfWeek, isDisabled }: MoveDayOptions): Date | null => {
    const target = rawTarget(from, key, firstDayOfWeek);
    if (!target) {
        return null;
    }
    const back = target > from ? -1 : 1;
    let day = target;
    while (!isSameDay(day, from) && isDisabled(day)) {
        day = addDays(day, back);
    }
    return day;
};

interface EntryDayOptions {
    /** The days of one month, in order. */
    days: readonly Date[];
    /**
     * The days to try first, in order: the day the focus was last on, the selected day, today. Null entries
     * and days of other months are skipped.
     */
    preferred: readonly (Date | null)[];
    isDisabled: (date: Date) => boolean;
}

/**
 * The one day of a month's grid that Tab stops on: the first preferred day that is in the month and can be
 * chosen, otherwise the first day that can be chosen. Null when no day of the month can be.
 */
export const entryDay = ({ days, preferred, isDisabled }: EntryDayOptions): Date | null => {
    const enabled = days.filter((day) => !isDisabled(day));
    for (const candidate of preferred) {
        const match = candidate && enabled.find((day) => isSameDay(day, candidate));
        if (match) {
            return match;
        }
    }
    return enabled[0] ?? null;
};

const monthIndex = (year: number, month: number) => year * 12 + month;

/**
 * Which way the calendar has to turn to show a day: 'previous' for a day before the first month on show,
 * 'next' for one after the last, null when its month is already on show.
 */
export const pageToShow = (
    target: Date,
    shownMonths: readonly Pick<MonthType, 'year' | 'month'>[],
): 'previous' | 'next' | null => {
    const first = shownMonths[0];
    const last = shownMonths[shownMonths.length - 1];
    if (!first || !last) {
        return null;
    }
    const index = monthIndex(target.getFullYear(), target.getMonth());
    if (index < monthIndex(first.year, first.month)) {
        return 'previous';
    }
    if (index > monthIndex(last.year, last.month)) {
        return 'next';
    }
    return null;
};
