import _ from 'lodash';
import { DateTime } from 'luxon';
import { ITrackItem } from '../../@types/ITrackItem';
import { convertDate } from '../../constants';
import { TrackItemType } from '../../enum/TrackItemType';

export const filterItems = (timeItems: ITrackItem[], visibleTimerange: DateTime[]) => {
    if (!timeItems) {
        console.warn('No time items found');
        return [] as ITrackItem[];
    }

    return timeItems.filter((item) => {
        const itemBegin = convertDate(item.beginDate);
        const itemEnd = convertDate(item.endDate);
        const [visBegin, visEnd] = visibleTimerange;

        return (itemBegin >= visBegin && itemBegin <= visEnd) || (itemEnd >= visBegin && itemEnd <= visEnd);
    });
};

/** The day of `from` at the time of day of `to`, to the millisecond: a range carried to another day keeps its length. */
const copyTime = (from: DateTime, to: DateTime): DateTime =>
    DateTime.fromJSDate(from.toJSDate()).set({
        hour: to.hour,
        minute: to.minute,
        second: to.second,
        millisecond: to.millisecond,
    });

/**
 * The visible range to show after other dates are loaded. The times of day carry over, so stepping from day to day
 * keeps the same part of the day in view. Going from one day to several shows all of them: a part of one day
 * stretched across the new range would hide most of what was just picked.
 */
export const setDayFromTimerange = (visibleTimerange: DateTime[], timerange: DateTime[]): DateTime[] => {
    const wholeRange = [timerange[0].startOf('day'), timerange[1].endOf('day')];
    const wasOneDay = visibleTimerange[0].hasSame(visibleTimerange[1], 'day');
    const isOneDay = timerange[0].hasSame(timerange[1], 'day');
    if (wasOneDay && !isOneDay) {
        return wholeRange;
    }
    const carried = [copyTime(timerange[0], visibleTimerange[0]), copyTime(timerange[1], visibleTimerange[1])];
    // Times from two different days can end up the wrong way round on one day.
    return carried[1] > carried[0] ? carried : wholeRange;
};

export const getTodayTimerange = (): DateTime[] => [DateTime.now().startOf('day'), DateTime.now().endOf('day')];

const MINUTE_MS = 60 * 1000;

export const getCenteredTimerange = (
    timerange: DateTime[],
    visibleTimerange: DateTime[],
    middleTime: DateTime,
): DateTime[] => {
    // The length is counted in whole minutes and the range starts on a whole minute, where the axis can put its
    // first label and where the range fields, which show minutes, say it starts. Counting whole minutes keeps
    // the seconds trimmed from the start from adding up while the range follows the clock.
    const rawLengthMs = visibleTimerange[1].diff(visibleTimerange[0]).milliseconds;
    const timeBetweenMs = Math.max(Math.floor(rawLengthMs / MINUTE_MS) * MINUTE_MS, MINUTE_MS);

    // The range ends at the given time: "the last two hours" is two hours up to now, with no empty strip after it.
    let beginDate = middleTime.minus({ milliseconds: timeBetweenMs }).startOf('minute');
    let endDate = middleTime;

    // if new beginDate is smaller than actual timerange, then cap it with timeranges beginDate
    const underTime = timerange[0].diff(beginDate).milliseconds;
    if (underTime > 0) {
        beginDate = timerange[0];
        endDate = endDate.plus({ milliseconds: underTime });
    }

    // if new endDate is bigger than actual timeranges endDate, then cap it with timeranges endDate
    const overTime = endDate.diff(timerange[1]).milliseconds;
    if (overTime > 0) {
        endDate = timerange[1];
        beginDate = beginDate.minus({ milliseconds: overTime });

        //edge case, if we have 23h visible timerange, then cap it with timeranges beginDate
        if (timerange[0].diff(beginDate).milliseconds > 0) {
            beginDate = timerange[0];
        }
    }

    return [beginDate, endDate];
};
const getTrackItemOrder = (type: string) => {
    if (type === TrackItemType.AppTrackItem) {
        return 1;
    }
    if (type === TrackItemType.StatusTrackItem) {
        return 2;
    }
    if (type === TrackItemType.LogTrackItem) {
        return 3;
    }
    return 0;
};

