import { DateTime, Settings } from 'luxon';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CALENDAR_MODE } from '../../SummaryContext.util';
import {
    getPeriodFigures,
    periodKeyLabel,
    periodOf,
    summariseLog,
    summariseOnline,
    summariseTimeOnline,
    sumSummary,
} from './SummaryCalendar.util';
import { TEST_INPUT } from './SummaryCalendar.util.testdata';

describe('summariseTimeOnline', () => {
    it('parses online items', () => {
        const actual = summariseTimeOnline(TEST_INPUT, {
            mode: CALENDAR_MODE.MONTH,
            period: periodOf(DateTime.fromMillis(1589311528755), CALENDAR_MODE.MONTH),
            dayStartHour: 4,
        });
        const result = {
            '05-12': { beginDate: 1589311528755, endDate: 1589312113568, online: 358396 },
            '05-14': { beginDate: 1589480558049, endDate: 1589483666850, online: 2707998 },
            '05-24': { beginDate: 1590354279611, endDate: 1590357497348, online: 3085853 },
            '05-25': { beginDate: 1590375522178, endDate: 1590388476539, online: 1527164 },
        };

        expect(actual).toMatchObject(result);
    });

    it('online item over midnight - until 04:00 - it goes to previous day', () => {
        const input = [
            {
                id: 1,
                app: 'ONLINE',
                beginDate: DateTime.fromFormat('2020-04-10 02:30', 'yyyy-MM-dd HH:mm').toMillis(),
                endDate: DateTime.fromFormat('2020-04-10 03:30', 'yyyy-MM-dd HH:mm').toMillis(),
            },
        ];
        const actual = summariseTimeOnline(input, {
            mode: CALENDAR_MODE.MONTH,
            period: periodOf(DateTime.fromFormat('2020-04-10 04:30', 'yyyy-MM-dd HH:mm'), CALENDAR_MODE.MONTH),
            dayStartHour: 4,
        });
        const result = {
            '04-09': {
                beginDate: DateTime.fromFormat('2020-04-10 02:30', 'yyyy-MM-dd HH:mm').toMillis(),
                endDate: DateTime.fromFormat('2020-04-10 03:30', 'yyyy-MM-dd HH:mm').toMillis(),
                online: 3600000,
            },
        };

        expect(actual).toMatchObject(result);
    });

    it('online item after 04:00 goes to correct day', () => {
        const input = [
            {
                id: 1,
                app: 'ONLINE',
                beginDate: DateTime.fromFormat('2020-04-10 04:30', 'yyyy-MM-dd HH:mm').toMillis(),
                endDate: DateTime.fromFormat('2020-04-10 05:30', 'yyyy-MM-dd HH:mm').toMillis(),
            },
        ];
        const actual = summariseTimeOnline(input, {
            mode: CALENDAR_MODE.MONTH,
            period: periodOf(DateTime.fromFormat('2020-04-10 04:30', 'yyyy-MM-dd HH:mm'), CALENDAR_MODE.MONTH),
            dayStartHour: 4,
        });
        const result = {
            '04-10': {
                beginDate: DateTime.fromFormat('2020-04-10 04:30', 'yyyy-MM-dd HH:mm').toMillis(),
                endDate: DateTime.fromFormat('2020-04-10 05:30', 'yyyy-MM-dd HH:mm').toMillis(),
                online: 3600000,
            },
        };

        expect(actual).toMatchObject(result);
    });

    it('woke up 04:30 and went to sleep 03:30', () => {
        const input = [
            {
                id: 1,
                app: 'ONLINE',
                beginDate: DateTime.fromFormat('2020-04-10 04:30', 'yyyy-MM-dd HH:mm').toMillis(),
                endDate: DateTime.fromFormat('2020-04-10 05:30', 'yyyy-MM-dd HH:mm').toMillis(),
            },
            {
                id: 2,
                app: 'ONLINE',
                beginDate: DateTime.fromFormat('2020-04-10 11:30', 'yyyy-MM-dd HH:mm').toMillis(),
                endDate: DateTime.fromFormat('2020-04-10 15:30', 'yyyy-MM-dd HH:mm').toMillis(),
            },
            {
                id: 3,
                app: 'ONLINE',
                beginDate: DateTime.fromFormat('2020-04-10 23:30', 'yyyy-MM-dd HH:mm').toMillis(),
                endDate: DateTime.fromFormat('2020-04-11 01:30', 'yyyy-MM-dd HH:mm').toMillis(),
            },
            {
                id: 4,
                app: 'ONLINE',
                beginDate: DateTime.fromFormat('2020-04-11 02:30', 'yyyy-MM-dd HH:mm').toMillis(),
                endDate: DateTime.fromFormat('2020-04-11 03:30', 'yyyy-MM-dd HH:mm').toMillis(),
            },
        ];
        const actual = summariseTimeOnline(input, {
            mode: CALENDAR_MODE.MONTH,
            period: periodOf(DateTime.fromFormat('2020-04-10 04:30', 'yyyy-MM-dd HH:mm'), CALENDAR_MODE.MONTH),
            dayStartHour: 4,
        });
        const result = {
            '04-10': {
                beginDate: DateTime.fromFormat('2020-04-10 04:30', 'yyyy-MM-dd HH:mm').toMillis(),
                endDate: DateTime.fromFormat('2020-04-11 03:30', 'yyyy-MM-dd HH:mm').toMillis(),
                online: 28800000,
            },
        };

        expect(actual).toMatchObject(result);
    });
});

