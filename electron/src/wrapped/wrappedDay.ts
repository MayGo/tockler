const HOUR = 3_600_000;

/** A day begins at this hour: time after midnight belongs to the evening before. */
export const DAY_START_HOUR = 4;

/** The local date a moment counts for, with the day beginning at DAY_START_HOUR. */
export function wrappedDate(time: number) {
    const date = new Date(time);
    if (date.getHours() < DAY_START_HOUR) {
        date.setDate(date.getDate() - 1);
    }
    return date;
}

/** Where a local date falls in its year, 0 for 1 January. Counted in calendar days, so clock changes do not shift it. */
export const dayOfYear = (date: Date) =>
    Math.round(
        (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(date.getFullYear(), 0, 1)) /
            (24 * HOUR),
    );

export const daysInYear = (year: number) => dayOfYear(new Date(year, 11, 31)) + 1;

/** From 04:00 on 1 January to 04:00 on the next. */
export const yearBounds = (year: number) => ({
    from: new Date(year, 0, 1, DAY_START_HOUR).getTime(),
    to: new Date(year + 1, 0, 1, DAY_START_HOUR).getTime(),
});

/** Minutes on the clock since the midnight that `time`'s day began with: 01:30 at night is 25 hours and a half. */
export function minutesIntoDay(time: number) {
    const date = new Date(time);
    const hours = date.getHours() < DAY_START_HOUR ? date.getHours() + 24 : date.getHours();
    return hours * 60 + date.getMinutes();
}

/** The next full hour on the local clock, also where the clock is offset by half an hour. */
export function nextClockHour(time: number) {
    const date = new Date(time);
    date.setMinutes(60, 0, 0);
    return Math.max(date.getTime(), time + 1);
}
