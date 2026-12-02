import { describe, expect, it } from 'vitest';
import { dayKey, entryDay, moveDay, pageToShow, toWeeks, weekdayNames } from './gridKeys';

// October 2025 starts on a Wednesday and ends on a Friday. Months are counted from 0 in a Date.
const day = (year: number, month: number, date: number) => new Date(year, month - 1, date);
const MONDAY = 1;
const SUNDAY = 0;
const never = () => false;
// The maximum date is a moment in a day: that day can still be chosen, the next cannot.
const afterMax = (date: Date) => date > new Date(2025, 9, 24, 14, 30);

const move = (from: Date, key: string, isDisabled: (date: Date) => boolean = never, firstDayOfWeek = MONDAY) => {
    const target = moveDay({ from, key, firstDayOfWeek: firstDayOfWeek === SUNDAY ? SUNDAY : MONDAY, isDisabled });
    return target ? dayKey(target) : null;
};

describe('dayKey', () => {
    it('names a day by its local date, whatever the time', () => {
        expect(dayKey(new Date(2025, 9, 24, 23, 59))).toBe('2025-10-24');
        expect(dayKey(day(2025, 1, 5))).toBe('2025-01-05');
    });
});

describe('weekdayNames', () => {
    it('lists the full names from the first day of the week', () => {
        expect(weekdayNames(MONDAY)).toEqual([
            'Monday',
            'Tuesday',
            'Wednesday',
            'Thursday',
            'Friday',
            'Saturday',
            'Sunday',
        ]);
        expect(weekdayNames(SUNDAY)[0]).toBe('Sunday');
        expect(weekdayNames(SUNDAY)[6]).toBe('Saturday');
    });
});

describe('toWeeks', () => {
    // The shape the date library gives for October 2025 with weeks from Monday: two blanks, then 31 days.
    const october = [0, 1, ...Array.from({ length: 31 }, (_, index) => ({ date: day(2025, 10, index + 1) }))];

    it('cuts the month into whole weeks of seven cells', () => {
        const weeks = toWeeks(october);
        expect(weeks).toHaveLength(5);
        expect(weeks.every((week) => week.length === 7)).toBe(true);
    });

    it('makes the blanks before the 1st and after the last day null', () => {
        const weeks = toWeeks(october);
        expect(weeks[0].slice(0, 2)).toEqual([null, null]);
        expect(weeks[0][2]?.date).toEqual(day(2025, 10, 1));
        expect(weeks[4][4]?.date).toEqual(day(2025, 10, 31));
        expect(weeks[4].slice(5)).toEqual([null, null]);
    });

    it('adds nothing to a month that fills its weeks', () => {
        // February 2021 runs from a Monday to a Sunday.
        const february = Array.from({ length: 28 }, (_, index) => ({ date: day(2021, 2, index + 1) }));
        const weeks = toWeeks(february);
        expect(weeks).toHaveLength(4);
        expect(weeks.flat()).toEqual(february);
    });
});

