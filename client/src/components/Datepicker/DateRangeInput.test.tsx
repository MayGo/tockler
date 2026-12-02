import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Provider } from '../ui/provider';
import { DateRangeInput } from './DateRangeInput';

// Days 1 to 20 of every month have time recorded.
vi.mock('../../services/recordedDays', () => ({
    useRecordedDays: () => new Set(Array.from({ length: 20 }, (_, index) => index + 1)),
}));

// Friday. The calendar opens on September and October 2025, and no later day can be chosen.
const NOW = new Date(2025, 9, 24, 12, 0);

const mediaQuery = (matches: boolean) => (query: string) => ({
    matches,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
});

const renderInput = (props: Partial<Parameters<typeof DateRangeInput>[0]> = {}) => {
    const onDatesChange = vi.fn();
    render(
        <Provider>
            <button type="button">Before</button>
            <DateRangeInput
                startDate={new Date(2025, 9, 24)}
                endDate={new Date(2025, 9, 24, 23, 59)}
                maxBookingDate={NOW}
                onDatesChange={onDatesChange}
                {...props}
            />
        </Provider>,
    );
    return { onDatesChange };
};

const field = () => screen.getByRole('combobox', { name: 'Date' });
const dayButton = (name: RegExp) => screen.getByRole('button', { name });
const focused = () => document.activeElement?.getAttribute('aria-label');
const press = (key: string) => {
    const target = document.activeElement;
    if (!target) {
        throw new Error('Nothing has the focus');
    }
    fireEvent.keyDown(target, { key });
};
const open = () => {
    act(() => field().focus());
    return screen.getByRole('dialog');
};
const tabStops = (grid: HTMLElement) =>
    within(grid)
        .getAllByRole('button')
        .filter((button) => button.tabIndex === 0)
        .map((button) => button.getAttribute('aria-label'));

