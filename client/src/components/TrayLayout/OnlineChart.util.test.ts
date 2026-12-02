import { last } from 'lodash';
import { DateTime } from 'luxon';
import { describe, expect, it, test } from 'vitest';
import {
    CLOCK_MODE,
    getClampHours,
    getDialMarks,
    getDialWindow,
    getOnlineTimesForChart,
    getSessionArc,
    getTotalOnlineDuration,
    groupByBreaks,
    isBetweenHours,
    isLessThanHours,
} from './OnlineChart.util';

const ONLINE = 'ONLINE';
const OFFLINE = 'OFFLINE';
const IDLE = 'IDLE';

const beginDate18_23_50 = DateTime.fromISO('2021-06-18T23:50:00').toMillis();
const endDate19_00_10 = DateTime.fromISO('2021-06-19T00:10:00').toMillis();

const beginDate19_10_00 = DateTime.fromISO('2021-06-19T10:00:00').toMillis();
const endDate19_10_10 = DateTime.fromISO('2021-06-19T10:10:00').toMillis();

const beginDate19_11_50 = DateTime.fromISO('2021-06-19T11:50:00').toMillis();
const endDate_19_12_10 = DateTime.fromISO('2021-06-19T12:10:00').toMillis();

const beginDate19_18_50 = DateTime.fromISO('2021-06-19T18:50:00').toMillis();
const endDate19_19_10 = DateTime.fromISO('2021-06-19T19:10:00').toMillis();

const beginDate_19_23_50 = DateTime.fromISO('2021-06-19T23:50:00').toMillis();
const endDate20_00_10 = DateTime.fromISO('2021-06-20T00:10:00').toMillis();

const realDate = DateTime.fromISO('2021-06-19T10:10:00');