describe('moveDay', () => {
    const from = day(2025, 10, 15);

    it('moves a day with the left and right arrows', () => {
        expect(move(from, 'ArrowLeft')).toBe('2025-10-14');
        expect(move(from, 'ArrowRight')).toBe('2025-10-16');
    });

    it('moves a week with the up and down arrows', () => {
        expect(move(from, 'ArrowUp')).toBe('2025-10-08');
        expect(move(from, 'ArrowDown')).toBe('2025-10-22');
    });

    it('goes to the start and end of the week with Home and End', () => {
        expect(move(from, 'Home')).toBe('2025-10-13');
        expect(move(from, 'End')).toBe('2025-10-19');
        expect(move(from, 'Home', never, SUNDAY)).toBe('2025-10-12');
        expect(move(from, 'End', never, SUNDAY)).toBe('2025-10-18');
    });

    it('stays put with Home on the first day of the week', () => {
        expect(move(day(2025, 10, 13), 'Home')).toBe('2025-10-13');
    });

    it('moves a month with Page Up and Page Down', () => {
        expect(move(from, 'PageUp')).toBe('2025-09-15');
        expect(move(from, 'PageDown')).toBe('2025-11-15');
    });

    it('ends a month move on the last day of a shorter month', () => {
        expect(move(day(2025, 10, 31), 'PageDown')).toBe('2025-11-30');
        expect(move(day(2025, 3, 31), 'PageUp')).toBe('2025-02-28');
    });

    it('crosses into the neighbouring month and year', () => {
        expect(move(day(2025, 10, 31), 'ArrowRight')).toBe('2025-11-01');
        expect(move(day(2025, 10, 1), 'ArrowLeft')).toBe('2025-09-30');
        expect(move(day(2025, 10, 28), 'ArrowDown')).toBe('2025-11-04');
        expect(move(day(2025, 12, 31), 'ArrowRight')).toBe('2026-01-01');
        expect(move(day(2025, 10, 1), 'Home')).toBe('2025-09-29');
    });

    it('keeps the day of the week across a change of the clocks', () => {
        // In Tallinn the clocks go back on 26 October 2025 and forward on 30 March 2025.
        expect(move(day(2025, 10, 25), 'ArrowRight')).toBe('2025-10-26');
        expect(move(day(2025, 10, 26), 'ArrowRight')).toBe('2025-10-27');
        expect(move(day(2025, 3, 24), 'ArrowDown')).toBe('2025-03-31');
    });

    it('returns null for a key that does not move the focus', () => {
        expect(move(from, 'Enter')).toBeNull();
        expect(move(from, 'a')).toBeNull();
        expect(move(from, 'Tab')).toBeNull();
    });

    describe('with days after a maximum date that cannot be chosen', () => {
        it('does not move onto a day that cannot be chosen', () => {
            expect(move(day(2025, 10, 24), 'ArrowRight', afterMax)).toBe('2025-10-24');
        });

        it('stops at the last day that can be chosen', () => {
            expect(move(day(2025, 10, 20), 'ArrowDown', afterMax)).toBe('2025-10-24');
            expect(move(day(2025, 10, 22), 'End', afterMax)).toBe('2025-10-24');
            expect(move(day(2025, 10, 3), 'PageDown', afterMax)).toBe('2025-10-24');
        });

        it('moves freely among the days that can be chosen', () => {
            expect(move(day(2025, 10, 24), 'ArrowLeft', afterMax)).toBe('2025-10-23');
            expect(move(day(2025, 10, 24), 'PageUp', afterMax)).toBe('2025-09-24');
        });
    });

    it('stops at the first day that can be chosen when earlier days cannot', () => {
        const beforeMin = (date: Date) => date < day(2025, 10, 10);
        expect(move(day(2025, 10, 15), 'ArrowUp', beforeMin)).toBe('2025-10-10');
        expect(move(day(2025, 10, 10), 'ArrowLeft', beforeMin)).toBe('2025-10-10');
    });
});

describe('entryDay', () => {
    const october = Array.from({ length: 31 }, (_, index) => day(2025, 10, index + 1));
    const entry = (preferred: (Date | null)[], isDisabled: (date: Date) => boolean = never) => {
        const found = entryDay({ days: october, preferred, isDisabled });
        return found ? dayKey(found) : null;
    };

    it('is the first preferred day that is in the month', () => {
        expect(entry([day(2025, 10, 7), day(2025, 10, 24)])).toBe('2025-10-07');
        expect(entry([null, day(2025, 10, 24), day(2025, 10, 9)])).toBe('2025-10-24');
    });

    it('skips a preferred day of another month', () => {
        expect(entry([day(2025, 11, 7), day(2025, 10, 24)])).toBe('2025-10-24');
    });

    it('is the first day of the month when no preferred day is in it', () => {
        expect(entry([null, day(2025, 11, 7)])).toBe('2025-10-01');
    });

    it('skips days that cannot be chosen', () => {
        const afterTheTenth = (date: Date) => date > day(2025, 10, 10);
        expect(entry([day(2025, 10, 24), day(2025, 10, 9)], afterTheTenth)).toBe('2025-10-09');
        expect(entry([], (date) => date < day(2025, 10, 10))).toBe('2025-10-10');
    });

    it('is null when no day of the month can be chosen', () => {
        expect(entry([day(2025, 10, 24)], () => true)).toBeNull();
    });
});

describe('pageToShow', () => {
    const shown = [
        { year: 2025, month: 9 },
        { year: 2025, month: 10 },
    ];

    it('is null for a day in a month on show', () => {
        expect(pageToShow(day(2025, 10, 1), shown)).toBeNull();
        expect(pageToShow(day(2025, 11, 30), shown)).toBeNull();
    });

    it('turns back for a day before the first month and forward for one after the last', () => {
        expect(pageToShow(day(2025, 9, 30), shown)).toBe('previous');
        expect(pageToShow(day(2025, 12, 1), shown)).toBe('next');
    });

    it('compares across years', () => {
        const december = [{ year: 2025, month: 11 }];
        expect(pageToShow(day(2026, 1, 1), december)).toBe('next');
        expect(pageToShow(day(2024, 12, 31), december)).toBe('previous');
        expect(pageToShow(day(2025, 12, 31), december)).toBeNull();
    });

    it('is null with no month on show', () => {
        expect(pageToShow(day(2025, 10, 1), [])).toBeNull();
    });
});