describe('DateRangeInput calendar', () => {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(NOW);
        // A wide window: two months side by side.
        vi.mocked(window.matchMedia).mockImplementation(mediaQuery(true));
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.mocked(window.matchMedia).mockImplementation(mediaQuery(false));
    });

    it('is a dialog named by its heading', () => {
        renderInput();

        const dialog = open();

        expect(dialog).toHaveAccessibleName('Go to a day');
        expect(within(dialog).getByRole('heading', { level: 2, name: 'Go to a day' })).toBeInTheDocument();
        expect(field()).toHaveAttribute('aria-expanded', 'true');
    });

    it('names the calendar for a range, which has no heading', () => {
        renderInput({ endDate: new Date(2025, 9, 20), startDate: new Date(2025, 9, 14) });

        act(() => screen.getByRole('combobox', { name: 'Start date' }).focus());

        expect(screen.getByRole('dialog')).toHaveAccessibleName('Choose several days');
    });

    it('shows each month as a grid named by the month, with weekday column headers', () => {
        renderInput();
        open();

        const grids = screen.getAllByRole('grid');
        expect(grids.map((grid) => grid.getAttribute('aria-labelledby'))).toHaveLength(2);
        expect(grids[0]).toHaveAccessibleName('September 2025');
        expect(grids[1]).toHaveAccessibleName('October 2025');

        const headers = within(grids[1]).getAllByRole('columnheader');
        expect(headers.map((header) => header.getAttribute('aria-label'))).toEqual([
            'Monday',
            'Tuesday',
            'Wednesday',
            'Thursday',
            'Friday',
            'Saturday',
            'Sunday',
        ]);
        expect(headers[0]).toHaveTextContent('Mo');
    });

    it('lays the days out in rows of seven cells, blanks included', () => {
        renderInput();
        open();

        const october = screen.getAllByRole('grid')[1];
        const [headerRow, ...weeks] = within(october).getAllByRole('row');
        expect(within(headerRow).getAllByRole('columnheader')).toHaveLength(7);
        // October 2025 runs from a Wednesday to a Friday: five weeks.
        expect(weeks).toHaveLength(5);
        weeks.forEach((week) => expect(within(week).getAllByRole('gridcell')).toHaveLength(7));
        expect(within(weeks[0]).getAllByRole('button')).toHaveLength(5);
    });

    it('marks the selected day and today, and names each day by its full date and what was recorded', () => {
        renderInput();
        open();

        const selected = screen.getByRole('gridcell', { selected: true });
        const today = within(selected).getByRole('button');
        expect(today).toHaveAccessibleName('Friday, 24 October 2025, nothing recorded');
        expect(today).toHaveAttribute('aria-current', 'date');
        expect(dayButton(/^Monday, 20 October 2025/)).toHaveAccessibleName('Monday, 20 October 2025, time recorded');
        expect(dayButton(/^Monday, 20 October 2025/)).not.toHaveAttribute('aria-current');
    });

    it('selects every day of a range', () => {
        renderInput({ startDate: new Date(2025, 9, 14), endDate: new Date(2025, 9, 16, 23, 59) });
        act(() => screen.getByRole('combobox', { name: 'Start date' }).focus());

        const selected = screen.getAllByRole('gridcell', { selected: true });

        expect(selected.map((cell) => within(cell).getByRole('button').getAttribute('data-day'))).toEqual([
            '2025-10-14',
            '2025-10-15',
            '2025-10-16',
        ]);
    });

    it('gives each grid one tab stop: the selected day, or the first day of a month without one', () => {
        renderInput();
        open();

        const [september, october] = screen.getAllByRole('grid');

        expect(tabStops(october)).toEqual(['Friday, 24 October 2025, nothing recorded']);
        expect(tabStops(september)).toEqual(['Monday, 1 September 2025, time recorded']);
    });

    it('lets Tab in at today when nothing in the month is selected', () => {
        renderInput({ startDate: new Date(2025, 7, 5), endDate: new Date(2025, 7, 5, 23, 59) });
        open();
        // The arrow turns both months at once: from August and September to October and November.
        fireEvent.click(screen.getByRole('button', { name: 'Next month' }));

        const october = screen.getByRole('grid', { name: 'October 2025' });

        expect(tabStops(october)).toEqual(['Friday, 24 October 2025, nothing recorded']);
    });

    it('does not let the focus onto days after the maximum date', () => {
        renderInput();
        open();

        expect(dayButton(/^Saturday, 25 October 2025/)).toBeDisabled();
        act(() => dayButton(/^Friday, 24 October 2025/).focus());
        press('ArrowRight');
        expect(focused()).toMatch(/^Friday, 24 October 2025/);
        press('ArrowDown');
        expect(focused()).toMatch(/^Friday, 24 October 2025/);
    });

    it('moves the focus with the arrow keys, Home, End, Page Up and Page Down', () => {
        renderInput();
        open();
        act(() => dayButton(/^Friday, 24 October 2025/).focus());

        press('ArrowLeft');
        expect(focused()).toMatch(/^Thursday, 23 October 2025/);
        press('ArrowUp');
        expect(focused()).toMatch(/^Thursday, 16 October 2025/);
        press('Home');
        expect(focused()).toMatch(/^Monday, 13 October 2025/);
        press('End');
        expect(focused()).toMatch(/^Sunday, 19 October 2025/);
        press('ArrowDown');
        // The week below ends after the maximum date: the focus stops on the last day that can be chosen.
        expect(focused()).toMatch(/^Friday, 24 October 2025/);
        press('PageUp');
        expect(focused()).toMatch(/^Wednesday, 24 September 2025/);
        press('PageDown');
        expect(focused()).toMatch(/^Friday, 24 October 2025/);
    });

    it('keeps one tab stop in the grid, on the day the focus moved to', () => {
        renderInput();
        open();
        act(() => dayButton(/^Friday, 24 October 2025/).focus());

        press('ArrowLeft');

        expect(tabStops(screen.getByRole('grid', { name: 'October 2025' }))).toEqual([
            'Thursday, 23 October 2025, nothing recorded',
        ]);
    });

    it('moves into the month beside it when that month is on show', () => {
        renderInput();
        open();
        act(() => dayButton(/^Wednesday, 1 October 2025/).focus());

        press('ArrowLeft');

        expect(focused()).toMatch(/^Tuesday, 30 September 2025/);
        expect(screen.getAllByRole('grid').map((grid) => grid.getAttribute('aria-labelledby'))).toHaveLength(2);
        expect(screen.getByRole('grid', { name: 'October 2025' })).toBeInTheDocument();
    });

    it('turns the calendar when the focus moves past the months on show', () => {
        renderInput();
        open();
        act(() => dayButton(/^Monday, 1 September 2025/).focus());

        press('ArrowLeft');

        expect(focused()).toMatch(/^Sunday, 31 August 2025/);
        expect(screen.getByRole('grid', { name: 'August 2025' })).toBeInTheDocument();
        expect(screen.getByRole('grid', { name: 'September 2025' })).toBeInTheDocument();
        expect(screen.queryByRole('grid', { name: 'October 2025' })).not.toBeInTheDocument();

        press('PageUp');
        expect(focused()).toMatch(/^Thursday, 31 July 2025/);
        expect(screen.getByRole('grid', { name: 'July 2025' })).toBeInTheDocument();
    });

    it('closes on Escape and puts the focus back on the field without opening again', () => {
        renderInput();
        open();
        act(() => dayButton(/^Friday, 24 October 2025/).focus());

        press('Escape');

        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(document.activeElement).toBe(field());
        expect(field()).toHaveAttribute('aria-expanded', 'false');
    });

    it('closes on Escape with the focus still in the field', () => {
        renderInput();
        open();

        press('Escape');

        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(document.activeElement).toBe(field());
    });

    it('opens again from the field with a click, and with the arrow down key into the days', () => {
        renderInput();
        open();
        press('Escape');

        fireEvent.click(field());
        expect(screen.getByRole('dialog')).toBeInTheDocument();
        expect(document.activeElement).toBe(field());

        press('Escape');
        press('ArrowDown');
        expect(screen.getByRole('dialog')).toBeInTheDocument();
        expect(focused()).toMatch(/^Friday, 24 October 2025/);
    });

    it('takes the keyboard from the field into the open calendar with Enter', () => {
        renderInput();
        open();

        press('Enter');

        expect(focused()).toMatch(/^Friday, 24 October 2025/);
    });

    it('chooses a day, closes and puts the focus back on the field', () => {
        const { onDatesChange } = renderInput();
        open();
        const day = dayButton(/^Thursday, 23 October 2025/);
        act(() => day.focus());

        fireEvent.click(day);

        expect(onDatesChange).toHaveBeenCalledTimes(1);
        expect(onDatesChange.mock.calls[0][0].startDate).toEqual(new Date(2025, 9, 23));
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(document.activeElement).toBe(field());
    });

    it('closes on a click outside and leaves the focus where the click put it', () => {
        renderInput();
        open();
        const outside = screen.getByRole('button', { name: 'Before' });

        act(() => outside.focus());
        fireEvent.click(outside);

        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(document.activeElement).toBe(outside);
    });

    it('keeps the key for recorded days and the button for a range', () => {
        renderInput();
        const dialog = open();

        expect(within(dialog).getByText('Time recorded')).toBeInTheDocument();
        expect(within(dialog).getByRole('button', { name: 'Choose several days' })).toBeInTheDocument();
        expect(within(dialog).getByRole('button', { name: 'Close calendar' })).toBeInTheDocument();
    });
});
