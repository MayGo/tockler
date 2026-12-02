import { DateTime } from 'luxon';
import { describe, expect, it } from 'vitest';
import { CALENDAR_MODE } from '../../SummaryContext.util';
import { formatComparison, getComparisonRange } from './PeriodComparison.util';

const at = (iso: string) => DateTime.fromISO(iso);
const HOUR = 60 * 60 * 1000;
const MINUTE = 60 * 1000;
// The minus sign, not the hyphen on the keyboard.
const MINUS = '−';

const rangeFor = (selected: string, mode: CALENDAR_MODE, now: string) => {
    const range = getComparisonRange({ selectedDate: at(selected), mode, now: at(now) });
    return range && { from: range.from.toISODate(), to: range.to.toISODate(), label: range.label };
};

describe('getComparisonRange', () => {
    it('compares a finished month with the whole month before', () => {
        expect(rangeFor('2025-10-09', CALENDAR_MODE.MONTH, '2025-12-02T10:00')).toEqual({
            from: '2025-09-01',
            to: '2025-09-30',
            label: 'September',
        });
    });

    it('goes back over the turn of the year', () => {
        expect(rangeFor('2025-01-15', CALENDAR_MODE.MONTH, '2025-06-01T10:00')).toEqual({
            from: '2024-12-01',
            to: '2024-12-31',
            label: 'December',
        });
    });

    it('compares the month with today in it with the same days of the month before', () => {
        expect(rangeFor('2025-10-03', CALENDAR_MODE.MONTH, '2025-10-24T15:30')).toEqual({
            from: '2025-09-01',
            to: '2025-09-24',
            label: '1–24 Sep',
        });
    });

    it('ends the range with the end of that day', () => {
        const range = getComparisonRange({
            selectedDate: at('2025-10-03'),
            mode: CALENDAR_MODE.MONTH,
            now: at('2025-10-24T15:30'),
        });
        expect(range?.from.toISO()).toBe(at('2025-09-01T00:00').toISO());
        expect(range?.to.toISO()).toBe(at('2025-09-24').endOf('day').toISO());
        expect(range?.isToDate).toBe(true);
    });

    it('names a single day without a range', () => {
        expect(rangeFor('2025-10-01', CALENDAR_MODE.MONTH, '2025-10-01T09:00')?.label).toBe('1 Sep');
    });

    it('compares with the whole month before when that month is shorter than today’s date', () => {
        expect(rangeFor('2025-03-31', CALENDAR_MODE.MONTH, '2025-03-31T12:00')).toEqual({
            from: '2025-02-01',
            to: '2025-02-28',
            label: 'February',
        });
    });

    it('still counts the month as unfinished on its last day', () => {
        const range = getComparisonRange({
            selectedDate: at('2025-03-31'),
            mode: CALENDAR_MODE.MONTH,
            now: at('2025-03-31T12:00'),
        });
        expect(range?.isToDate).toBe(true);
    });

    it('compares a finished year with the whole year before', () => {
        expect(rangeFor('2024-05-05', CALENDAR_MODE.YEAR, '2025-10-24T15:30')).toEqual({
            from: '2023-01-01',
            to: '2023-12-31',
            label: '2023',
        });
    });

    it('compares the year with today in it with the same part of the year before', () => {
        expect(rangeFor('2025-02-02', CALENDAR_MODE.YEAR, '2025-10-24T15:30')).toEqual({
            from: '2024-01-01',
            to: '2024-10-24',
            label: '2024 to 24 Oct',
        });
    });

    it('takes 28 February for 29 February in a year without one', () => {
        expect(rangeFor('2028-02-29', CALENDAR_MODE.YEAR, '2028-02-29T08:00')).toEqual({
            from: '2027-01-01',
            to: '2027-02-28',
            label: '2027 to 28 Feb',
        });
    });

    it('compares with the whole year before on 31 December', () => {
        expect(rangeFor('2025-12-31', CALENDAR_MODE.YEAR, '2025-12-31T23:00')?.label).toBe('2024');
    });

    it('has nothing to compare for a period that has not begun', () => {
        expect(rangeFor('2025-11-10', CALENDAR_MODE.MONTH, '2025-10-24T15:30')).toBeNull();
        expect(rangeFor('2026-01-01', CALENDAR_MODE.YEAR, '2025-10-24T15:30')).toBeNull();
    });

    it('marks a finished period as such', () => {
        const range = getComparisonRange({
            selectedDate: at('2025-09-10'),
            mode: CALENDAR_MODE.MONTH,
            now: at('2025-10-24T15:30'),
        });
        expect(range?.isToDate).toBe(false);
    });
});

// The line as it is read: its two parts with the space they may break at.
const text = (current: number, previous: number, label = 'September') => {
    const parts = formatComparison({ current, previous, label });
    return parts && `${parts.change} ${parts.reference}`;
};

const direction = (current: number, previous: number) =>
    formatComparison({ current, previous, label: 'September' })?.direction;

describe('formatComparison', () => {
    it('writes more time with a plus', () => {
        expect(text(121 * HOUR + 24 * MINUTE, 117 * HOUR + 14 * MINUTE)).toBe('+4h 10m vs September');
    });

    it('writes less time with a true minus sign', () => {
        expect(text(10 * HOUR, 11 * HOUR + 5 * MINUTE, '2024')).toBe(`${MINUS}1h 5m vs 2024`);
    });

    it('drops the seconds, also under an hour', () => {
        expect(text(50 * MINUTE + 40 * 1000, 5 * MINUTE)).toBe('+45m vs September');
    });

    it('says the two are the same when they differ by less than a minute', () => {
        expect(text(HOUR + 59 * 1000, HOUR)).toBe('Same as September');
        expect(text(HOUR, HOUR + 59 * 1000, '1–24 Sep')).toBe('Same as 1–24 Sep');
    });

    it('writes a difference of exactly a minute', () => {
        expect(text(HOUR + MINUTE, HOUR)).toBe('+1m vs September');
    });

    it('compares averages, which are not whole milliseconds', () => {
        expect(text((16 * HOUR) / 3, (15 * HOUR) / 3)).toBe('+20m vs September');
    });

    it('writes nothing when the period before has nothing recorded', () => {
        expect(formatComparison({ current: 5 * HOUR, previous: 0, label: 'September' })).toBeNull();
    });

    it('keeps the line when only the period on show is empty', () => {
        expect(text(0, 2 * HOUR + 30 * MINUTE)).toBe(`${MINUS}2h 30m vs September`);
    });

    it('gives the difference and what it is compared with as two parts', () => {
        expect(formatComparison({ current: 2 * HOUR + 15 * MINUTE, previous: HOUR, label: '2024 to 24 Oct' })).toEqual({
            direction: 'up',
            change: '+1h 15m',
            reference: 'vs 2024 to 24 Oct',
        });
    });

    it('says which way the figure moved, for the arrow before the line', () => {
        expect(direction(3 * HOUR, 2 * HOUR)).toBe('up');
        expect(direction(2 * HOUR, 3 * HOUR)).toBe('down');
        // Less than a minute apart is the same figure on screen.
        expect(direction(2 * HOUR + 20 * 1000, 2 * HOUR)).toBe('same');
    });
});
