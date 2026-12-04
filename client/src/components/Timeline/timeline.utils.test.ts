import { DateTime } from 'luxon';
import { describe, expect, it } from 'vitest';
import { ITrackItem } from '../../@types/ITrackItem';
import {
    blockItemAt,
    coversWholeRange,
    filterItems,
    getAppBlocks,
    getAppRuns,
    getBarCluster,
    getBlockLayers,
    getFollowingTimerange,
    getRecordedRange,
    isAppBlock,
    isMixedBlock,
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
        // Three hours of mostly the editor are 180 pixels: three blocks of an hour, none wider than 64 pixels.
        expect(blocks.map((block) => block.app)).toEqual(['Editor', 'Editor', 'Editor']);
        const [first, second, third] = blocks;
        expect(DateTime.fromMillis(first?.beginDate ?? 0).toFormat('HH:mm')).toBe('09:00');
        expect(DateTime.fromMillis(first?.endDate ?? 0).toFormat('HH:mm')).toBe('10:00');
        expect(DateTime.fromMillis(second?.endDate ?? 0).toFormat('HH:mm')).toBe('11:00');
        expect(DateTime.fromMillis(third?.endDate ?? 0).toFormat('HH:mm')).toBe('12:00');
        expect(first?.blockItems).toHaveLength(40);
        expect(first?.blockShares.map((share) => share.app)).toEqual(['Editor', 'Browser']);
        expect(first?.blockShares[0]?.ms).toBe(40 * 60_000);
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

describe('getAppRuns', () => {
    const at = (time: string) => DateTime.fromISO(`2025-10-24T${time}`).toMillis();
    const item = (id: number, app: string, from: string, to: string): ITrackItem => ({
        id,
        app,
        beginDate: at(from),
        endDate: at(to),
    });
    const ids = (items: ITrackItem[]) => getAppRuns(items).map((run) => run.map((entry) => entry.id));

    it('joins items of one app that follow each other within a minute', () => {
        const items = [
            item(1, 'Editor', '09:00:00', '09:05:00'),
            item(2, 'Editor', '09:05:00', '09:06:00'),
            item(3, 'Editor', '09:06:59', '09:10:00'),
        ];
        expect(ids(items)).toEqual([[1, 2, 3]]);
    });

    it('ends a run at a gap of a minute or more', () => {
        const items = [item(1, 'Editor', '09:00:00', '09:05:00'), item(2, 'Editor', '09:06:00', '09:10:00')];
        expect(ids(items)).toEqual([[1], [2]]);
    });

    it('ends a run at an item of another app, however short', () => {
        const items = [
            item(1, 'Editor', '09:00:00', '09:05:00'),
            item(2, 'Browser', '09:05:00', '09:05:05'),
            item(3, 'Editor', '09:05:05', '09:10:00'),
        ];
        expect(ids(items)).toEqual([[1], [2], [3]]);
    });

    it('measures the gap from the latest end in the run', () => {
        // The second item ends inside the first; the third follows the first, not the second.
        const items = [
            item(1, 'Editor', '09:00:00', '09:10:00'),
            item(2, 'Editor', '09:01:00', '09:02:00'),
            item(3, 'Editor', '09:10:30', '09:12:00'),
        ];
        expect(ids(items)).toEqual([[1, 2, 3]]);
    });
});

describe('getAppBlocks over more than four hours', () => {
    const at = (time: string) => DateTime.fromISO(`2025-10-24T${time}`).toMillis();
    // Ten hours across 600 pixels: a pixel a minute, so a stretch of one app has to last 28 minutes to be drawn solid.
    const range: [number, number] = [at('08:00:00'), at('18:00:00')];
    const clock = (ms: number | undefined) => DateTime.fromMillis(ms ?? 0).toFormat('HH:mm:ss');
    let nextId = 1;
    const item = (app: string, from: string, to: string): ITrackItem => ({
        id: nextId++,
        app,
        color: app === 'Editor' ? '#3c8dd9' : '#e0a93f',
        taskName: 'AppTrackItem',
        beginDate: at(from),
        endDate: at(to),
    });
    // One window title after another in the editor for 50 minutes, a few seconds apart.
    const editorRun = (from: string, minutes: number) =>
        Array.from({ length: minutes }, (_, minute) => {
            const start = at(from) + minute * 60_000;
            return { ...item('Editor', '00:00:00', '00:00:00'), beginDate: start, endDate: start + 55_000 };
        });

    it('draws a run of one app as one block with the times of its items', () => {
        const run = editorRun('09:00:00', 50);
        const drawn = getAppBlocks([...run, item('Browser', '10:30:00', '11:30:00')], range, 600) ?? [];
        expect(drawn).toHaveLength(2);
        const single = drawn[1];
        expect(isAppBlock(drawn[0])).toBe(true);
        const block = drawn.find(isAppBlock);
        expect(block?.app).toBe('Editor');
        expect(clock(block?.beginDate)).toBe('09:00:00');
        expect(clock(block?.endDate)).toBe('09:49:55');
        expect(block?.blockItems).toEqual(run);
        expect(block?.blockShares).toEqual([{ app: 'Editor', color: '#3c8dd9', ms: 50 * 55_000 }]);
        expect(block?.id).toBeLessThan(0);
        // An item wide enough to read is drawn as itself.
        expect(isAppBlock(single)).toBe(false);
        expect(single?.app).toBe('Browser');
    });

    it('counts only the part of a run inside the range', () => {
        const drawn = getAppBlocks(
            [item('Editor', '07:30:00', '08:20:00'), item('Editor', '08:20:10', '09:00:00')],
            range,
            600,
        );
        const block = drawn?.find(isAppBlock);
        expect(clock(block?.beginDate)).toBe('07:30:00');
        expect(block?.blockShares[0]?.ms).toBe(20 * 60_000 + (40 * 60_000 - 10_000));
    });

    it('keeps a short run as one block when there is little else', () => {
        const drawn =
            getAppBlocks(
                [
                    item('Editor', '09:00:00', '09:02:00'),
                    item('Editor', '09:02:30', '09:04:00'),
                    item('Browser', '12:00:00', '12:01:00'),
                ],
                range,
                600,
            ) ?? [];
        expect(drawn.map((entry) => [entry.app, isAppBlock(entry)])).toEqual([
            ['Editor', true],
            ['Browser', false],
        ]);
    });

    it('gathers the short stretches between long ones into blocks that end where their items do', () => {
        // A minute in the browser, a minute in the editor, for half an hour on each side of a long editor run.
        const switching = (from: string) =>
            Array.from({ length: 30 }, (_, minute) => {
                const start = at(from) + minute * 60_000;
                return {
                    ...item(minute % 2 === 0 ? 'Browser' : 'Editor', '00:00:00', '00:00:00'),
                    beginDate: start,
                    endDate: start + 60_000,
                };
            });
        const before = switching('09:00:00');
        const run = editorRun('09:30:00', 60);
        const after = switching('10:30:00');
        const drawn = getAppBlocks([...before, ...run, ...after], range, 600) ?? [];
        expect(drawn.every(isAppBlock)).toBe(true);
        const blocks = drawn.filter(isAppBlock);
        // The last minute before the run is the editor's, so the run starts with it. Half an hour of switching
        // is 30 pixels: one block, not cut on the chart's grid.
        expect(blocks.map((block) => [clock(block.beginDate), clock(block.endDate), block.blockItems.length])).toEqual([
            ['09:00:00', '09:29:00', 29],
            ['09:29:00', '10:29:55', 61],
            ['10:30:00', '11:00:00', 30],
        ]);
        expect(blocks.map(isMixedBlock)).toEqual([true, false, true]);
        expect(blocks[0]?.blockShares.map((share) => share.app)).toEqual(['Browser', 'Editor']);
        expect(new Set(blocks.map((block) => block.id)).size).toBe(blocks.length);
        // Every item is in exactly one block, and no block reaches into the next.
        expect(blocks.flatMap((block) => block.blockItems)).toHaveLength(120);
        expect(
            blocks.every((block, index) => index === 0 || block.beginDate >= (blocks[index - 1]?.endDate ?? 0)),
        ).toBe(true);
    });

    it('puts a stretch too short to read into a pale block with its neighbours', () => {
        // Twenty minutes each, turn about: 20 pixels a stretch, under the 28 a solid stretch needs.
        const turns = Array.from({ length: 6 }, (_, turn) => {
            const start = at('09:00:00') + turn * 20 * 60_000;
            return {
                ...item(turn % 2 === 0 ? 'Browser' : 'Editor', '00:00:00', '00:00:00'),
                beginDate: start,
                endDate: start + 20 * 60_000,
            };
        });
        const blocks = (getAppBlocks(turns, range, 600) ?? []).filter(isAppBlock);
        // Two hours of it are cut into two blocks of an hour, each no wider than 64 pixels.
        expect(blocks.map((block) => [clock(block.beginDate), clock(block.endDate), isMixedBlock(block)])).toEqual([
            ['09:00:00', '10:00:00', true],
            ['10:00:00', '11:00:00', true],
        ]);
    });

    it('ends a spell of switching at a gap', () => {
        const drawn =
            getAppBlocks(
                [
                    item('Editor', '09:00:00', '09:05:00'),
                    item('Browser', '09:05:00', '09:10:00'),
                    // Ten minutes with nothing recorded.
                    item('Editor', '09:20:00', '09:25:00'),
                    item('Browser', '09:25:00', '09:30:00'),
                ],
                range,
                600,
            ) ?? [];
        expect(drawn.map((entry) => [clock(entry.beginDate), clock(entry.endDate)])).toEqual([
            ['09:00:00', '09:10:00'],
            ['09:20:00', '09:30:00'],
        ]);
    });

    it('is null when nothing was joined', () => {
        const items = [item('Editor', '09:00:00', '09:30:00'), item('Browser', '09:30:00', '10:10:00')];
        expect(getAppBlocks(items, range, 600)).toBeNull();
    });

    it('does not join runs at four hours and under', () => {
        const run = editorRun('09:00:00', 50);
        // Four hours across 4800 pixels: every item is wide enough to pick, so the lane shows the items.
        expect(getAppBlocks(run, [at('08:00:00'), at('12:00:00')], 4800)).toBeNull();
        // The same four hours across 240 pixels: steps of a quarter of an hour, as before, and no block for the run.
        const blocks = (getAppBlocks(run, [at('08:00:00'), at('12:00:00')], 240) ?? []).filter(isAppBlock);
        expect(blocks.map((block) => [clock(block.beginDate), clock(block.endDate)])).toEqual([
            ['09:00:00', '09:14:55'],
            ['09:15:00', '09:29:55'],
            ['09:30:00', '09:44:55'],
            ['09:45:00', '09:49:55'],
        ]);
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

describe('getBlockLayers', () => {
    const block = (shares: [string, number][]) => ({
        id: -1,
        app: shares[0]?.[0] ?? '',
        beginDate: 0,
        endDate: 1,
        blockItems: [],
        blockShares: shares.map(([app, ms]) => ({ app, color: `#${app}`, ms })),
    });

    it('gives every app its share of the time, the main app first', () => {
        expect(
            getBlockLayers(
                block([
                    ['aa', 50],
                    ['bb', 30],
                    ['cc', 20],
                ]),
            ),
        ).toEqual([
            { color: '#aa', share: 0.5 },
            { color: '#bb', share: 0.3 },
            { color: '#cc', share: 0.2 },
        ]);
    });

    it('names the main app and three others, and gives the rest one part without a colour', () => {
        const layers = getBlockLayers(
            block([
                ['aa', 40],
                ['bb', 25],
                ['cc', 20],
                ['dd', 10],
                ['ee', 3],
                ['ff', 2],
            ]),
        );
        expect(layers.map((layer) => layer.color)).toEqual(['#aa', '#bb', '#cc', '#dd', undefined]);
        expect(layers[4]?.share).toBeCloseTo(0.05);
    });

    it('has one layer for a block of one app, and none for an item', () => {
        expect(getBlockLayers(block([['aa', 10]]))).toEqual([{ color: '#aa', share: 1 }]);
        expect(getBlockLayers({ id: 1, app: 'aa', beginDate: 0, endDate: 1 })).toEqual([]);
    });
});

describe('blockItemAt', () => {
    const item = (id: number, beginDate: number, endDate: number) =>
        ({ id, app: `App ${id}`, beginDate, endDate, taskName: 'AppTrackItem' }) as const;
    const block = {
        ...item(0, 100, 400),
        blockItems: [item(1, 100, 200), item(2, 200, 250), item(3, 300, 400)],
        blockShares: [],
    };

    it('finds the item that covers the time', () => {
        expect(blockItemAt(block, 150)?.id).toBe(1);
        expect(blockItemAt(block, 200)?.id).toBe(2);
        expect(blockItemAt(block, 399)?.id).toBe(3);
    });

    it('finds the nearest item for a time in a gap between items', () => {
        expect(blockItemAt(block, 260)?.id).toBe(2);
        expect(blockItemAt(block, 290)?.id).toBe(3);
    });
});
