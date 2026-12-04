import { vi } from 'vitest';

// The page asks for "now" and for the bridge to the main process as it is imported, so both are set before
// that: a Friday late in October, with the month and the year still under way.
const { invokeIpc } = vi.hoisted(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2025-10-24T15:30:00'));

    const invoke = vi.fn();
    vi.stubGlobal('electronBridge', {
        configGet: vi.fn(),
        configSet: vi.fn(),
        invokeIpc: invoke,
        sendIpc: vi.fn(),
        onIpc: vi.fn(),
        removeListenerIpc: vi.fn(),
    });
    return { invokeIpc: invoke };
});

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { StoreProvider } from 'easy-peasy';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { Provider } from '../ui/provider';
import { SummaryPage } from '../../routes/SummaryPage';
import { mainStore } from '../../store/mainStore';

const at = (time: string) => new Date(time).getTime();
const online = (day: string, from: string, to: string) => ({
    app: 'ONLINE',
    taskName: 'StatusTrackItem',
    beginDate: at(`${day}T${from}`),
    endDate: at(`${day}T${to}`),
});
const task = (day: string, from: string, to: string) => ({
    app: 'Planning',
    taskName: 'LogTrackItem',
    beginDate: at(`${day}T${from}`),
    endDate: at(`${day}T${to}`),
});

const ITEMS = [
    // September: two days of eight hours in its first 24 days, and one after them.
    online('2025-09-01', '09:00', '17:00'),
    online('2025-09-02', '09:00', '17:00'),
    online('2025-09-29', '09:00', '17:00'),
    task('2025-09-02', '10:00', '12:00'),
    // October: three days of eight and a half hours.
    online('2025-10-01', '08:30', '17:00'),
    online('2025-10-02', '08:30', '17:00'),
    online('2025-10-03', '08:30', '17:00'),
    task('2025-10-01', '10:00', '12:00'),
];

const GROUP = { app: 'Slack', title: null, color: '#b9488f', lastEndDate: at('2025-10-03T17:00'), count: 3 };

interface ItemsQuery {
    from: number;
    to: number;
    taskName: string;
}

const answer = (channel: string, query: ItemsQuery) => {
    if (channel === 'findAllDayItems') {
        // As the database answers: the items of one kind that end within the range.
        return Promise.resolve(
            ITEMS.filter(
                (item) => item.taskName === query.taskName && item.endDate >= query.from && item.endDate <= query.to,
            ),
        );
    }
    if (channel === 'groupItems') {
        return Promise.resolve({ groups: [{ ...GROUP, duration: 3 * 60 * 60 * 1000 }], groupCount: 1 });
    }
    return Promise.resolve({});
};

/** Where the router stands and what it was handed, so a test can see where a row leads. */
const LocationProbe = () => {
    const { pathname, state } = useLocation();
    return (
        <output data-testid="location" data-state={JSON.stringify(state)}>
            {pathname}
        </output>
    );
};

const renderSummaryPage = () =>
    render(
        <Provider>
            <MemoryRouter>
                <StoreProvider store={mainStore}>
                    <SummaryPage />
                    <LocationProbe />
                </StoreProvider>
            </MemoryRouter>
        </Provider>,
    );

/** One figure above the calendar: its label, its value with its detail, and the comparison under them. */
const figure = (label: string) => {
    const figures = within(screen.getByLabelText('Figures for October 2025'));
    return figures.getByText(label).parentElement;
};