describe('OnlineChart getOnlineTimesForChart', () => {
    it('uses only ONLINE items', () => {
        const onlineItem = {
            id: 1,
            app: ONLINE,
            beginDate: beginDate19_10_00,
            endDate: endDate19_10_10,
        };

        const offlineItems = [
            {
                id: 2,
                app: OFFLINE,
                beginDate: beginDate19_11_50,
                endDate: endDate_19_12_10,
            },
            {
                id: 3,
                app: OFFLINE,
                beginDate: beginDate19_18_50,
                endDate: endDate19_19_10,
            },
        ];

        const actual = getOnlineTimesForChart({
            ...getClampHours({ realDate, startHour: 0, endHour: 24 }),
            items: [onlineItem, ...offlineItems],
        });

        expect(actual).toEqual([
            {
                beginDate: realDate.startOf('day').toMillis(),
                endDate: beginDate19_10_00,
                color: 'transparent',
                diff: 600,
                x: 0,
            },
            {
                id: 1,
                app: ONLINE,
                beginDate: beginDate19_10_00,
                endDate: endDate19_10_10,
                diff: 10,
                x: 1,
                color: 'transparent',
            },
            {
                beginDate: endDate19_10_10,
                endDate: realDate.endOf('day').plus({ milliseconds: 1 }).toMillis(),
                color: 'transparent',
                diff: 830,
                x: 2,
            },
        ]);
    });

    it('Sets first, last and in between empty items hours 0 to 24', () => {
        const items = [
            {
                id: 1,
                app: ONLINE,
                beginDate: beginDate19_10_00,
                endDate: endDate19_10_10,
            },

            {
                id: 2,
                app: ONLINE,
                beginDate: beginDate19_18_50,
                endDate: endDate19_19_10,
            },
        ];

        const actual = getOnlineTimesForChart({
            ...getClampHours({ realDate, startHour: 0, endHour: 24 }),
            items: [...items],
        });
        expect(actual).toEqual([
            {
                beginDate: DateTime.fromISO('2021-06-19T00:00:00').toMillis(),
                endDate: beginDate19_10_00,
                color: 'transparent',
                diff: 600,
                x: 0,
            },
            {
                app: ONLINE,
                beginDate: beginDate19_10_00,
                color: 'transparent',
                endDate: endDate19_10_10,
                diff: 10,
                x: 1,
                id: 1,
            },

            {
                beginDate: endDate19_10_10,
                endDate: beginDate19_18_50,
                diff: 520,
                color: 'transparent',
                x: 2,
            },

            {
                app: ONLINE,
                beginDate: beginDate19_18_50,
                endDate: endDate19_19_10,
                diff: 20,
                color: 'transparent',
                x: 3,
                id: 2,
            },
            {
                beginDate: endDate19_19_10,
                endDate: DateTime.fromISO('2021-06-19T24:00:00').toMillis(),
                color: 'transparent',
                diff: 290,
                x: 4,
            },
        ]);
    });

    it('Sets first, last and in between empty items for hours 12 to 24', () => {
        const items = [
            {
                id: 1,
                app: ONLINE,
                beginDate: beginDate19_10_00,
                endDate: endDate19_10_10,
            },

            {
                id: 2,
                app: ONLINE,
                beginDate: beginDate19_18_50,
                endDate: endDate19_19_10,
            },
        ];

        const actual = getOnlineTimesForChart({
            ...getClampHours({ realDate, startHour: 12, endHour: 24 }),

            items: [...items],
        });

        expect(actual).toEqual([
            {
                beginDate: DateTime.fromISO('2021-06-19T12:00:00').toMillis(),
                endDate: beginDate19_18_50,
                color: 'transparent',
                diff: 410,
                x: 0,
            },

            {
                app: ONLINE,
                beginDate: beginDate19_18_50,
                endDate: endDate19_19_10,
                color: 'transparent',
                diff: 20,
                x: 1,
                id: 2,
            },
            {
                beginDate: endDate19_19_10,
                endDate: DateTime.fromISO('2021-06-19T24:00:00').toMillis(),
                color: 'transparent',
                diff: 290,
                x: 2,
            },
        ]);
    });

    it('Clamps items for hours 12 to 24 beginDate', () => {
        const items = [
            {
                id: 1,
                app: ONLINE,
                beginDate: beginDate19_11_50,
                endDate: endDate_19_12_10,
            },
        ];

        const actual = getOnlineTimesForChart({
            ...getClampHours({ realDate, startHour: 12, endHour: 24 }),

            items: [...items],
        });

        expect(actual).toEqual([
            {
                app: ONLINE,
                beginDate: DateTime.fromISO('2021-06-19T12:00:00').toMillis(),
                color: 'transparent',
                endDate: endDate_19_12_10,
                diff: 10,
                x: 0,
                id: 1,
            },
            {
                beginDate: endDate_19_12_10,
                endDate: DateTime.fromISO('2021-06-19T24:00:00').toMillis(),
                color: 'transparent',
                diff: 710,
                x: 1,
            },
        ]);
    });

    it('Clamps items for hours 12 to 24 endDate', () => {
        const items = [
            {
                id: 1,
                app: ONLINE,
                beginDate: beginDate19_11_50,
                endDate: endDate_19_12_10,
            },
        ];

        const actual = getOnlineTimesForChart({
            ...getClampHours({ realDate, startHour: 0, endHour: 12 }),
            items: [...items],
        });

        expect(actual).toEqual([
            {
                beginDate: DateTime.fromISO('2021-06-19T00:00:00').toMillis(),
                endDate: beginDate19_11_50,
                color: 'transparent',
                diff: 710,
                x: 0,
            },
            {
                app: ONLINE,
                beginDate: beginDate19_11_50,
                color: 'transparent',
                endDate: DateTime.fromISO('2021-06-19T12:00:00').toMillis(),
                diff: 10,
                id: 1,
                x: 1,
            },
        ]);
    });
    it('Clamps items for hours 12 to 24 endDate next day', () => {
        const items = [
            {
                id: 1,
                app: ONLINE,
                beginDate: beginDate_19_23_50,
                endDate: endDate20_00_10,
            },
        ];

        const actual = getOnlineTimesForChart({
            ...getClampHours({ realDate, startHour: 12, endHour: 24 }),
            items: [...items],
        });

        expect(actual).toEqual([
            {
                beginDate: DateTime.fromISO('2021-06-19T12:00:00').toMillis(),
                endDate: beginDate_19_23_50,
                color: 'transparent',
                diff: 710,
                x: 0,
            },
            {
                app: ONLINE,
                beginDate: beginDate_19_23_50,
                color: 'transparent',
                endDate: DateTime.fromISO('2021-06-19T24:00:00').toMillis(),
                diff: 10,
                id: 1,
                x: 1,
            },
        ]);
    });

    it('Clamps items for hours 0 to 12 beginDate previous day', () => {
        const items = [
            {
                id: 1,
                app: ONLINE,
                beginDate: beginDate18_23_50,
                endDate: endDate19_00_10,
            },
        ];

        const actual = getOnlineTimesForChart({
            ...getClampHours({ realDate, startHour: 0, endHour: 12 }),
            items: [...items],
        });

        expect(actual).toEqual([
            {
                app: ONLINE,
                beginDate: DateTime.fromISO('2021-06-19T00:00:00').toMillis(),
                endDate: endDate19_00_10,
                color: 'transparent',
                diff: 10,
                id: 1,
                x: 0,
            },
            {
                beginDate: endDate19_00_10,
                endDate: DateTime.fromISO('2021-06-19T12:00:00').toMillis(),
                color: 'transparent',
                diff: 710,
                x: 1,
            },
        ]);
    });
});

