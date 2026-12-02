import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ITrackItem } from '../../@types/ITrackItem';
import { Provider } from '../ui/provider';
import { ItemsTable } from './ItemsTable';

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