const at = (text: string) => DateTime.fromFormat(text, 'yyyy-MM-dd HH:mm').toMillis();
const online = (begin: string, end: string, app = 'ONLINE') => ({ app, beginDate: at(begin), endDate: at(end) });
const HOUR_MS = 60 * 60 * 1000;
const NOVEMBER = periodOf(DateTime.fromFormat('2026-11-15', 'yyyy-MM-dd'), CALENDAR_MODE.MONTH);

describe('one day from 04:00 to 04:00 in every summary', () => {
    // Online until 00:21, idle all night, back at 08:44: the night belongs to the 3rd.
    const night = [
        online('2026-12-03 21:00', '2026-12-03 23:59'),
        online('2026-12-04 00:00', '2026-12-04 00:21'),
        online('2026-12-04 08:44', '2026-12-04 09:05'),
    ];
    const DECEMBER = periodOf(DateTime.fromFormat('2026-12-04', 'yyyy-MM-dd'), CALENDAR_MODE.MONTH);

    it('gives the time after midnight to the day before, in the totals and the first and last times alike', () => {
        const totals = summariseOnline(night, { mode: CALENDAR_MODE.MONTH, period: DECEMBER, dayStartHour: 4 });
        const times = summariseTimeOnline(night, { mode: CALENDAR_MODE.MONTH, period: DECEMBER, dayStartHour: 4 });

        expect(totals['12-03']).toBe((2 * 60 + 59 + 21) * 60 * 1000);
        expect(totals['12-04']).toBe(21 * 60 * 1000);
        expect(times['12-03']?.online).toBe(totals['12-03']);
        expect(times['12-04']?.online).toBe(totals['12-04']);
        expect(times['12-04']?.firstHour).toBeCloseTo(8 + 44 / 60);
    });

    it('measures a night past midnight on from the day it belongs to', () => {
        const times = summariseTimeOnline(night, { mode: CALENDAR_MODE.MONTH, period: DECEMBER, dayStartHour: 4 });

        expect(times['12-03']?.firstHour).toBe(21);
        expect(times['12-03']?.lastHour).toBeCloseTo(24 + 21 / 60);
    });

    it('splits an item at 04:00 between the two days', () => {
        const totals = summariseOnline([online('2026-11-10 03:00', '2026-11-10 05:00')], {
            mode: CALENDAR_MODE.MONTH,
            period: NOVEMBER,
            dayStartHour: 4,
        });

        expect(totals).toEqual({ '11-09': HOUR_MS, '11-10': HOUR_MS });
    });

    it('leaves out the days outside the period, which are loaded for the night past its end', () => {
        const items = [
            online('2026-11-01 01:00', '2026-11-01 02:00'),
            online('2026-11-30 22:00', '2026-12-01 01:00'),
            online('2026-12-01 09:00', '2026-12-01 10:00'),
        ];
        const totals = summariseOnline(items, { mode: CALENDAR_MODE.MONTH, period: NOVEMBER, dayStartHour: 4 });

        // The night of 31 October is October's; the morning of 1 December is December's.
        expect(totals).toEqual({ '11-30': 3 * HOUR_MS });
        expect(getPeriodFigures(totals, {}).recorded).toBe(1);
    });

    it('adds up a year by month, the same way', () => {
        const year = periodOf(DateTime.fromFormat('2026-06-01', 'yyyy-MM-dd'), CALENDAR_MODE.YEAR);
        const items = [online('2026-10-31 23:00', '2026-11-01 01:00'), online('2027-01-01 01:00', '2027-01-01 02:00')];

        expect(summariseOnline(items, { mode: CALENDAR_MODE.YEAR, period: year, dayStartHour: 4 })).toEqual({
            '10': 2 * HOUR_MS,
            '12': HOUR_MS,
        });
    });

    it('counts calendar days from midnight when the day starts at 0', () => {
        const scope = { mode: CALENDAR_MODE.MONTH, period: DECEMBER, dayStartHour: 0 };
        const times = summariseTimeOnline(night, scope);

        expect(summariseOnline(night, scope)['12-04']).toBe(42 * 60 * 1000);
        expect(times['12-04']?.firstHour).toBe(0);
        expect(times['12-03']?.lastHour).toBeCloseTo(23 + 59 / 60);
    });

    it('ends a workday at the hour set for it', () => {
        const late = [online('2026-12-04 05:30', '2026-12-04 06:00')];
        const scope = (dayStartHour: number) => ({ mode: CALENDAR_MODE.MONTH, period: DECEMBER, dayStartHour });

        expect(Object.keys(summariseOnline(late, scope(4)))).toEqual(['12-04']);
        expect(Object.keys(summariseOnline(late, scope(6)))).toEqual(['12-03']);
    });

    it('adds up tasks and counts only online status items as online', () => {
        const tasks = [online('2026-11-10 09:00', '2026-11-10 10:30', 'Billing')];
        const status = [online('2026-11-10 09:00', '2026-11-10 10:00', 'IDLE')];

        expect(summariseLog(tasks, { mode: CALENDAR_MODE.MONTH, period: NOVEMBER, dayStartHour: 4 })).toEqual({
            '11-10': 1.5 * HOUR_MS,
        });
        expect(summariseOnline(status, { mode: CALENDAR_MODE.MONTH, period: NOVEMBER, dayStartHour: 4 })).toEqual({});
    });

    it('keeps the date of a day that has only a night past midnight', () => {
        const times = summariseTimeOnline([online('2026-11-11 01:00', '2026-11-11 02:00')], {
            mode: CALENDAR_MODE.MONTH,
            period: NOVEMBER,
            dayStartHour: 4,
        });

        expect(times['11-10']).toMatchObject({ day: at('2026-11-10 00:00'), firstHour: 25, lastHour: 26 });
    });
});

