import { DateTime } from 'luxon';
import { convertDate } from '../../constants';

/** Below this visible range the axis ticks fall between whole minutes, so labels need seconds. */
export const SECONDS_BELOW_MS = 10 * 60 * 1000;

const DAY_MS = 24 * 60 * 60 * 1000;

/** The room one axis label needs, in pixels: more when it carries the seconds. */
export const axisLabelWidth = (range: DateTime[]) =>
    range[1].diff(range[0]).milliseconds <= SECONDS_BELOW_MS ? 64 : 48;

const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
const HOUR_MS = 60 * MINUTE_MS;

// The distances between axis labels, shortest first. Every one divides the next whole hour or day, so labels
// fall on times people say: 17:00 and 17:05, never 16:59 and 17:01.
const TICK_STEPS_MS = [
    5 * SECOND_MS,
    10 * SECOND_MS,
    15 * SECOND_MS,
    30 * SECOND_MS,
    MINUTE_MS,
    5 * MINUTE_MS,
    10 * MINUTE_MS,
    15 * MINUTE_MS,
    30 * MINUTE_MS,
    HOUR_MS,
    2 * HOUR_MS,
    3 * HOUR_MS,
    6 * HOUR_MS,
    12 * HOUR_MS,
    DAY_MS,
];

// A tick a moment past the end still belongs to the range: a day ends at 23:59:59.999 and its last label is 24:00.
const END_SLACK_MS = SECOND_MS;

/**
 * Where the time axis of `range` gets its labels: at multiples of the shortest step that leaves each label
 * `labelWidth` pixels plus some air in a plot `plotWidth` pixels wide. Steps are counted from local midnight.
 */
export const timeAxisTicks = (range: DateTime[], plotWidth: number, labelWidth = axisLabelWidth(range)): number[] => {
    const [start, end] = range.map((time) => time.toMillis());
    const spacing = labelWidth - 2;
    const mostSteps = Math.max(Math.floor(plotWidth / spacing), 2);
    const step =
        TICK_STEPS_MS.find((candidate) => (end - start) / candidate <= mostSteps) ??
        TICK_STEPS_MS[TICK_STEPS_MS.length - 1] ??
        DAY_MS;
    const midnight = range[0].startOf('day').toMillis();
    const ticks: number[] = [];
    for (let tick = midnight + Math.ceil((start - midnight) / step) * step; tick <= end + END_SLACK_MS; tick += step) {
        ticks.push(tick);
    }
    return ticks;
};

/**
 * Gets a dynamic time format function based on the visible time range
 *
 * @param timestamp - The timestamp to format
 * @param visibleTimerange - The current visible time range (optional)
 * @returns Formatted time string appropriate for the current zoom level
 */
export const getDynamicTimeFormat = (timestamp: number, visibleTimerange?: DateTime[]) => {
    // Get the current system locale for date/time formatting
    const locale = DateTime.local().resolvedLocaleOptions().locale;
    const dateTime = convertDate(timestamp);

    // If no visible timerange is set yet, use the default format
    if (!visibleTimerange || visibleTimerange.length !== 2) {
        return dateTime.setLocale(locale).toLocaleString(DateTime.TIME_WITH_SECONDS);
    }

    // Calculate the duration of the visible range in milliseconds
    const [start, end] = visibleTimerange;
    const rangeDuration = end.diff(start).milliseconds;

    // Adjust format based on zoom level
    if (rangeDuration > DAY_MS) {
        // Several days: the tick at midnight names the day, the ticks between give the time of day.
        const isMidnight = dateTime.hour === 0 && dateTime.minute === 0;
        return dateTime.setLocale(locale).toFormat(isMidnight ? 'ccc d' : 'HH:mm');
    } else if (rangeDuration > SECONDS_BELOW_MS) {
        // Ticks are at least a minute apart - show hours and minutes
        return dateTime.setLocale(locale).toLocaleString(DateTime.TIME_SIMPLE);
    } else {
        // Zoomed in - show hours, minutes and seconds
        return dateTime.setLocale(locale).toLocaleString(DateTime.TIME_WITH_SECONDS);
    }
};

/**
 * The visible range in words: times alone within one day, each end with its date across days.
 * With several days loaded, a range inside one of them still names that day.
 */
export const visibleRangeLabel = ([start, end]: DateTime[], severalDaysLoaded = false) => {
    if (!start.hasSame(end, 'day')) {
        return `${start.toFormat('d MMM HH:mm')} – ${end.toFormat('d MMM HH:mm')}`;
    }
    const times = `${start.toFormat('HH:mm')}–${end.toFormat('HH:mm')}`;
    return severalDaysLoaded ? `${start.toFormat('d MMM')} ${times}` : times;
};