const getMillisFromTime = (time: string) => {
    return DateTime.fromISO(`2021-06-19T${time}`).toMillis();
};
const getDateFromTime = (time: string) => {
    return DateTime.fromISO(`2021-06-19T${time}`);
};

const MINUTES = 60 * 1000;
const minBreakTime = 5;

describe('OnlineChart groupByBreaks', () => {
    it('groupByBreaks take items until finds minimal break time.', () => {
        const chunk1 = [
            {
                id: 1,
                app: ONLINE,
                beginDate: getMillisFromTime('08:29:00'),
                endDate: getMillisFromTime('08:39:00'),
                color: 'transparent',
                diff: 10,
                x: 0,
            },

            {
                id: 2,
                app: ONLINE,
                beginDate: getMillisFromTime('08:15:00'),
                endDate: getMillisFromTime('08:25:00'),
                color: 'transparent',
                diff: 10,
                x: 1,
            },
            {
                id: 3,
                app: ONLINE,
                beginDate: getMillisFromTime('08:00:00'),
                endDate: getMillisFromTime('08:14:00'),
                color: 'transparent',
                diff: 14,
                x: 2,
            },
        ];
        const chunk2 = [
            {
                id: 4,
                app: ONLINE,
                beginDate: getMillisFromTime('07:00:00'),
                endDate: getMillisFromTime('07:10:00'),
                color: 'transparent',
                diff: 10,
                x: 0,
            },
        ];

        const sorted = [...chunk1, ...chunk2];
        const grouped = groupByBreaks(sorted, minBreakTime);

        expect(grouped).toEqual([chunk1, chunk2]);
    });

    it('groupByBreaks groups all items', () => {
        const chunk1 = [
            {
                id: 1,
                app: ONLINE,
                beginDate: getMillisFromTime('08:29:00'),
                endDate: getMillisFromTime('08:39:00'),
                color: 'transparent',
                diff: 10,
                x: 0,
            },

            {
                id: 2,
                app: ONLINE,
                beginDate: getMillisFromTime('08:15:00'),
                endDate: getMillisFromTime('08:25:00'),
                color: 'transparent',
                diff: 10,
                x: 1,
            },
            {
                id: 3,
                app: ONLINE,
                beginDate: getMillisFromTime('08:00:00'),
                endDate: getMillisFromTime('08:14:00'),
                color: 'transparent',
                diff: 14,
                x: 2,
            },
        ];
        const chunk2 = [
            {
                id: 4,
                app: ONLINE,
                beginDate: getMillisFromTime('07:00:00'),
                endDate: getMillisFromTime('07:10:00'),
                color: 'transparent',
                diff: 10,
                x: 0,
            },
        ];

        const chunk3 = [
            {
                id: 5,
                app: ONLINE,
                beginDate: getMillisFromTime('06:50:00'),
                endDate: getMillisFromTime('06:51:00'),
                color: 'transparent',
                diff: 10,
                x: 0,
            },
        ];

        const chunk4 = [
            {
                id: 6,
                app: ONLINE,
                beginDate: getMillisFromTime('06:00:00'),
                endDate: getMillisFromTime('06:10:00'),
                color: 'transparent',
                diff: 10,
                x: 0,
            },
            {
                id: 7,
                app: ONLINE,
                beginDate: getMillisFromTime('05:00:00'),
                endDate: getMillisFromTime('05:55:00'),
                color: 'transparent',
                diff: 55,
                x: 1,
            },
        ];

        const sorted = [...chunk1, ...chunk2, ...chunk3, ...chunk4];
        const grouped = groupByBreaks(sorted, minBreakTime);

        expect(grouped).toEqual([chunk1, chunk2, chunk3, chunk4]);
    });
});
describe('OnlineChart getTotalOnlineDuration', () => {
    it('getTotalOnlineDuration sums diffs', () => {
        const items = [
            {
                id: 1,
                app: ONLINE,
                beginDate: getMillisFromTime('08:00:00'),
                endDate: getMillisFromTime('08:15:00'),
            },
            {
                id: 2,
                app: ONLINE,
                beginDate: getMillisFromTime('08:15:00'),
                endDate: getMillisFromTime('08:25:00'),
            },
        ];
        const now = DateTime.fromMillis(last(items)?.endDate || 0);
        const duration = getTotalOnlineDuration(now, items, minBreakTime);

        expect(duration).toEqual([25 * MINUTES]);
    });

    it('getTotalOnlineDuration returns 0 if no ONLINE items', () => {
        const items = [
            {
                id: 1,
                app: OFFLINE,
                beginDate: getMillisFromTime('08:00:00'),
                endDate: getMillisFromTime('08:15:00'),
            },
            {
                id: 2,
                app: IDLE,
                beginDate: getMillisFromTime('08:15:00'),
                endDate: getMillisFromTime('08:25:00'),
            },
        ];
        const now = DateTime.fromMillis(last(items)?.endDate || 0);
        const duration = getTotalOnlineDuration(now, items, minBreakTime);

        expect(duration).toEqual([0]);
    });

    it('getTotalOnlineDuration only sums ONLINE items', () => {
        const items = [
            {
                id: 1,
                app: ONLINE,
                beginDate: getMillisFromTime('08:00:00'),
                endDate: getMillisFromTime('08:10:00'),
            },
            {
                id: 2,
                app: ONLINE,
                beginDate: getMillisFromTime('08:11:00'),
                endDate: getMillisFromTime('08:14:00'),
            },
        ];
        const now = DateTime.fromMillis(last(items)?.endDate || 0);
        const duration = getTotalOnlineDuration(now, items, minBreakTime);

        expect(duration).toEqual([13 * MINUTES]);
    });

    it('getTotalOnlineDuration take items until finds minimal break time.', () => {
        const items = [
            {
                id: 1,
                app: ONLINE,
                beginDate: getMillisFromTime('07:00:00'),
                endDate: getMillisFromTime('07:10:00'),
            },
            {
                id: 2,
                app: ONLINE,
                beginDate: getMillisFromTime('08:00:00'),
                endDate: getMillisFromTime('08:14:00'),
            },

            {
                id: 3,
                app: ONLINE,
                beginDate: getMillisFromTime('08:15:00'),
                endDate: getMillisFromTime('08:25:00'),
            },
            {
                id: 4,
                app: ONLINE,
                beginDate: getMillisFromTime('08:29:00'),
                endDate: getMillisFromTime('08:39:00'),
            },
        ];

        const now = DateTime.fromMillis(last(items)?.endDate || 0);
        const duration = getTotalOnlineDuration(now, items, minBreakTime);

        expect(duration).toEqual([34 * MINUTES, 10 * MINUTES]);
    });
    it('getTotalOnlineDuration ignores items in creater then time specified', () => {
        const items = [
            {
                id: 1,
                app: ONLINE,
                beginDate: getMillisFromTime('07:00:00'),
                endDate: getMillisFromTime('07:10:00'),
            },
            {
                id: 2,
                app: ONLINE,
                beginDate: getMillisFromTime('08:00:00'),
                endDate: getMillisFromTime('08:14:00'),
            },

            {
                id: 3,
                app: ONLINE,
                beginDate: getMillisFromTime('08:15:00'),
                endDate: getMillisFromTime('08:25:00'),
            },
            {
                id: 4,
                app: ONLINE,
                beginDate: getMillisFromTime('08:29:00'),
                endDate: getMillisFromTime('08:39:00'),
            },
        ];

        const now = getDateFromTime('08:15:00');
        const duration = getTotalOnlineDuration(now, items, minBreakTime);

        expect(duration).toEqual([14 * MINUTES, 10 * MINUTES]);
    });

    it('getTotalOnlineDuration returns [0] if just taken a break', () => {
        const now = getDateFromTime('08:25:00');
        const items = [
            {
                id: 1,
                app: ONLINE,
                beginDate: getMillisFromTime('08:00:00'),
                endDate: getMillisFromTime('08:20:00'),
            },
        ];
        const duration = getTotalOnlineDuration(now, items, minBreakTime);

        expect(duration).toEqual([0]);
    });
});