export const getTrackItemOrderFn = (d) => getTrackItemOrder(d.taskName);

const MIN_VISIBLE_RANGE_MS = 5 * 60 * 1000;

/**
 * Fit `range` inside `bounds` (the loaded day): keep its length where possible by shifting rather than cutting,
 * and never shorter than 5 minutes or inverted.
 */
export const fitRangeInto = (bounds: DateTime[], range: DateTime[]): DateTime[] => {
    const [boundsStart, boundsEnd] = bounds;
    const boundsMs = boundsEnd.diff(boundsStart).as('milliseconds');
    const durationMs = Math.min(Math.max(range[1].diff(range[0]).as('milliseconds'), MIN_VISIBLE_RANGE_MS), boundsMs);

    let start = range[0] < boundsStart ? boundsStart : range[0];
    let end = start.plus({ milliseconds: durationMs });
    if (end > boundsEnd) {
        end = boundsEnd;
        start = end.minus({ milliseconds: durationMs });
    }
    return [start, end];
};

// A typed "23:59" is the last minute of the day; a range that ends there shows the whole day.
const WHOLE_RANGE_SLACK_MS = 2 * 60 * 1000;

/** True when the visible range is all of the loaded day or days. */
export const coversWholeRange = (bounds: DateTime[], range: DateTime[]): boolean =>
    range[0].toMillis() - bounds[0].toMillis() < WHOLE_RANGE_SLACK_MS &&
    bounds[1].toMillis() - range[1].toMillis() < WHOLE_RANGE_SLACK_MS;

/**
 * The hours of a day that have something in them: from the hour the first item starts in to the end of the hour
 * the last one ends in. When the day is today the range reaches the current time. Null when nothing was recorded.
 */
export const getRecordedRange = (
    items: Pick<ITrackItem, 'beginDate' | 'endDate'>[],
    [dayStart, dayEnd]: DateTime[],
    now: DateTime,
): [DateTime, DateTime] | null => {
    const first = _.minBy(items, 'beginDate');
    const last = _.maxBy(items, 'endDate');
    if (!first || !last || !dayStart || !dayEnd) {
        return null;
    }
    const lastMs = now >= dayStart && now <= dayEnd ? Math.max(last.endDate, now.toMillis()) : last.endDate;
    const start = DateTime.max(DateTime.fromMillis(first.beginDate).startOf('hour'), dayStart);
    // Up to the next full hour, as the axis shows it. One millisecond back first, so an item ending on the hour
    // does not add an empty hour. The last hour of a day ends with the day.
    const end = DateTime.min(
        DateTime.fromMillis(lastMs - 1)
            .startOf('hour')
            .plus({ hours: 1 }),
        dayEnd,
    );
    return end > start ? [start, end] : null;
};

/**
 * The visible range for the next moment of following the clock. A range that already shows the day from its first
 * item up to now stays where it is, and only grows when the hour turns: moving it would push the start of the day
 * out of view for nothing. Any other range keeps its length and moves along with the current time.
 */
export const getFollowingTimerange = (
    timerange: DateTime[],
    visibleTimerange: DateTime[],
    now: DateTime,
    items: Pick<ITrackItem, 'beginDate' | 'endDate'>[],
): DateTime[] => {
    const recorded = getRecordedRange(items, timerange, now);
    const [start, end] = visibleTimerange;
    if (recorded && start && end && start <= recorded[0] && end >= recorded[1].minus({ hours: 1 })) {
        return end >= recorded[1] ? visibleTimerange : [start, recorded[1]];
    }
    return getCenteredTimerange(timerange, visibleTimerange, now);
};

/** A bar narrower than this on screen is hard to hit with a pointer. */
export const SMALL_BAR_PX = 6;
/** How far either side of a small bar its neighbours are gathered from. */
const CLUSTER_REACH_PX = 16;

/**
 * The items to offer as a list when a bar too small to pick is clicked: the bar and everything in its lane
 * within a few pixels of it, in time order. Null when the bar is big enough or stands alone.
 * `laneItems` are the items of the clicked bar's lane; `plotWidth` is the width the range is drawn across.
 */
