import { DateTime } from 'luxon';

// For people to read: day first, month spelled out.
export const DATE_TIME_DISPLAY_FORMAT = 'd MMM yyyy, HH:mm:ss';
// The same without the year, for dates in the current year.
export const DATE_TIME_DISPLAY_FORMAT_SHORT = 'd MMM, HH:mm:ss';
export const TIME_FORMAT = 'HH:mm:ss';
export const DAY_MONTH_LONG_FORMAT = 'd MMM';
export const TIME_FORMAT_SHORT = 'HH:mm';
/** The hour a workday ends at unless set otherwise: time online after midnight, up to it, belongs to the day before. */
export const DAY_START_HOUR = 4;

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
// Online time: a green that passes 3:1 against the light theme's surfaces.
// Task time as a total (the Summary charts and calendar) is a slate set in the theme, lighter on the dark theme:
// the sum of every task has the colour of none of them, and no hue an app or the interface uses.
export const COLORS = { green: '#4C9A2A', tasks: 'var(--chakra-colors-series-tasks)' };

// The colour the app stores for online time by default. It is too pale on white, so it is drawn as the green
// above. A colour the user picked for online time is anything else, and is drawn as picked.
const STORED_ONLINE_DEFAULT = '#7ed321';

/** The colour to draw a stored item colour in. */
export const displayColor = (stored: string | undefined) =>
    stored?.toLowerCase() === STORED_ONLINE_DEFAULT ? COLORS.green : (stored ?? '');
