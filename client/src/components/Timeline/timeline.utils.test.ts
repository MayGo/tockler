import { DateTime } from 'luxon';
import { describe, expect, it } from 'vitest';
import { ITrackItem } from '../../@types/ITrackItem';
import {
    coversWholeRange,
    filterItems,
    getAppBlocks,
    getBarCluster,
    getFollowingTimerange,
    getRecordedRange,
    isAppBlock,
    setDayFromTimerange,
} from './timeline.utils';

describe('Timeline utils', () => {
    it('filterItems in range items', () => {
        const visibleTimerange = [
            DateTime.fromISO('2021-06-19T17:00:00.000Z'),
            DateTime.fromISO('2021-06-19T19:00:00.000Z'),
        ];
        const items: ITrackItem[] = [
            {
                id: 1,
                app: 'app',
                beginDate: DateTime.fromISO('2021-06-19T17:00:00.000Z').toMillis(),
                endDate: DateTime.fromISO('2021-06-19T17:10:00.000Z').toMillis(),
            },
            {
                id: 2,
                app: 'app',
                beginDate: DateTime.fromISO('2021-06-19T18:00:00.000Z').toMillis(),
                endDate: DateTime.fromISO('2021-06-19T18:10:00.000Z').toMillis(),
            },
            {
                id: 3,
                app: 'app',
                beginDate: DateTime.fromISO('2021-06-19T18:50:00.000Z').toMillis(),
                endDate: DateTime.fromISO('2021-06-19T19:00:00.000Z').toMillis(),
            },
        ];
        const actual = filterItems(items, visibleTimerange);
        expect(actual).toEqual(items);
    });
    it('filterItems does not include out of range items', () => {
        const visibleTimerange = [
            DateTime.fromISO('2021-06-19T17:00:00.000Z'),
            DateTime.fromISO('2021-06-19T19:00:00.000Z'),
        ];
        const items = [
            {
                id: 1,
                app: 'app',
                beginDate: DateTime.fromISO('2021-06-19T18:00:00.000Z').toMillis(),
                endDate: DateTime.fromISO('2021-06-19T18:10:00.000Z').toMillis(),
            },
        ];
        const outOfRangeItems: ITrackItem[] = [
            {
                id: 1,
                app: 'app',
                beginDate: DateTime.fromISO('2021-06-19T16:50:00.000Z').toMillis(),
                endDate: DateTime.fromISO('2021-06-19T16:59:59.000Z').toMillis(),
            },

            {
                id: 2,
                app: 'app',
                beginDate: DateTime.fromISO('2021-06-19T19:00:01.000Z').toMillis(),
                endDate: DateTime.fromISO('2021-06-19T19:10:00.000Z').toMillis(),
            },
        ];
        const actual = filterItems([...items, ...outOfRangeItems], visibleTimerange);
        expect(actual).toEqual(items);
    });

    it('filterItems returns items that are partly in', () => {
        const visibleTimerange = [
            DateTime.fromISO('2021-06-19T17:00:00.000Z'),
            DateTime.fromISO('2021-06-19T19:00:00.000Z'),
        ];
        const items = [
            {
                id: 1,
                app: 'app',
                beginDate: DateTime.fromISO('2021-06-19T16:50:00.000Z').toMillis(),
                endDate: DateTime.fromISO('2021-06-19T17:10:00.000Z').toMillis(),
            },
            {
                id: 2,
                app: 'app',
                beginDate: DateTime.fromISO('2021-06-19T18:00:00.000Z').toMillis(),
                endDate: DateTime.fromISO('2021-06-19T18:10:00.000Z').toMillis(),
            },
            {
                id: 3,
                app: 'app',
                beginDate: DateTime.fromISO('2021-06-19T18:50:00.000Z').toMillis(),
                endDate: DateTime.fromISO('2021-06-19T19:10:00.000Z').toMillis(),
            },
        ];
        const actual = filterItems(items, visibleTimerange);
        expect(actual).toEqual(items);
    });
});

// https://github.com/Microsoft/TypeScript/issues/15230
{
}