export const getBarCluster = (
    laneItems: ITrackItem[],
    clicked: Pick<ITrackItem, 'beginDate' | 'endDate'>,
    [rangeStart, rangeEnd]: [number, number],
    plotWidth: number,
): ITrackItem[] | null => {
    const rangeMs = rangeEnd - rangeStart;
    if (plotWidth <= 0 || rangeMs <= 0) {
        return null;
    }
    const msPerPx = rangeMs / plotWidth;
    const visibleBegin = Math.max(clicked.beginDate, rangeStart);
    const visibleEnd = Math.min(clicked.endDate, rangeEnd);
    if (visibleEnd - visibleBegin >= SMALL_BAR_PX * msPerPx) {
        return null;
    }

    const reachMs = CLUSTER_REACH_PX * msPerPx;
    const from = Math.max(visibleBegin - reachMs, rangeStart);
    const to = Math.min(visibleEnd + reachMs, rangeEnd);
    const cluster = laneItems
        .filter((item) => item.endDate > from && item.beginDate < to)
        .sort((first, second) => first.beginDate - second.beginDate);

    return cluster.length > 1 ? cluster : null;
};

/** A stretch of the App lane drawn as one block: the app with the most time in it, and everything it stands for. */
export interface AppBlock extends ITrackItem {
    /** The recorded items inside the block, in time order. */
    blockItems: ITrackItem[];
    /** Time per app inside the block, largest first. */
    blockShares: { app: string; color?: string; ms: number }[];
}

export const isAppBlock = (item: Partial<AppBlock> | null | undefined): item is AppBlock =>
    !!item && Array.isArray(item.blockItems);

/** The item of a block at a time: the one that covers it, or the nearest one when the time falls in a gap. */
export const blockItemAt = (block: AppBlock, time: number): ITrackItem | undefined => {
    let nearest: ITrackItem | undefined;
    let nearestDistance = Infinity;
    for (const item of block.blockItems) {
        if (item.beginDate <= time && time < item.endDate) {
            return item;
        }
        const distance = time < item.beginDate ? item.beginDate - time : time - item.endDate;
        if (distance < nearestDistance) {
            nearest = item;
            nearestDistance = distance;
        }
    }
    return nearest;
};

/** From this share of a block's time, the block carries its main app's name as well as its icon. */
const LEADING_SHARE = 0.7;

/**
 * A block of several apps in which none has most of the time. It shows the icon of the app that has the most,
 * and no name: one name would misdescribe it.
 */
export const isMixedBlock = (item: Partial<AppBlock> | null | undefined): boolean => {
    if (!isAppBlock(item) || item.blockShares.length < 2) {
        return false;
    }
    const total = item.blockShares.reduce((sum, share) => sum + share.ms, 0);
    return total <= 0 || (item.blockShares[0]?.ms ?? 0) / total < LEADING_SHARE;
};

/** One part of the strip along a block's foot: an app's colour and its share of the block's time. */
export interface BlockLayer {
    color?: string;
    share: number;
}

/** The strip names the main app and at most this many others; the rest are one grey part. */
const OTHER_LAYERS = 3;

/**
 * What the strip along the foot of a block of several apps is drawn from: every app's share of the block's time,
 * the main app first. Its part has the block's own colour, so the strip shows how much of the block the others
 * took. Past the third other app the rest are one part without a colour. A block of one app has a single part
 * and gets no strip.
 */
export const getBlockLayers = (item: Partial<AppBlock> | null | undefined): BlockLayer[] => {
    if (!isAppBlock(item)) {
        return [];
    }
    const total = item.blockShares.reduce((sum, share) => sum + share.ms, 0);
    if (total <= 0) {
        return [];
    }
    const named = item.blockShares.slice(0, OTHER_LAYERS + 1).map((share) => ({
        color: share.color,
        share: share.ms / total,
    }));
    const rest = 1 - named.reduce((sum, layer) => sum + layer.share, 0);
    return rest > 0.001 ? [...named, { share: rest }] : named;
};

