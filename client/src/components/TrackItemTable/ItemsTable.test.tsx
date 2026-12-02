import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ITrackItem } from '../../@types/ITrackItem';
import { Provider } from '../ui/provider';
import { ItemsTable } from './ItemsTable';

// The table reads its own width to choose between the wide and the narrow layout. There is no layout here, so
// a test sets the width; with none set the table is wide.
const measured = vi.hoisted((): { width?: number } => ({}));
vi.mock('@uidotdev/usehooks', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@uidotdev/usehooks')>()),
    useMeasure: () => [() => {}, { width: measured.width }],
}));

const at = (time: string) => new Date(`2025-10-24T${time}`).getTime();
const RANGE: [number, number] = [at('15:40:00'), at('17:40:00')];

const CUT: ITrackItem = {
    id: 1,
    app: 'Editor',
    title: 'notes.md',
    taskName: 'AppTrackItem',
    beginDate: at('15:28:52'),
    endDate: at('15:51:24'),
};
const WHOLE: ITrackItem = { ...CUT, id: 2, title: 'plan.md', beginDate: at('16:00:00'), endDate: at('16:05:00') };

const renderTable = (isNarrowed: boolean) =>
    render(
        <Provider>
            <ItemsTable
                data={[CUT, WHOLE]}
                isOneDay
                isSearchTable={false}
                sumTotal={0}
                manualSortBy={false}
                listedRange={{ label: '15:40–17:40', isNarrowed }}
                countedDuration={(item) => Math.min(item.endDate, RANGE[1]) - Math.max(item.beginDate, RANGE[0])}
            />
        </Provider>,
    );

describe('ItemsTable duration column', () => {
    beforeEach(() => {
        vi.stubGlobal('electronBridge', {
            configGet: vi.fn(),
            configSet: vi.fn(),
            invokeIpc: vi.fn().mockResolvedValue({}),
            sendIpc: vi.fn(),
            onIpc: vi.fn(),
            removeListenerIpc: vi.fn(),
        });
    });

    it('shows the part of a cut item inside the range, and names the range and the full length', () => {
        renderTable(true);

        const cut = screen.getByLabelText('11m 24s inside 15:40–17:40, 22m 32s in total');
        // The full length follows the part, to be read; a mark in its place was not understood.
        expect(cut).toHaveTextContent(/^11m 24s ?of 22m 32s$/);
        // An item inside the range has its length and nothing else.
        expect(screen.getByRole('cell', { name: '5m' })).toBeInTheDocument();
    });

    it('heads the column "Duration in range" while the range is narrower than what is loaded', () => {
        renderTable(true);

        expect(screen.getByRole('button', { name: 'Duration in range' })).toHaveAttribute(
            'title',
            'Sort by duration in range',
        );
    });

    it('heads the column "Duration" when the range is everything that is loaded', () => {
        renderTable(false);

        expect(screen.getByRole('button', { name: 'Duration' })).toHaveAttribute('title', 'Sort by duration');
    });
});

const COLUMN_NAMES = ['App', 'Title', 'Begin', 'End', 'Duration'];
const columnNames = () => screen.queryAllByRole('columnheader').map((heading) => heading.textContent);

const renderWithActions = (isOneDay = true) =>
    render(
        <Provider>
            <ItemsTable
                data={[CUT, WHOLE]}
                isOneDay={isOneDay}
                isSearchTable={false}
                sumTotal={0}
                manualSortBy={false}
                renderSelectionActions={(ticked) => <button type="button">Delete {ticked.length}</button>}
            />
        </Provider>,
    );

