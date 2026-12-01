import { DateTime } from 'luxon';
import { describe, expect, it } from 'vitest';
import { axisLabelWidth, getDynamicTimeFormat, timeAxisTicks, visibleRangeLabel } from './timeline.format.utils';

const at = (iso: string) => DateTime.fromISO(iso);

describe('getDynamicTimeFormat', () => {
    const range = [at('2025-10-20T00:00:00'), at('2025-10-22T23:59:59')];

    it('names the day at midnight when several days are shown', () => {
        expect(getDynamicTimeFormat(at('2025-10-21T00:00:00').toMillis(), range)).toBe('Tue 21');
    });

    it('gives the time of day between midnights, so neighbouring ticks differ', () => {
        expect(getDynamicTimeFormat(at('2025-10-21T12:00:00').toMillis(), range)).toBe('12:00');
        expect(getDynamicTimeFormat(at('2025-10-21T18:00:00').toMillis(), range)).toBe('18:00');
    });
});

describe('axisLabelWidth', () => {
    it('leaves more room for labels that carry the seconds', () => {
        const day = axisLabelWidth([at('2025-10-24T00:00:00'), at('2025-10-24T23:59:59.999')]);
        const fiveMinutes = axisLabelWidth([at('2025-10-24T10:00:00'), at('2025-10-24T10:05:00')]);

        expect(fiveMinutes).toBeGreaterThan(day);
    });
});

describe('visibleRangeLabel', () => {
    it('gives the times alone within one day', () => {
        expect(visibleRangeLabel([at('2025-10-24T15:52:00'), at('2025-10-24T17:52:00')])).toBe('15:52–17:52');
    });

    it('names the day of a one-day range when several days are loaded', () => {
        expect(visibleRangeLabel([at('2025-10-22T00:00:00'), at('2025-10-22T23:59:00')], true)).toBe(
            '22 Oct 00:00–23:59',
        );
    });

    it('gives each end its date when the range crosses days', () => {
        expect(visibleRangeLabel([at('2025-10-20T15:52:00'), at('2025-10-22T17:52:00')])).toBe(
            '20 Oct 15:52 – 22 Oct 17:52',
        );
    });
});

describe('timeAxisTicks', () => {
    const clock = (ticks: number[]) => ticks.map((tick) => DateTime.fromMillis(tick).toFormat('HH:mm'));

    it('labels a two-hour range every five minutes in a wide plot and every ten in a narrow one', () => {
        const range = [at('2025-10-24T15:40:00'), at('2025-10-24T17:40:00')];
        expect(clock(timeAxisTicks(range, 1250)).slice(0, 3)).toEqual(['15:40', '15:45', '15:50']);
        expect(clock(timeAxisTicks(range, 700)).slice(0, 3)).toEqual(['15:40', '15:50', '16:00']);
    });

    it('puts labels on whole steps when the range starts between them', () => {
        const range = [at('2025-10-24T16:58:38'), at('2025-10-24T17:31:00')];
        expect(clock(timeAxisTicks(range, 900))).toEqual([
            '17:00',
            '17:05',
            '17:10',
            '17:15',
            '17:20',
            '17:25',
            '17:30',
        ]);
    });

    it('never asks for more labels than fit', () => {
        const range = [at('2025-10-24T17:00:00'), at('2025-10-24T17:30:00')];
        for (const plotWidth of [300, 600, 900, 1250]) {
            const ticks = timeAxisTicks(range, plotWidth);
            expect((ticks.length - 1) * 46).toBeLessThanOrEqual(plotWidth);
        }
    });

    it('ends a whole day on the next midnight', () => {
        const range = [at('2025-10-24T00:00:00'), at('2025-10-24T23:59:59.999')];
        const ticks = timeAxisTicks(range, 1250);
        expect(ticks).toHaveLength(25);
        expect(ticks[24]).toBe(at('2025-10-25T00:00:00').toMillis());
    });
});