describe('OnlineChart isBetweenHours', () => {
    it('isBetweenHours returns correctly if partly out of range in end part', () => {
        const startHour = 12;
        const endHour = 24;

        const { beginClamp, endClamp } = getClampHours({ realDate, startHour, endHour });

        expect(
            isBetweenHours({ beginClamp, endClamp })({
                id: 1,
                app: ONLINE,
                beginDate: beginDate_19_23_50,
                endDate: endDate20_00_10,
            }),
        ).toBeTruthy();
    });

    it('isBetweenHours returns correctly if partly out of range in start part', () => {
        const startHour = 0;
        const endHour = 12;

        const { beginClamp, endClamp } = getClampHours({ realDate, startHour, endHour });

        expect(
            isBetweenHours({ beginClamp, endClamp })({
                id: 1,
                app: ONLINE,
                beginDate: beginDate19_11_50,
                endDate: beginDate19_11_50,
            }),
        ).toBeTruthy();
    });

    it('isBetweenHours returns correctly false if date is out of range', () => {
        const startHour = 0;
        const endHour = 12;

        const { beginClamp, endClamp } = getClampHours({ realDate, startHour, endHour });

        expect(
            isBetweenHours({ beginClamp, endClamp })({
                id: 1,
                app: ONLINE,
                beginDate: beginDate_19_23_50,
                endDate: endDate20_00_10,
            }),
        ).toBeFalsy();
    });

    it('isBetweenHours returns correctly false if date is out of range in start part', () => {
        const startHour = 12;
        const endHour = 24;

        const { beginClamp, endClamp } = getClampHours({ realDate, startHour, endHour });

        expect(
            isBetweenHours({ beginClamp, endClamp })({
                id: 1,
                app: ONLINE,
                beginDate: beginDate19_11_50,
                endDate: beginDate19_11_50,
            }),
        ).toBeFalsy();
    });
});