describe('ItemsTable with rows ticked', () => {
    afterEach(() => {
        measured.width = undefined;
    });

    it('names the columns and shows no bar while nothing is ticked', () => {
        renderWithActions();

        // The first heading holds the tick box and no text.
        expect(columnNames()).toEqual(['', ...COLUMN_NAMES]);
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument();
    });

    it('shows the count, Clear and the actions, and keeps the column names with their sort buttons', () => {
        renderWithActions();

        fireEvent.click(screen.getByRole('checkbox', { name: /^Select Editor, notes\.md/ }));

        const bar = screen.getByRole('group', { name: 'Actions for the selected rows' });
        const count = within(bar).getByRole('status');
        expect(count).toHaveTextContent(/^1 selected$/);
        expect(count).toHaveAttribute('data-selection-count');
        expect(within(bar).getByRole('button', { name: 'Clear' })).toBeInTheDocument();
        expect(within(bar).getByRole('button', { name: 'Delete 1' })).toBeInTheDocument();

        // The bar is outside the table, and the heading row is as it was.
        expect(bar.closest('table')).toBeNull();
        expect(columnNames()).toEqual(['', ...COLUMN_NAMES]);
        expect(screen.getByRole('button', { name: 'Title' })).toHaveAttribute('title', 'Sort by title');
    });

    it('sorts by a column while rows are ticked, and keeps them ticked', () => {
        renderWithActions();
        fireEvent.click(screen.getByRole('checkbox', { name: 'Select all rows' }));

        fireEvent.click(screen.getByRole('button', { name: 'Title' }));

        expect(screen.getByRole('columnheader', { name: 'Title' })).toHaveAttribute('aria-sort', 'ascending');
        expect(screen.getByRole('status')).toHaveTextContent(/^2 selected$/);
    });

    it('keeps the column widths when rows are ticked', () => {
        measured.width = 1000;
        const { container } = renderWithActions();
        const widths = () => Array.from(container.querySelectorAll('col')).map((column) => column.style.width);
        const before = widths();
        // One for the tick box, at its set width, and one for each named column.
        expect(before).toHaveLength(COLUMN_NAMES.length + 1);
        expect(before[0]).toBe('44px');

        fireEvent.click(screen.getByRole('checkbox', { name: 'Select all rows' }));

        expect(widths()).toEqual(before);
    });

    it('keeps the two headings of the narrow table, where the name has no column of its own', () => {
        measured.width = 600;
        renderWithActions();
        expect(columnNames()).toEqual(['', 'TitleApp', 'Time', 'Duration']);

        fireEvent.click(screen.getByRole('checkbox', { name: 'Select all rows' }));

        expect(screen.getByRole('group', { name: 'Actions for the selected rows' })).toBeInTheDocument();
        expect(columnNames()).toEqual(['', 'TitleApp', 'Time', 'Duration']);
    });

    it('counts every ticked row', () => {
        renderWithActions();

        fireEvent.click(screen.getByRole('checkbox', { name: 'Select all rows' }));

        expect(screen.getByRole('status')).toHaveTextContent(/^2 selected$/);
        expect(screen.getByRole('button', { name: 'Delete 2' })).toBeInTheDocument();
    });

    it('unticks every row on Clear and moves focus to the tick box for all rows', () => {
        renderWithActions();
        fireEvent.click(screen.getByRole('checkbox', { name: 'Select all rows' }));

        fireEvent.click(screen.getByRole('button', { name: 'Clear' }));

        for (const box of screen.getAllByRole('checkbox')) {
            expect(box).not.toBeChecked();
        }
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
        expect(screen.getByRole('checkbox', { name: 'Select all rows' })).toHaveFocus();
        expect(columnNames()).toEqual(['', ...COLUMN_NAMES]);
    });
});

describe('ItemsTable begin and end columns', () => {
    it('prints the whole time and sets the seconds apart', () => {
        renderWithActions();

        const begin = screen.getByRole('cell', { name: '15:28:52' });
        // One text for tests, scripts and copying; only the seconds are in an element of their own.
        expect(begin).toHaveTextContent(/^15:28:52$/);
        expect(begin.querySelector('span')).toHaveTextContent(/^:52$/);
        expect(screen.getByRole('cell', { name: '15:51:24' }).querySelector('span')).toHaveTextContent(/^:24$/);
    });

    it('does the same after a date, in a table over several days', () => {
        renderWithActions(false);

        const year = new Date().getFullYear() === 2025 ? '' : ' 2025';
        const begin = screen.getByRole('cell', { name: `24 Oct${year}, 15:28:52` });
        expect(begin.querySelector('span')).toHaveTextContent(/^:52$/);
        // The end is on the same day and has the time alone.
        expect(screen.getByRole('cell', { name: '15:51:24' }).querySelector('span')).toHaveTextContent(/^:24$/);
    });
});
