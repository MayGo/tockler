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
// Task time as a total (the Summary charts and calendar) is a neutral slate. It is the sum of every task, so it
// has the colour of none of them, and it is not the violet of buttons and selection either. It differs from the
// Online green in lightness as well as hue, and shows on both themes.
export const COLORS = { green: '#4C9A2A', tasks: '#7C8198', tasksEdge: '#5D6278' };

// The colour the app stores for online time by default. It is too pale on white, so it is drawn as the green
// above. A colour the user picked for online time is anything else, and is drawn as picked.
const STORED_ONLINE_DEFAULT = '#7ed321';

/** The colour to draw a stored item colour in. */
export const displayColor = (stored: string | undefined) =>
    stored?.toLowerCase() === STORED_ONLINE_DEFAULT ? COLORS.green : (stored ?? '');