// Block lengths to choose from, in minutes.
const BLOCK_STEPS_MIN = [1, 2, 5, 10, 15, 30, 60, 120, 180, 360];
/** A block is at least this wide on screen, so it can be seen, pointed at and often labelled. */
const MIN_BLOCK_PX = 14;
/** With fewer bars than this, or with most of them as wide as a block, the lane shows the items themselves. */
const FEW_ITEMS = 12;
const SLIVER_SHARE = 0.5;
/** A step with less recorded time than this share of it stays empty: a gap is not painted over. */
const MIN_FILL = 0.1;
/** Blocks of one app this close together are drawn as one. */
const RUN_JOIN_MS = 2000;
/** One block joins at most this many steps, so a long day of one main app is still several blocks. */
const MAX_JOINED_STEPS = 8;
/** A range longer than this is a day at a glance: items of one app that follow each other are drawn as one. */
const MERGE_RUNS_ABOVE_MS = 4 * 60 * 60 * 1000;
/** Items of one app less than this apart are one stretch of work in that app. */
const RUN_MERGE_GAP_MS = 60 * 1000;
/**
 * At a day's scale a stretch of one app is drawn solid from this width. Anything shorter goes into a pale block
 * with its neighbours, so the lane shows where the long stretches were and does not flicker between colours.
 */
const SOLID_RUN_PX = 28;
/** Short stretches closer together than this on screen are one spell of switching between apps. */
const MIXED_GAP_PX = 4;
/** A pale block is at most this wide, so a long spell of switching still shows which app led when. */
const MIXED_BLOCK_MAX_PX = 64;

type AppRun = [ITrackItem, ...ITrackItem[]];

const runEnd = (run: AppRun) => Math.max(...run.map((item) => item.endDate));

/**
 * Items that follow each other in the lane, belong to one app and have less than a minute between them, as runs.
 * `sortedItems` are in time order. An item of another app in between ends a run, however short it is.
 */
export const getAppRuns = (sortedItems: ITrackItem[]): AppRun[] => {
    const runs: AppRun[] = [];
    for (const item of sortedItems) {
        const run = runs[runs.length - 1];
        if (run && run[0].app === item.app && item.beginDate - runEnd(run) < RUN_MERGE_GAP_MS) {
            run.push(item);
        } else {
            runs.push([item]);
        }
    }
    return runs;
};

/** A run of one app as a block. Its times are those of its items, not a step of the chart's grid. */
const toRunBlock = (run: AppRun, id: number, [rangeStart, rangeEnd]: [number, number]): AppBlock => {
    const [first] = run;
    const ms = run.reduce(
        (sum, item) => sum + Math.max(Math.min(item.endDate, rangeEnd) - Math.max(item.beginDate, rangeStart), 0),
        0,
    );
    return {
        id,
        app: first.app,
        color: first.color,
        taskName: TrackItemType.AppTrackItem,
        beginDate: first.beginDate,
        endDate: runEnd(run),
        blockItems: [...run],
        blockShares: [{ app: first.app, color: first.color, ms }],
    };
};

/**
 * The App lane for a zoom at which its bars would be slivers a few pixels wide. Up to four hours it is cut into
 * fixed steps of time, each coloured by the app with the most time in it, with neighbouring steps of one app
 * joined into one block. A longer range keeps the long stretches of one app and gathers the short ones between
 * them. Null when the items themselves are wide enough to read; the lane draws those then.
 */
export const getAppBlocks = (
    appItems: ITrackItem[],
    [rangeStart, rangeEnd]: [number, number],
    plotWidth: number,
): (AppBlock | ITrackItem)[] | null => {
    const rangeMs = rangeEnd - rangeStart;
    if (plotWidth <= 0 || rangeMs <= 0) {
        return null;
    }
    const msPerPx = rangeMs / plotWidth;
    const inView = appItems
        .filter((item) => item.endDate > rangeStart && item.beginDate < rangeEnd)
        .sort((first, second) => first.beginDate - second.beginDate);
    if (rangeMs > MERGE_RUNS_ABOVE_MS) {
        return getMergedLane(inView, [rangeStart, rangeEnd], msPerPx);
    }
    const slivers = inView.filter(
        (item) => Math.min(item.endDate, rangeEnd) - Math.max(item.beginDate, rangeStart) < MIN_BLOCK_PX * msPerPx,
    );
    if (inView.length < FEW_ITEMS || slivers.length < inView.length * SLIVER_SHARE) {
        return null;
    }
    return getStepBlocks(inView, [rangeStart, rangeEnd], msPerPx);
};

