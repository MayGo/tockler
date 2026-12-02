import { DateTime } from 'luxon';
import { describe, expect, it } from 'vitest';
import { containsAllWords, cutDurationNote, rangeLabel } from './TrackItemTable.utils';

describe('rangeLabel', () => {
    it('gives the two times of a range inside one day', () => {
        const range = [DateTime.fromISO('2025-10-24T15:40:00'), DateTime.fromISO('2025-10-24T17:40:10')];
        expect(rangeLabel(range)).toBe('15:40–17:40');
    });

    it('names the days of a range over several', () => {
        const range = [DateTime.fromISO('2025-10-22T00:00:00'), DateTime.fromISO('2025-10-24T23:59:59.999')];
        expect(rangeLabel(range)).toBe('22 Oct 00:00–24 Oct 23:59');
    });

    it('is empty without a range', () => {
        expect(rangeLabel([])).toBe('');
    });
});

describe('cutDurationNote', () => {
    it('says which part is inside the range and how long the item is', () => {
        expect(cutDurationNote({ inRange: '11m 24s', full: '22m 32s', range: '15:40–17:40' })).toBe(
            '11m 24s inside 15:40–17:40, 22m 32s in total',
        );
    });

    it('falls back to plain words when the range is not known', () => {
        expect(cutDurationNote({ inRange: '11m 24s', full: '22m 32s' })).toBe(
            '11m 24s inside the listed range, 22m 32s in total',
        );
    });
});

describe('containsAllWords', () => {
    it('matches case-insensitively', () => {
        expect(containsAllWords('Build Tycoon - Roblox Studio', 'roblox')).toBe(true);
    });

    it('requires every word, in any order', () => {
        expect(containsAllWords('Build Tycoon - Roblox Studio', 'studio build')).toBe(true);
        expect(containsAllWords('Build Tycoon - Roblox Studio', 'studio youtube')).toBe(false);
    });

    it('ignores extra whitespace and treats empty queries as a match', () => {
        expect(containsAllWords('worldUi.ts', '   ')).toBe(true);
        expect(containsAllWords('worldUi.ts', '  worldui  ')).toBe(true);
    });

    it('handles missing values', () => {
        expect(containsAllWords(undefined, 'x')).toBe(false);
        expect(containsAllWords(null, '')).toBe(true);
    });
});
