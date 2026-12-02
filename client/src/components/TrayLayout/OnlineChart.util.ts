import { first, orderBy } from 'lodash';
import { DateTime } from 'luxon';
import { ITrackItem } from '../../@types/ITrackItem';

const clampItem =
    ({ beginClamp, endClamp }: { beginClamp: DateTime; endClamp: DateTime }) =>
    (item: ITrackItem) => {
        const beginDate = Math.max(beginClamp.toMillis(), item.beginDate);
        const endDate = Math.min(endClamp.toMillis(), item.endDate);

        return { ...item, beginDate, endDate };
    };

export enum CLOCK_MODE {
    HOURS_12 = 12,
    HOURS_24 = 24,
}

/** The hours the dial covers: the last 12 or 24, ending at the current time. */
export const getDialWindow = (now: DateTime, mode: CLOCK_MODE): [DateTime, DateTime] => [
    now.minus({ hours: mode }),
    now,
];

export interface DialMark {
    /** Degrees clockwise from the top of the dial, where the window both starts and ends. */
    angle: number;
    label: string;
}

/** A mark closer to the top than this would run into the label of the current time there. */
const CLEAR_OF_NOW_DEGREES = 30;

/**
 * The whole hours named around the dial: every third on the 12-hour dial and every sixth on the 24-hour one, each
 * at the angle its time has in the window. Hours right beside the top are left out, where "now" has its label.
 */
export const getDialMarks = ([start, end]: [DateTime, DateTime], mode: CLOCK_MODE): DialMark[] => {
    const every = mode / 4;
    const windowMs = end.toMillis() - start.toMillis();
    const marks: DialMark[] = [];
    for (let hour = start.startOf('hour').plus({ hours: 1 }); hour < end; hour = hour.plus({ hours: 1 })) {
        if (hour.hour % every !== 0) {
            continue;
        }
        const angle = ((hour.toMillis() - start.toMillis()) / windowMs) * 360;
        if (angle >= CLEAR_OF_NOW_DEGREES && angle <= 360 - CLEAR_OF_NOW_DEGREES) {
            marks.push({ angle, label: hour.toFormat('HH:mm') });
        }
    }
    return marks;
};

export const getClampHours = ({
    realDate,
    startHour,
    endHour,
}: {
    realDate: DateTime;
    startHour: number;
    endHour: number;
}) => {
    const beginClamp = realDate.startOf('day').set({ hour: startHour });
    const endClamp = realDate.startOf('day').set({ hour: endHour });
    return { beginClamp, endClamp };
};

export const isBetweenHours =
    ({ beginClamp, endClamp }: { beginClamp: DateTime; endClamp: DateTime }) =>
    (item: ITrackItem) => {
        const itemBegin = DateTime.fromMillis(item.beginDate);
        const itemEnd = DateTime.fromMillis(item.endDate);

        return (itemBegin >= beginClamp && itemBegin <= endClamp) || (itemEnd >= beginClamp && itemEnd <= endClamp);
    };

export const isLessThanHours = (now: DateTime) => (item: ITrackItem) => {
    return DateTime.fromMillis(item.endDate) <= now;
};

export interface IOnlineChartItem {
    beginDate: number;
    id?: number;
    endDate: number;
    color: string;
    diff: number;
    x: number;
}