/** Several short stretches as one block: the app with the most time in them gives it its name and colour. */
const toMixedBlock = (runs: [AppRun, ...AppRun[]], id: number, [rangeStart, rangeEnd]: [number, number]): AppBlock => {
    const items = runs.flat();
    const perApp = new Map<string, { app: string; color?: string; ms: number }>();
    for (const item of items) {
        const ms = Math.max(Math.min(item.endDate, rangeEnd) - Math.max(item.beginDate, rangeStart), 0);
        const entry = perApp.get(item.app) ?? { app: item.app, color: item.color, ms: 0 };
        entry.ms += ms;
        perApp.set(item.app, entry);
    }
    const shares = [...perApp.values()].sort((first, second) => second.ms - first.ms);
    const [firstItem] = runs[0];
    const top = shares[0] ?? { app: firstItem.app, color: firstItem.color, ms: 0 };
    return {
        id,
        app: top.app,
        color: top.color,
        taskName: TrackItemType.AppTrackItem,
        beginDate: firstItem.beginDate,
        endDate: Math.max(...runs.map(runEnd)),
        blockItems: items,
        blockShares: shares,
    };
};

/**
 * The App lane of a range longer than four hours. A stretch of one app wide enough to read is drawn as it is,
 * solid. The short stretches between those are gathered into blocks that begin and end where their items do, so
 * no block reaches into its neighbour. Null when nothing was joined, so the lane draws the items themselves.
 */
const getMergedLane = (
    inView: ITrackItem[],
    range: [number, number],
    msPerPx: number,
): (AppBlock | ITrackItem)[] | null => {
    const [rangeStart, rangeEnd] = range;
    const drawn: (AppBlock | ITrackItem)[] = [];
    let blockCount = 0;
    // Negative, so a block is never taken for a recorded item.
    const nextBlockId = () => {
        blockCount += 1;
        return -blockCount;
    };
    const drawRun = (run: AppRun) => drawn.push(run.length === 1 ? run[0] : toRunBlock(run, nextBlockId(), range));
    const shownMs = (begin: number, end: number) => Math.min(end, rangeEnd) - Math.max(begin, rangeStart);

    // Short stretches that follow each other, gathered until a solid stretch or a gap ends them.
    let spell: AppRun[] = [];
    const closeSpell = () => {
        const [first, ...rest] = spell;
        spell = [];
        if (!first) {
            return;
        }
        const begin = first[0].beginDate;
        const end = Math.max(...[first, ...rest].map(runEnd));
        // A long spell is cut into equal parts of time, each run going to the part it starts in.
        const parts = Math.max(1, Math.ceil(shownMs(begin, end) / (MIXED_BLOCK_MAX_PX * msPerPx)));
        const partMs = (end - begin) / parts;
        const chunks = new Map<number, AppRun[]>();
        for (const run of [first, ...rest]) {
            const index = Math.min(parts - 1, Math.floor((run[0].beginDate - begin) / partMs));
            chunks.set(index, [...(chunks.get(index) ?? []), run]);
        }
        for (const chunk of chunks.values()) {
            const [only, ...others] = chunk;
            if (only && others.length === 0) {
                drawRun(only);
            } else if (only) {
                drawn.push(toMixedBlock([only, ...others], nextBlockId(), range));
            }
        }
    };

    for (const run of getAppRuns(inView)) {
        const [begin, end] = [run[0].beginDate, runEnd(run)];
        if (shownMs(begin, end) >= SOLID_RUN_PX * msPerPx) {
            closeSpell();
            drawRun(run);
            continue;
        }
        const previous = spell[spell.length - 1];
        if (previous && begin - runEnd(previous) >= MIXED_GAP_PX * msPerPx) {
            closeSpell();
        }
        spell.push(run);
    }
    closeSpell();

    return drawn.some(isAppBlock) ? drawn.sort((first, second) => first.beginDate - second.beginDate) : null;
};