describe('getBarCluster', () => {
    const MINUTE = 60_000;
    const DAY: [number, number] = [0, 24 * 60 * MINUTE];
    // 1440 pixels for a day: one pixel per minute.
    const PLOT_WIDTH = 1440;
    const item = (id: number, beginMinute: number, minutes: number): ITrackItem => ({
        id,
        app: `app ${id}`,
        beginDate: beginMinute * MINUTE,
        endDate: (beginMinute + minutes) * MINUTE,
    });

    it('offers a small bar together with its close neighbours, in time order', () => {
        const items = [item(3, 612, 2), item(1, 600, 3), item(2, 603, 9), item(4, 700, 1)];

        const cluster = getBarCluster(items, items[1], DAY, PLOT_WIDTH);

        expect(cluster?.map((entry) => entry.id)).toEqual([1, 2, 3]);
    });

    it('leaves a bar that is wide enough to be picked directly', () => {
        const items = [item(1, 600, 30), item(2, 630, 1)];

        expect(getBarCluster(items, items[0], DAY, PLOT_WIDTH)).toBeNull();
    });

    it('leaves a small bar with nothing near it', () => {
        const items = [item(1, 600, 2), item(2, 900, 2)];

        expect(getBarCluster(items, items[0], DAY, PLOT_WIDTH)).toBeNull();
    });

    it('judges size at the current zoom', () => {
        const items = [item(1, 600, 2), item(2, 602, 2)];
        const HOUR: [number, number] = [570 * MINUTE, 630 * MINUTE];

        // Two minutes of a one-hour range is 48 pixels.
        expect(getBarCluster(items, items[0], HOUR, PLOT_WIDTH)).toBeNull();
        expect(getBarCluster(items, items[0], DAY, PLOT_WIDTH)).toHaveLength(2);
    });

    it('measures only the part of a bar that is in view', () => {
        const HOUR: [number, number] = [600 * MINUTE, 660 * MINUTE];
        // Runs for an hour, but only its last few seconds are inside the range.
        const leaving = { ...item(1, 540, 60), endDate: 600 * MINUTE + 5000 };
        const items = [leaving, item(2, 600.2, 0.1)];

        expect(getBarCluster(items, leaving, HOUR, PLOT_WIDTH)?.map((entry) => entry.id)).toEqual([1, 2]);
    });

    it('returns nothing before the chart has a width', () => {
        const items = [item(1, 600, 1), item(2, 601, 1)];

        expect(getBarCluster(items, items[0], DAY, 0)).toBeNull();
    });
});

describe('setDayFromTimerange', () => {
    const day = (iso: string) => [DateTime.fromISO(iso).startOf('day'), DateTime.fromISO(iso).endOf('day')];
    const at = (iso: string) => DateTime.fromISO(iso);
    const format = (range: DateTime[]) => range.map((date) => date.toFormat('yyyy-MM-dd HH:mm'));

    it('keeps the time of day when another single day is loaded', () => {
        const visible = [at('2025-10-24T15:52:00'), at('2025-10-24T17:52:00')];
        expect(format(setDayFromTimerange(visible, day('2025-10-23')))).toEqual([
            '2025-10-23 15:52',
            '2025-10-23 17:52',
        ]);
    });

    it('shows every day when several days are loaded after one', () => {
        const visible = [at('2025-10-24T15:52:00'), at('2025-10-24T17:52:00')];
        const range = [at('2025-10-20T00:00:00').startOf('day'), at('2025-10-22T00:00:00').endOf('day')];
        expect(format(setDayFromTimerange(visible, range))).toEqual(['2025-10-20 00:00', '2025-10-22 23:59']);
    });

    it('shows the whole day when the carried times would be the wrong way round', () => {
        const visible = [at('2025-10-20T15:52:00'), at('2025-10-22T10:00:00')];
        expect(format(setDayFromTimerange(visible, day('2025-10-23')))).toEqual([
            '2025-10-23 00:00',
            '2025-10-23 23:59',
        ]);
    });
});

describe('getRecordedRange', () => {
    const day = DateTime.fromISO('2025-10-24T12:00:00');
    const bounds = [day.startOf('day'), day.endOf('day')];
    const at = (time: string) => DateTime.fromISO(`2025-10-24T${time}`).toMillis();
    const clock = (range: DateTime[] | null) => range?.map((date) => date.toFormat('HH:mm:ss'));

    it('runs from the first hour with an item to the end of the last one', () => {
        const items = [
            { beginDate: at('08:25:00'), endDate: at('12:10:00') },
            { beginDate: at('13:00:00'), endDate: at('17:16:00') },
        ];
        expect(clock(getRecordedRange(items, bounds, day.plus({ days: 3 })))).toEqual(['08:00:00', '18:00:00']);
    });

    it('reaches the current time when the day is today', () => {
        const items = [{ beginDate: at('08:25:00'), endDate: at('17:16:00') }];
        const now = DateTime.fromISO('2025-10-24T19:05:00');
        expect(clock(getRecordedRange(items, bounds, now))).toEqual(['08:00:00', '20:00:00']);
    });

    it('does not add an hour after an item that ends on the hour', () => {
        const items = [{ beginDate: at('09:00:00'), endDate: at('11:00:00') }];
        expect(clock(getRecordedRange(items, bounds, day.plus({ days: 3 })))).toEqual(['09:00:00', '11:00:00']);
    });

    it('stays inside the day for an item that began the evening before', () => {
        const items = [{ beginDate: at('00:00:00') - 3_600_000, endDate: at('01:30:00') }];
        expect(clock(getRecordedRange(items, bounds, day.plus({ days: 3 })))).toEqual(['00:00:00', '02:00:00']);
    });

    it('is null for a day with nothing in it', () => {
        expect(getRecordedRange([], bounds, day)).toBeNull();
    });
});

