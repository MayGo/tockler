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
// Online time: a green that passes 3:1 against the light theme's surfaces.
// Task time as a total (the Summary charts and calendar) is a blue of its own: the sum of every task has the
// colour of none of them, and it is not the violet of buttons, selection and today's marker either.
export const COLORS = { green: '#4C9A2A', tasks: '#3B82C4' };

/**
 * How the Tasks series is drawn beside Online on the Summary page: a light fill with an outline. The two series
 * then differ in form as well as hue, which a fixed colour cannot promise next to colours the user picks.
 */
export const TASKS_SERIES_SWATCH = {
    background: `color-mix(in srgb, ${COLORS.tasks} 30%, transparent)`,
    boxShadow: `inset 0 0 0 1.5px ${COLORS.tasks}`,
} as const;

// The colour the app stores for online time by default. It is too pale on white, so it is drawn as the green
// above. A colour the user picked for online time is anything else, and is drawn as picked.
const STORED_ONLINE_DEFAULT = '#7ed321';

/** The colour to draw a stored item colour in. */
export const displayColor = (stored: string | undefined) =>
    stored?.toLowerCase() === STORED_ONLINE_DEFAULT ? COLORS.green : (stored ?? '');
