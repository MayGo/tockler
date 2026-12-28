import { DateTime } from 'luxon';
import { useEffect, useState } from 'react';

/** From a week before New Year's Eve until two weeks into January. */
const FIRST_DAY_IN_DECEMBER = 24;
const LAST_DAY_IN_JANUARY = 14;
const HOUR = 3_600_000;

const isAfterglow = (now: DateTime) => now.month === 1 && now.day <= LAST_DAY_IN_JANUARY;

/** The year people look back on right now, or null outside the weeks around New Year. */
export function seasonYear(now: DateTime) {
    if (now.month === 12 && now.day >= FIRST_DAY_IN_DECEMBER) {
        return now.year;
    }
    return isAfterglow(now) ? now.year - 1 : null;
}

/** The year to wrap up for someone looking at `year`: one that has only just begun has nothing in it yet. */
export const yearToWrap = (year: number, now: DateTime) => (year === now.year && isAfterglow(now) ? year - 1 : year);

/** Follows the date by itself, as the window can stay open for weeks. */
export function useSeasonYear() {
    const [year, setYear] = useState(() => seasonYear(DateTime.now()));
    useEffect(() => {
        const timer = setInterval(() => setYear(seasonYear(DateTime.now())), HOUR);
        return () => clearInterval(timer);
    }, []);
    return year;
}
