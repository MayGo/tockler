import { DateTime } from 'luxon';
import { convertDate } from '../../constants';

/** Below this visible range the axis ticks fall between whole minutes, so labels need seconds. */
export const SECONDS_BELOW_MS = 10 * 60 * 1000;

const DAY_MS = 24 * 60 * 60 * 1000;

/** The room one axis label needs, in pixels: more when it carries the seconds. */
export const axisLabelWidth = (range: DateTime[]) =>
    range[1].diff(range[0]).milliseconds <= SECONDS_BELOW_MS ? 64 : 48;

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
