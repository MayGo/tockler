import { DateTime } from 'luxon';
import { CALENDAR_MODE } from '../../SummaryContext.util';
import { formatDurationCompact } from '../../utils';

const MINUTE_MS = 60 * 1000;

export interface ComparisonRange {
    from: DateTime;
    to: DateTime;
    /** What the figures call the range: "September", "1–24 Sep", "2024" or "2024 to 24 Oct". */
    label: string;
    /** True while the period on show has today in it, and so is set against the same part of the one before. */
    isToDate: boolean;
}

interface ComparisonRangeInput {
    selectedDate: DateTime;
    mode: CALENDAR_MODE;
    now: DateTime;
}

// Three letters for every month: the app's British locale writes September with four.
const dayAndMonth = (date: DateTime) => date.setLocale('en-US').toFormat('d MMM');

/**
 * The stretch of the previous month or year that the one on show is compared with. A period with today in it
 * is not over yet, so it is compared with the same part of the one before: 1 to 24 October with 1 to 24
 * September. A period that has not begun has nothing to compare.
 */
export const getComparisonRange = ({ selectedDate, mode, now }: ComparisonRangeInput): ComparisonRange | null => {
    const isMonth = mode === CALENDAR_MODE.MONTH;
    const unit = isMonth ? 'month' : 'year';
    if (selectedDate.startOf(unit) > now) {
        return null;
    }

    const from = selectedDate.minus({ [unit]: 1 }).startOf(unit);
    const wholeEnd = from.endOf(unit);
    const isToDate = now <= selectedDate.endOf(unit);

    // The same day in the period before. Where that month is shorter, its last day: 31 March is set against
    // the whole of February.
    const sameDay = isMonth
        ? from.set({ day: Math.min(now.day, from.daysInMonth ?? now.day) })
        : now.set({ year: from.year });
    const to = isToDate ? sameDay.endOf('day') : wholeEnd;

    if (to.hasSame(wholeEnd, 'day')) {
        return { from, to, label: from.toFormat(isMonth ? 'MMMM' : 'yyyy'), isToDate };
    }
    if (isMonth) {
        return { from, to, label: to.day === 1 ? dayAndMonth(to) : `1–${dayAndMonth(to)}`, isToDate };
    }
    return { from, to, label: `${from.toFormat('yyyy')} to ${dayAndMonth(to)}`, isToDate };
};

export interface ComparisonText {
    /** Which way the figure moved. A plus and a minus are easy to mistake at a glance, so an arrow says it too. */
    direction: 'up' | 'down' | 'same';
    /** How far the figure is from the one before: "+4h 10m", "−1h 5m" or "Same as". */
    change: string;
    /** What it is compared with: "vs September", or the bare name after "Same as". */
    reference: string;
}

interface ComparisonInput {
    /** Milliseconds in the period on show and in the one it is compared with. */
    current: number;
    previous: number;
    label: string;
}

/**
 * The line under a figure, in its two parts: the change, and what it is measured against. Nothing when the
 * period before has nothing recorded: a difference from nothing says nothing.
 */
export const formatComparison = ({ current, previous, label }: ComparisonInput): ComparisonText | null => {
    if (!(previous > 0)) {
        return null;
    }
    const difference = current - previous;
    // Whole minutes: the figures drop their seconds too once there is an hour.
    const minutes = Math.floor(Math.abs(difference) / MINUTE_MS);
    if (minutes === 0) {
        return { direction: 'same', change: 'Same as', reference: label };
    }
    const isUp = difference > 0;
    // The minus sign (U+2212), as wide as the plus, not the hyphen.
    const sign = isUp ? '+' : '−';
    return {
        direction: isUp ? 'up' : 'down',
        change: `${sign}${formatDurationCompact(minutes * MINUTE_MS)}`,
        reference: `vs ${label}`,
    };
};