export const getOnlineTimesForChart = ({
    beginClamp,
    endClamp,
    items,
}: {
    beginClamp: DateTime;
    endClamp: DateTime;
    items: ITrackItem[];
}) => {
    const pieData: IOnlineChartItem[] = [];
    const arr: { beginDate: number; endDate: number; diff: number; color?: string }[] = [];

    const filtered = items.filter((item) => item.app === 'ONLINE').filter(isBetweenHours({ beginClamp, endClamp }));

    if (filtered.length === 0) {
        return [];
    }

    filtered.forEach((item) => {
        const clampedItem = clampItem({ beginClamp, endClamp })(item);
        const itemBegin = DateTime.fromMillis(clampedItem.beginDate);
        const itemEnd = DateTime.fromMillis(clampedItem.endDate);
        const diff = itemEnd.diff(itemBegin).as('minutes');
        arr.push({ ...clampedItem, diff });
    });

    let nr = 0;
    arr.forEach((item, idx) => {
        const prev = 0 !== idx ? arr[idx - 1] : null;
        const next = arr.length - 1 !== idx ? arr[idx + 1] : null;

        if (!prev) {
            const itemBegin = DateTime.fromMillis(item.beginDate);
            const diff = itemBegin.diff(beginClamp).as('minutes');

            if (diff > 0) {
                pieData.push({
                    beginDate: beginClamp.toMillis(),
                    endDate: itemBegin.toMillis(),
                    color: 'transparent',
                    diff,
                    x: nr++,
                });
            }
        }

        pieData.push({ ...item, x: nr++, color: item.color || 'transparent' });

        if (next) {
            const itemEnd = DateTime.fromMillis(item.endDate);
            const nextBegin = DateTime.fromMillis(next.beginDate);
            const diff = nextBegin.diff(itemEnd).as('minutes');

            if (diff > 0) {
                pieData.push({
                    beginDate: itemEnd.toMillis(),
                    endDate: nextBegin.toMillis(),
                    color: 'transparent',
                    diff,
                    x: nr++,
                });
            }
        }

        if (!next) {
            const itemEnd = DateTime.fromMillis(item.endDate);
            const diff = endClamp.diff(itemEnd).as('minutes');

            if (diff > 0) {
                pieData.push({
                    beginDate: itemEnd.toMillis(),
                    endDate: endClamp.toMillis(),
                    color: 'transparent',
                    diff,
                    x: nr++,
                });
            }
        }
    });

    return pieData;
};

/*
-On20-Br1-On20-Br1-On20 = On60
-On20-Br5-On20 = On20
-On20-Br4-On20 = On40
-On20-Br4-On20-Br4-0n-20 = On60
*/

const getBeginEndDiff = (beginDate: DateTime, endDate: DateTime) => {
    return endDate.diff(beginDate).milliseconds;
};

const MINUTES = 60 * 1000;

export const groupByBreaks = (items: ITrackItem[], minBreakTime: number) => {
    let newItems: ITrackItem[] = [];
    let olderItem: ITrackItem;

    const groups: ITrackItem[][] = [];

    items.forEach((currentItem) => {
        if (olderItem) {
            const diff = getBeginEndDiff(
                DateTime.fromMillis(currentItem.endDate),
                DateTime.fromMillis(olderItem.beginDate),
            );
            const hasHadBreak = diff / MINUTES > minBreakTime;

            if (hasHadBreak) {
                groups.push(newItems);
                newItems = [];
            }
        }
        newItems.push(currentItem);
        olderItem = currentItem;
    });
    groups.push(newItems);
    return groups;
};

export const getTotalOnlineDuration = (now: DateTime, items: ITrackItem[], minBreakTime: number) => {
    const filtered = items.filter((item) => item.app === 'ONLINE').filter(isLessThanHours(now));

    if (filtered.length === 0) {
        return [0];
    }

    const sorted = orderBy(filtered, ['beginDate'], ['desc']);

    if (sorted.length === 0) {
        return [0];
    }

    if (getBeginEndDiff(DateTime.fromMillis(first(sorted)?.endDate || 0), now) / MINUTES >= minBreakTime) {
        return [0];
    }

    const onlyNeeded = groupByBreaks(sorted, minBreakTime);

    if (onlyNeeded.length === 0) {
        return [0];
    }

    return onlyNeeded.map((group) => {
        const diffs = group.map(({ beginDate, endDate }) =>
            getBeginEndDiff(DateTime.fromMillis(beginDate), DateTime.fromMillis(endDate)),
        );
        return diffs.reduce((a, b) => a + b, 0);
    });
};
