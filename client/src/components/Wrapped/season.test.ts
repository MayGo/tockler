import { DateTime } from 'luxon';
import { describe, expect, it } from 'vitest';
import { seasonYear, yearToWrap } from './season';

const on = (date: string) => DateTime.fromISO(date);

describe('seasonYear', () => {
    it('begins a week before New Year’s Eve and ends two weeks into January', () => {
        expect(seasonYear(on('2026-12-23T23:59'))).toBeNull();
        expect(seasonYear(on('2026-12-24T00:00'))).toBe(2026);
        expect(seasonYear(on('2026-12-31T23:59'))).toBe(2026);
        expect(seasonYear(on('2027-01-01T00:00'))).toBe(2026);
        expect(seasonYear(on('2027-01-14T23:59'))).toBe(2026);
        expect(seasonYear(on('2027-01-15T00:00'))).toBeNull();
        expect(seasonYear(on('2027-06-28T12:00'))).toBeNull();
    });
});

describe('yearToWrap', () => {
    it('is the year looked at, but not one that has only just begun', () => {
        expect(yearToWrap(2027, on('2027-01-03'))).toBe(2026);
        expect(yearToWrap(2025, on('2027-01-03'))).toBe(2025);
        expect(yearToWrap(2027, on('2027-02-03'))).toBe(2027);
    });
});
