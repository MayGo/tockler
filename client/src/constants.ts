import { DateTime } from 'luxon';

export const DATE_TIME_FORMAT = 'yyyy-MM-dd HH:mm:ss';
// For people to read: day first, month spelled out.
export const DATE_TIME_DISPLAY_FORMAT = 'd MMM yyyy, HH:mm:ss';
// The same without the year, for dates in the current year.
export const DATE_TIME_DISPLAY_FORMAT_SHORT = 'd MMM, HH:mm:ss';
export const INPUT_DATE_FORMAT = 'yyyy-MM-dd HH:mm:ss ZZ';
export const TIME_FORMAT = 'HH:mm:ss';
export const DAY_MONTH_LONG_FORMAT = 'd MMM';
export const TIME_FORMAT_SHORT = 'HH:mm';
export const DURATION_FORMAT = 'w[w] d[d] h[h] m[m] s[s]';
export const DURATION_SETTINGS = { largest: 2 };
export const BREAKPOINT_TIME = '04:00';

export const convertDate = (d: Date | number | DateTime): DateTime => {
    if (d instanceof DateTime) {
        return d;
    }
    if (typeof d === 'number') {
        return DateTime.fromMillis(d);
    }
    return DateTime.fromJSDate(d);
};

// The colour of time online, the same wherever it is drawn: timeline status, summary and tray.
export const COLORS = { green: '#7ed321' };