test('isLessThanHours returns correctly', () => {
    expect(
        isLessThanHours(getDateFromTime('08:15:00'))({
            id: 1,
            app: ONLINE,
            beginDate: getMillisFromTime('08:15:00'),
            endDate: getMillisFromTime('08:15:00'),
        }),
    ).toBeTruthy();

    expect(
        isLessThanHours(getDateFromTime('08:15:00'))({
            id: 1,
            app: ONLINE,
            beginDate: getMillisFromTime('08:14:00'),
            endDate: getMillisFromTime('08:14:00'),
        }),
    ).toBeTruthy();

    expect(
        isLessThanHours(getDateFromTime('08:15:00'))({
            id: 1,
            app: ONLINE,
            beginDate: getMillisFromTime('08:14:00'),
            endDate: getMillisFromTime('08:16:00'),
        }),
    ).not.toBeTruthy();
});

// https://github.com/Microsoft/TypeScript/issues/15230
{
}

describe('the dial window and its marks', () => {
    const now = DateTime.fromISO('2025-10-24T17:40:00');

    it('covers the hours up to the current time', () => {
        const [start, end] = getDialWindow(now, CLOCK_MODE.HOURS_12);
        expect(start.toFormat('HH:mm')).toBe('05:40');
        expect(end.toMillis()).toBe(now.toMillis());
        expect(getDialWindow(now, CLOCK_MODE.HOURS_24)[0].toFormat('d HH:mm')).toBe('23 17:40');
    });

    it('names every third hour of the 12-hour dial at the angle of its time', () => {
        const marks = getDialMarks(getDialWindow(now, CLOCK_MODE.HOURS_12), CLOCK_MODE.HOURS_12);
        expect(marks.map((mark) => mark.label)).toEqual(['09:00', '12:00', '15:00']);
        // 09:00 is 3h 20m into a 12-hour window.
        expect(marks[0]?.angle).toBeCloseTo(100, 5);
        expect(marks[2]?.angle).toBeCloseTo(280, 5);
    });

    it('leaves out an hour beside the top, where the current time is named', () => {
        // 06:00 is twenty minutes into the window, ten degrees from the top.
        const labels = getDialMarks(getDialWindow(now, CLOCK_MODE.HOURS_12), CLOCK_MODE.HOURS_12).map(
            (mark) => mark.label,
        );
        expect(labels).not.toContain('06:00');
        expect(labels).not.toContain('18:00');
    });

    it('names every sixth hour of the 24-hour dial', () => {
        const marks = getDialMarks(getDialWindow(now, CLOCK_MODE.HOURS_24), CLOCK_MODE.HOURS_24);
        expect(marks.map((mark) => mark.label)).toEqual(['00:00', '06:00', '12:00']);
    });
});