describe('the nights the clocks change', () => {
    const zone = Settings.defaultZone;
    beforeEach(() => {
        // In New York the clocks went forward at 02:00 on 8 March 2026 and back at 02:00 on 1 November 2026.
        Settings.defaultZone = 'America/New_York';
    });
    afterEach(() => {
        Settings.defaultZone = zone;
    });
    const MARCH = () => periodOf(DateTime.fromFormat('2026-03-15', 'yyyy-MM-dd'), CALENDAR_MODE.MONTH);

    it('splits an item at 04:00 on the clock the night the clocks go forward', () => {
        const scope = { mode: CALENDAR_MODE.MONTH, period: MARCH(), dayStartHour: 4 };
        const totals = summariseOnline([online('2026-03-08 03:30', '2026-03-08 05:30')], scope);

        expect(totals).toEqual({ '03-07': 0.5 * HOUR_MS, '03-08': 1.5 * HOUR_MS });
    });

    it('reads the first and last hours off the clock on a 23-hour and a 25-hour day', () => {
        const spring = summariseTimeOnline([online('2026-03-08 09:00', '2026-03-08 17:00')], {
            mode: CALENDAR_MODE.MONTH,
            period: MARCH(),
            dayStartHour: 4,
        });
        const autumn = summariseTimeOnline([online('2026-11-01 09:00', '2026-11-02 01:00')], {
            mode: CALENDAR_MODE.MONTH,
            period: periodOf(DateTime.fromFormat('2026-11-15', 'yyyy-MM-dd'), CALENDAR_MODE.MONTH),
            dayStartHour: 4,
        });

        expect(spring['03-08']).toMatchObject({ firstHour: 9, lastHour: 17 });
        expect(autumn['11-01']).toMatchObject({ firstHour: 9, lastHour: 25 });
    });
});

describe('getPeriodFigures', () => {
    const HOUR = 60 * 60 * 1000;

    it('adds up the period and finds its longest day', () => {
        const online = { '10-01': 7 * HOUR, '10-02': 9 * HOUR, '10-03': 0 };
        const tasks = { '10-01': 6 * HOUR, '10-02': 2 * HOUR };

        expect(getPeriodFigures(online, tasks, 8 * HOUR)).toEqual({
            recorded: 2,
            onlineTotal: 16 * HOUR,
            tasksTotal: 8 * HOUR,
            average: 8 * HOUR,
            longestKey: '10-02',
            longestMs: 9 * HOUR,
            reachedWorkday: 1,
        });
    });

    it('has nothing to report for an empty period', () => {
        expect(getPeriodFigures({}, {}, 8 * HOUR)).toEqual({
            recorded: 0,
            onlineTotal: 0,
            tasksTotal: 0,
            average: 0,
            longestKey: null,
            longestMs: 0,
            reachedWorkday: 0,
        });
    });

    it('counts no day against a workday length that is not set', () => {
        expect(getPeriodFigures({ '10-01': 9 * HOUR }, {}).reachedWorkday).toBe(0);
    });
});

describe('sumSummary', () => {
    it('adds up the given keys and skips days without a figure', () => {
        expect(sumSummary({ '10-06': 100, '10-07': 250, '10-13': 999 }, ['10-06', '10-07', '10-08'])).toBe(350);
    });
});

describe('periodKeyLabel', () => {
    it('names a day key and a month key', () => {
        expect(periodKeyLabel('10-09', 2025)).toBe('Thu 9 Oct');
        expect(periodKeyLabel('10', 2025)).toBe('October');
    });

    it('reads the key by its shape, whichever view is showing', () => {
        // Right after switching to the year view the summaries still hold day keys.
        expect(periodKeyLabel('10-09', 2025)).not.toBeUndefined();
        expect(periodKeyLabel('not a key', 2025)).toBeUndefined();
        expect(periodKeyLabel('13', 2025)).toBeUndefined();
    });
});