describe('SummaryPage', () => {
    beforeEach(() => {
        invokeIpc.mockReset();
        invokeIpc.mockImplementation(answer);
    });

    afterAll(() => {
        vi.useRealTimers();
    });

    it('compares the month under way with the same days of the month before', async () => {
        renderSummaryPage();

        await waitFor(() => expect(figure('Online')).toHaveTextContent('25h 30m'));
        // 25h 30m against the 16h of 1 to 24 September. The day recorded after the 24th is left out.
        await waitFor(() => expect(figure('Online')).toHaveTextContent('Up 9h 30m vs 1–24 Sep'));
        // 8h 30m a day against 8h a day.
        expect(figure('Daily average')).toHaveTextContent('Up 30m vs 1–24 Sep');
        expect(figure('Tasks')).toHaveTextContent('Same as 1–24 Sep');
    });

    it("writes what a value is measured against on the value's own line", async () => {
        renderSummaryPage();

        await waitFor(() => expect(figure('Daily average')).toHaveTextContent('8h 30m of 8h'));
        expect(figure('Longest day')).toHaveTextContent('8h 30m Wed 1 Oct');
        expect(figure('Days of 8 hours or more')).toHaveTextContent('3 of 3');
        // Value and detail are one description, and the comparison is the only other one.
        expect(figure('Daily average')?.querySelectorAll('dd')).toHaveLength(2);
        expect(figure('Longest day')?.querySelectorAll('dd')).toHaveLength(1);
    });

    it('puts an arrow before a comparison that went up or down, and none before one that stayed', async () => {
        renderSummaryPage();

        await waitFor(() => expect(figure('Online')).toHaveTextContent('Up 9h 30m vs 1–24 Sep'));
        // A word for screen readers says the direction, so the arrow is hidden from them.
        expect(figure('Online')?.querySelectorAll('svg[aria-hidden="true"]')).toHaveLength(1);
        expect(figure('Daily average')?.querySelectorAll('svg[aria-hidden="true"]')).toHaveLength(1);
        expect(figure('Tasks')).toHaveTextContent('Same as 1–24 Sep');
        expect(figure('Tasks')?.querySelector('svg')).toBeNull();
    });

    it('writes no comparison under the figures that are not durations', async () => {
        renderSummaryPage();

        await waitFor(() => expect(figure('Online')).toHaveTextContent('vs 1–24 Sep'));
        expect(figure('Days recorded')).toHaveTextContent(/^Days recorded3$/);
        expect(figure('Longest day')).not.toHaveTextContent('vs');
        expect(figure('Days of 8 hours or more')).not.toHaveTextContent('vs');
    });

    it('asks for the same part of the month before, with the night after its last day', async () => {
        renderSummaryPage();

        await waitFor(() =>
            expect(invokeIpc).toHaveBeenCalledWith('findAllDayItems', {
                from: at('2025-09-01T00:00:00.000'),
                to: at('2025-09-25T23:59:59.999'),
                taskName: 'StatusTrackItem',
            }),
        );
    });

    it('names the band of usual hours in the key of the second chart', async () => {
        renderSummaryPage();

        expect(await screen.findByText('Usual hours 08:30–17:00')).toBeInTheDocument();
    });

    it('draws the band first in its chart, so the grid lines and the bars lie over it', async () => {
        const { container } = renderSummaryPage();

        await screen.findByText('Usual hours 08:30–17:00');
        const band = container.querySelector('rect[fill="var(--chakra-colors-bg-muted)"]');
        const chart = band?.closest('svg');
        // Everything else drawn in the chart comes after the band in the document, and so is painted over it.
        const drawn = [...(chart?.querySelectorAll('rect, path, line') ?? [])];
        expect(band).not.toBeNull();
        expect(drawn[0]).toBe(band);
        expect(drawn.length).toBeGreaterThan(1);
        expect(chart).toHaveAccessibleName(
            'First and last time online per day, as bars. A band behind the bars marks your usual hours, 08:30 to 17:00. The calendar above gives the times for each day.',
        );
    });

    it('makes each row of the two lists one control that shows its items', async () => {
        renderSummaryPage();

        await waitFor(() => expect(screen.getAllByRole('button', { name: 'Show items for Slack' })).toHaveLength(2));
        const apps = within(screen.getByRole('region', { name: 'Most used apps' }));
        // One control per row, and no words repeated down the list.
        expect(apps.getAllByRole('button', { name: /^Show items/ })).toHaveLength(1);
        expect(apps.queryByText('Show items')).not.toBeInTheDocument();
    });

    it("opens the row's items in Search from anywhere in the row, once", async () => {
        renderSummaryPage();

        const apps = within(await screen.findByRole('region', { name: 'Most used apps' }));
        // The time is not part of the button: the row itself takes the click.
        fireEvent.click(await apps.findByText('3h 0m'));

        expect(screen.getByTestId('location')).toHaveTextContent('/app/search');
        expect(JSON.parse(screen.getByTestId('location').dataset.state ?? 'null')).toMatchObject({
            restoreSearch: { searchText: 'Slack', taskName: 'AppTrackItem' },
        });
    });

    it("opens the row's items from its button, as the keyboard does", async () => {
        renderSummaryPage();

        const tasks = within(await screen.findByRole('region', { name: 'Tasks with the most time' }));
        fireEvent.click(await tasks.findByRole('button', { name: 'Show items for Slack' }));

        expect(JSON.parse(screen.getByTestId('location').dataset.state ?? 'null')).toMatchObject({
            restoreSearch: { searchText: 'Slack', taskName: 'LogTrackItem' },
        });
    });
});
