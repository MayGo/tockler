import { describe, expect, it } from 'vitest';
import { DateTime } from 'luxon';
import {
    dateToDayLabel,
    formatHourOfDay,
    formatToHours,
    onlineAxisTicks,
    usualHours,
    weekendsOf,
} from './LineChart.util';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

describe('formatToHours', () => {
    it('labels in hours when the busiest day is an hour or more', () => {
        const format = formatToHours(8 * HOUR);
        expect([0, 0.25, 0.5, 1].map(format)).toEqual(['0h', '2h', '4h', '8h']);
        expect(formatToHours(5 * HOUR)(0.25)).toBe('1.3h');
    });

    it('labels in minutes when every day is under an hour', () => {
        expect([0, 0.5, 1].map(formatToHours(10 * MINUTE))).toEqual(['0 m', '5 m', '10 m']);
    });

    it('returns no label when there is no data', () => {
        expect(formatToHours(-Infinity)(0.5)).toBe('');
        expect(formatToHours(0)(0.5)).toBe('');
    });
});

describe('onlineAxisTicks', () => {
    const labels = (max: number) => onlineAxisTicks(max).map(formatToHours(max));

    it('puts ticks on round hours', () => {
        expect(labels(9.8 * HOUR)).toEqual(['0h', '2h', '4h', '6h', '8h']);
        expect(labels(3 * HOUR)).toEqual(['0h', '1h', '2h', '3h']);
    });

    it('puts ticks on round minutes for short days', () => {
        expect(labels(11 * MINUTE)).toEqual(['0 m', '5 m', '10 m']);
        expect(labels(40 * MINUTE)).toEqual(['0 m', '10 m', '20 m', '30 m', '40 m']);
    });

    it('has no ticks without data', () => {
        expect(onlineAxisTicks(-Infinity)).toEqual([]);
    });
});

describe('dateToDayLabel', () => {
    it('writes the day as in the calendar, without a leading zero', () => {
        const day = new Date(2025, 9, 3);
        expect(dateToDayLabel(true)(day)).toBe('3');
        expect(dateToDayLabel(false)(day)).toBe('3 Fri');
    });
});

const day = (first: number, last: number) => ({ first, last });

describe('usualHours', () => {
    it('takes the median first and the median last time', () => {
        expect(usualHours([day(8, 17), day(9, 18), day(8.5, 16)])).toEqual({ start: 8.5, end: 17 });
    });

    it('takes the middle of the two middle days when their number is even', () => {
        expect(usualHours([day(8, 16), day(9, 17), day(10, 18), day(7, 19)])).toEqual({ start: 8.5, end: 17.5 });
    });

    it('is not moved by one day far from the others', () => {
        expect(usualHours([day(8, 17), day(8, 17), day(8, 17), day(8, 17), day(20, 24)])).toEqual({
            start: 8,
            end: 17,
        });
    });

    it('has nothing to say for fewer than three days', () => {
        expect(usualHours([])).toBeNull();
        expect(usualHours([day(8, 17), day(9, 18)])).toBeNull();
    });

    it('has nothing to say when the two times make no stretch', () => {
        expect(usualHours([day(9, 9), day(9, 9), day(9, 9)])).toBeNull();
    });
});

describe('formatHourOfDay', () => {
    it('writes an hour of the day as a time', () => {
        expect(formatHourOfDay(8.5)).toBe('08:30');
        expect(formatHourOfDay(17)).toBe('17:00');
        expect(formatHourOfDay(0)).toBe('00:00');
    });

    it('rounds to the minute, and carries a full hour over', () => {
        expect(formatHourOfDay(8 + 43.4 / 60)).toBe('08:43');
        expect(formatHourOfDay(8.9999)).toBe('09:00');
        expect(formatHourOfDay(24)).toBe('24:00');
        // Past midnight, the next morning.
        expect(formatHourOfDay(25.5)).toBe('01:30');
    });
});

describe('weekendsOf', () => {
    const day = (text: string) => DateTime.fromISO(text).toMillis();

    it('pairs each Saturday with its Sunday', () => {
        // October 2025 starts on a Wednesday.
        expect(weekendsOf(DateTime.fromISO('2025-10-15'))).toEqual([
            [day('2025-10-04'), day('2025-10-05')],
            [day('2025-10-11'), day('2025-10-12')],
            [day('2025-10-18'), day('2025-10-19')],
            [day('2025-10-25'), day('2025-10-26')],
        ]);
    });

    it('keeps a weekend the month cuts as the one day inside it', () => {
        // November 2026 starts on a Sunday and ends on a Monday.
        const weekends = weekendsOf(DateTime.fromISO('2026-11-10'));
        expect(weekends[0]).toEqual([day('2026-11-01'), day('2026-11-01')]);
        expect(weekends[weekends.length - 1]).toEqual([day('2026-11-28'), day('2026-11-29')]);
    });
});