/**
 * Fixed steps of time across the range, each coloured by the app with the most time in it, with neighbouring steps
 * of one app joined into one block. `inView` are the items inside the range, in time order.
 */
const getStepBlocks = (
    inView: ITrackItem[],
    [rangeStart, rangeEnd]: [number, number],
    msPerPx: number,
): (AppBlock | ITrackItem)[] => {
    const stepMin =
        BLOCK_STEPS_MIN.find((minutes) => (minutes * 60_000) / msPerPx >= MIN_BLOCK_PX) ??
        BLOCK_STEPS_MIN[BLOCK_STEPS_MIN.length - 1] ??
        60;
    const stepMs = stepMin * 60_000;
    // Steps are counted from local midnight, so blocks start on round times.
    const dayStart = DateTime.fromMillis(rangeStart).startOf('day').toMillis();
    const firstStep = dayStart + Math.floor((rangeStart - dayStart) / stepMs) * stepMs;

    const blocks: AppBlock[] = [];
    // How many steps each block has joined, by block id.
    const joined = new Map<number, number>();
    let cursor = 0;
    for (let stepStart = firstStep; stepStart < rangeEnd; stepStart += stepMs) {
        const from = Math.max(stepStart, rangeStart);
        const to = Math.min(stepStart + stepMs, rangeEnd);
        while (cursor < inView.length && (inView[cursor]?.endDate ?? 0) <= from) {
            cursor += 1;
        }
        const inside = inView.slice(cursor).filter((item) => item.beginDate < to && item.endDate > from);
        if (inside.length === 0) {
            continue;
        }
        const perApp = new Map<string, { app: string; color?: string; ms: number }>();
        let filled = 0;
        for (const item of inside) {
            const ms = Math.min(item.endDate, to) - Math.max(item.beginDate, from);
            filled += ms;
            const entry = perApp.get(item.app) ?? { app: item.app, color: item.color, ms: 0 };
            entry.ms += ms;
            perApp.set(item.app, entry);
        }
        if (filled < stepMs * MIN_FILL) {
            continue;
        }
        const shares = [...perApp.values()].sort((first, second) => second.ms - first.ms);
        const top = shares[0];
        if (!top) {
            continue;
        }
        const begin = Math.max(from, Math.min(...inside.map((item) => item.beginDate)));
        const end = Math.min(to, Math.max(...inside.map((item) => item.endDate)));
        const previous = blocks[blocks.length - 1];
        // The same app right after the block before it: one longer block.
        const previousSteps = previous ? (joined.get(previous.id) ?? 1) : 0;
        if (
            previous &&
            previous.app === top.app &&
            begin - previous.endDate < RUN_JOIN_MS &&
            previousSteps < MAX_JOINED_STEPS
        ) {
            joined.set(previous.id, previousSteps + 1);
            previous.endDate = end;
            for (const item of inside) {
                if (!previous.blockItems.includes(item)) {
                    previous.blockItems.push(item);
                }
            }
            for (const share of shares) {
                const known = previous.blockShares.find((entry) => entry.app === share.app);
                if (known) {
                    known.ms += share.ms;
                } else {
                    previous.blockShares.push({ ...share });
                }
            }
            previous.blockShares.sort((first, second) => second.ms - first.ms);
            continue;
        }
        blocks.push({
            // Negative, so a block is never taken for a recorded item.
            id: -(blocks.length + 1),
            app: top.app,
            color: top.color,
            taskName: TrackItemType.AppTrackItem,
            beginDate: begin,
            endDate: end,
            blockItems: [...inside],
            blockShares: shares.map((share) => ({ ...share })),
        });
    }
    // A block that stands for one item is that item: it keeps its own name, title and editor.
    return blocks.map((block) => {
        const [only, ...others] = block.blockItems;
        return only && others.length === 0 ? only : block;
    });
};
