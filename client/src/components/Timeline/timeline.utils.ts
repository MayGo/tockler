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

export const aggregateappItems = (items) => {
    _.reduce(
        items,
        (result) => {
            const currVal = result; // result[value.id](result[value.id] || (result[value.id] = [])).push(key);
            return currVal;
        },
        {},
    );
};

export const copyTime = (from: DateTime, to: DateTime): DateTime =>
    DateTime.fromJSDate(from.toJSDate()).set({
        hour: to.hour,
        minute: to.minute,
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

export const getCenteredTimerange = (
    timerange: DateTime[],
    visibleTimerange: DateTime[],
    middleTime: DateTime,
): DateTime[] => {
    const timeBetweenMs = visibleTimerange[1].diff(visibleTimerange[0]).milliseconds;
    // A tenth of the range stays ahead of now: enough to see the current item grow, without a wide empty strip.
    const middlePoint = timeBetweenMs / 10;

    let beginDate = middleTime.minus({ milliseconds: timeBetweenMs - middlePoint });
    let endDate = middleTime.plus({ milliseconds: middlePoint });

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

export const getUniqueAppNames = (appItems) =>
    _(appItems)
        .map('app')
        .uniq()
        .orderBy([(app) => app.toLowerCase()])
        .map((app) => ({
            text: app,
            value: app,
        }))
        .value();

export const getTrackItemOrder = (type: string) => {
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
