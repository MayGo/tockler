import { describe, expect, it } from 'vitest';
import { clockDuration, diffAndFormatShort, formatDurationCompact, formatDurationTotal } from './utils';

const at = (time: string, ms = 0) => new Date(`2025-10-24T${time}`).getTime() + ms;

describe('clockDuration', () => {
    it('is the difference between the two times as they are shown, to the second', () => {
        // 17:13:38.900 to 17:16:00.200 lasted 141.3 seconds, but the times on screen are 142 seconds apart.
        expect(clockDuration(at('17:13:38', 900), at('17:16:00', 200))).toBe(142_000);
        expect(diffAndFormatShort(at('17:13:38', 900), at('17:16:00', 200))).toBe('2m 22s');
    });

    it('leaves whole seconds as they are', () => {
        expect(clockDuration(at('16:32:28'), at('16:47:10'))).toBe(882_000);
    });

    it('is never negative', () => {
        expect(clockDuration(at('17:00:01'), at('17:00:00'))).toBe(0);
    });
});

describe('formatDurationCompact', () => {
    it('keeps the minutes of a whole number of hours, so a column lines up', () => {
        expect(formatDurationCompact(10 * 3_600_000)).toBe('10h 0m');
        expect(formatDurationCompact(10 * 3_600_000 + 6 * 60_000 + 59_000)).toBe('10h 6m');
    });

    it('shows seconds under an hour', () => {
        expect(formatDurationCompact(45 * 60_000 + 40_000)).toBe('45m 40s');
    });
});

describe('formatDurationTotal', () => {
    const rows = [52 * 60_000 + 28_000, 37 * 60_000 + 18_000];

    it('shows its seconds when a row shows them, so the rows add up to it', () => {
        expect(formatDurationTotal(rows[0] + rows[1], rows)).toBe('1h 29m 46s');
    });

    it('drops them when every row is an hour or more', () => {
        expect(formatDurationTotal(5 * 3_600_000 + 59_000, [2 * 3_600_000, 3 * 3_600_000 + 59_000])).toBe('5h 0m');
    });
});