describe('the arc of the current session', () => {
    const HOUR = 60 * 60 * 1000;
    const MINUTE = 60 * 1000;
    // A dial 200 wide with the arc 60 from its centre: the top of the arc is at 100, 40.
    const dial = { centre: 100, radius: 60, minLength: 4 };
    const arc = (sessionMs: number, windowMs = 12 * HOUR) => getSessionArc({ sessionMs, windowMs, ...dial });

    it('covers the share of the ring that the session is of its hours', () => {
        expect(arc(3 * HOUR)?.sweep).toBeCloseTo(90);
        expect(arc(6 * HOUR)?.sweep).toBeCloseTo(180);
        // The same session is half as long on the ring of 24 hours.
        expect(arc(3 * HOUR, 24 * HOUR)?.sweep).toBeCloseTo(45);
    });

    it('starts where the session began and runs clockwise to the top', () => {
        // Three hours of twelve: from nine o'clock on the dial, the point furthest left, to the top.
        expect(arc(3 * HOUR)?.path).toBe('M 40 100 A 60 60 0 0 1 100 40');
        // Six hours: from the bottom, by the left side.
        expect(arc(6 * HOUR)?.path).toBe('M 100 160 A 60 60 0 0 1 100 40');
    });

    it('takes the long way round once the session is more than half the ring', () => {
        // Nine hours of twelve: from three o'clock on the dial, by the bottom and the left side.
        expect(arc(9 * HOUR)?.path).toBe('M 160 100 A 60 60 0 1 1 100 40');
    });

    it('is never shorter than its least length, so a session that has just begun shows', () => {
        const justBegun = arc(MINUTE);
        // Four pixels along a circle of radius 60, in degrees.
        const leastSweep = (4 / 60) * (180 / Math.PI);

        expect(justBegun?.sweep).toBeCloseTo(leastSweep);
        expect(((justBegun?.sweep ?? 0) * Math.PI * 60) / 180).toBeCloseTo(4);
        // Twenty minutes of twelve hours is ten degrees, longer than the least, and is drawn as it is.
        expect(arc(20 * MINUTE)?.sweep).toBeCloseTo(10);
    });

    it('stops short of a whole circle when the session is longer than the ring', () => {
        const longer = arc(30 * HOUR);

        expect(longer?.sweep).toBeLessThan(360);
        expect(longer?.sweep).toBeGreaterThan(359);
        expect(longer?.path).toMatch(/^M \S+ \S+ A 60 60 0 1 1 100 40$/);
        expect(longer?.path).not.toBe('M 100 40 A 60 60 0 1 1 100 40');
    });

    it('is nothing without a running session or a ring to draw it on', () => {
        expect(arc(0)).toBeNull();
        expect(arc(-MINUTE)).toBeNull();
        expect(arc(HOUR, 0)).toBeNull();
        expect(
            getSessionArc({ sessionMs: HOUR, windowMs: 12 * HOUR, centre: 100, radius: 0, minLength: 4 }),
        ).toBeNull();
    });
});