describe('getFollowingTimerange', () => {
    const day = DateTime.fromISO('2025-10-24T12:00:00');
    const bounds = [day.startOf('day'), day.endOf('day')];
    const at = (time: string) => DateTime.fromISO(`2025-10-24T${time}`);
    const items = [{ beginDate: at('08:25:00').toMillis(), endDate: at('17:16:00').toMillis() }];
    const clock = (range: DateTime[]) => range.map((date) => date.toFormat('HH:mm:ss'));

    it('leaves a range alone that shows the day from its first item up to now', () => {
        const allDay = [at('08:00:00'), at('18:00:00')];
        expect(getFollowingTimerange(bounds, allDay, at('17:40:00'), items)).toBe(allDay);
    });

    it('lets that range grow when the hour turns', () => {
        const allDay = [at('08:00:00'), at('18:00:00')];
        expect(clock(getFollowingTimerange(bounds, allDay, at('18:00:05'), items))).toEqual(['08:00:00', '19:00:00']);
    });

    it('moves a shorter range along with the current time', () => {
        const twoHours = [at('15:10:00'), at('17:10:00')];
        expect(clock(getFollowingTimerange(bounds, twoHours, at('17:40:00'), items))).toEqual(['15:40:00', '17:40:00']);
    });

    it('starts the moved range on a whole minute, where the axis has a label, and does not stretch it', () => {
        const twoHours = [at('15:10:00'), at('17:10:00')];
        const first = getFollowingTimerange(bounds, twoHours, at('17:40:03'), items);
        expect(clock(first)).toEqual(['15:40:00', '17:40:03']);
        // The three seconds the first step added are not carried into the next.
        const second = getFollowingTimerange(bounds, first, at('17:41:58'), items);
        expect(clock(second)).toEqual(['15:41:00', '17:41:58']);
    });
});

describe('getAppBlocks', () => {
    const at = (time: string) => DateTime.fromISO(`2025-10-24T${time}`).toMillis();
    const range: [number, number] = [at('08:00:00'), at('18:00:00')];
    // Two minutes of an editor, one of a browser, over and over for three hours, then a browser hour.
    const items: ITrackItem[] = [];
    for (let minute = 0; minute < 180; minute += 3) {
        const start = at('09:00:00') + minute * 60_000;
        items.push({
            id: items.length + 1,
            app: 'Editor',
            color: '#3c8dd9',
            beginDate: start,
            endDate: start + 120_000,
        });
        items.push({
            id: items.length + 1,
            app: 'Browser',
            color: '#e0a93f',
            beginDate: start + 120_000,
            endDate: start + 180_000,
        });
    }
    items.push({ id: 999, app: 'Browser', color: '#e0a93f', beginDate: at('13:00:00'), endDate: at('14:00:00') });

    it('leaves a lane alone whose bars are wide enough to pick', () => {
        expect(getAppBlocks(items, [at('09:00:00'), at('09:30:00')], 1200)).toBeNull();
    });

    it('joins slivers into blocks of the app with the most time', () => {
        const drawn = getAppBlocks(items, range, 600) ?? [];
        const blocks = drawn.filter(isAppBlock);
        // Three hours of mostly the editor, in blocks of at most eight steps of 15 minutes.
        expect(blocks.map((block) => block.app)).toEqual(['Editor', 'Editor']);
        const [first, second] = blocks;
        expect(DateTime.fromMillis(first?.beginDate ?? 0).toFormat('HH:mm')).toBe('09:00');
        expect(DateTime.fromMillis(first?.endDate ?? 0).toFormat('HH:mm')).toBe('11:00');
        expect(DateTime.fromMillis(second?.endDate ?? 0).toFormat('HH:mm')).toBe('12:00');
        expect(first?.blockItems).toHaveLength(80);
        expect(first?.blockShares.map((share) => share.app)).toEqual(['Editor', 'Browser']);
        expect(first?.blockShares[0]?.ms).toBe(80 * 60_000);
    });

    it('draws a block of one item as that item', () => {
        const drawn = getAppBlocks(items, range, 600) ?? [];
        const last = drawn[drawn.length - 1];
        expect(isAppBlock(last)).toBe(false);
        expect(last?.id).toBe(999);
    });

    it('does not paint over a gap', () => {
        const blocks = getAppBlocks(items, range, 600) ?? [];
        // Nothing between noon and one o'clock.
        expect(blocks.some((block) => block.beginDate < at('13:00:00') && block.endDate > at('12:00:00'))).toBe(false);
    });

    it('gives blocks ids no recorded item has', () => {
        const blocks = (getAppBlocks(items, range, 600) ?? []).filter(isAppBlock);
        expect(blocks.length).toBeGreaterThan(0);
        expect(blocks.every((block) => block.id < 0)).toBe(true);
    });
});

describe('coversWholeRange', () => {
    const day = [DateTime.fromISO('2025-10-24T00:00:00'), DateTime.fromISO('2025-10-24T23:59:59.999')];

    it('is true for the whole day, and for a range typed to its last minute', () => {
        expect(coversWholeRange(day, day)).toBe(true);
        expect(coversWholeRange(day, [day[0], DateTime.fromISO('2025-10-24T23:59:00')])).toBe(true);
    });

    it('is false once either end moves in', () => {
        expect(coversWholeRange(day, [DateTime.fromISO('2025-10-24T08:00:00'), day[1]])).toBe(false);
        expect(coversWholeRange(day, [day[0], DateTime.fromISO('2025-10-24T18:00:00')])).toBe(false);
    });
});
