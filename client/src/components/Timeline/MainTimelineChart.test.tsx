import { vi } from 'vitest';

// The store asks for the bridge to the main process as it is imported, so the bridge is set before that.
vi.hoisted(() => {
    vi.stubGlobal('electronBridge', {
        configGet: vi.fn(),
        configSet: vi.fn(),
        invokeIpc: vi.fn().mockResolvedValue({}),
        sendIpc: vi.fn(),
        onIpc: vi.fn(),
        removeListenerIpc: vi.fn(),
    });
});

// jsdom lays nothing out: the chart is given the width of a 1080px window.
vi.mock('@uidotdev/usehooks', () => ({ useMeasure: () => [() => {}, { width: 1040, height: 100 }] }));
// The editor has a saved icon, the other apps have none.
vi.mock('../../services/appIcons', () => ({
    useAppIcon: (app: string | undefined) => (app === 'Editor' ? 'data:image/png;base64,AAAA' : null),
    useHasAppIcons: () => true,
}));

import { render, screen } from '@testing-library/react';
import { StoreProvider } from 'easy-peasy';
import { DateTime } from 'luxon';
import { beforeEach, describe, expect, it } from 'vitest';
import { ITrackItem } from '../../@types/ITrackItem';
import { TrackItemType } from '../../enum/TrackItemType';
import { ChartThemeProvider } from '../../routes/ChartThemeProvider';
import { mainStore } from '../../store/mainStore';
import { Provider } from '../ui/provider';
import { MainTimelineChart } from './MainTimelineChart';

const at = (time: string) => DateTime.fromISO(`2025-10-24T${time}`);
const item = (id: number, taskName: TrackItemType, app: string, from: string, to: string): ITrackItem => ({
    id,
    taskName,
    app,
    title: `${app} window`,
    color: '#3c8dd9',
    beginDate: at(from).toMillis(),
    endDate: at(to).toMillis(),
});

const ADMIN = item(1, TrackItemType.LogTrackItem, 'Admin', '14:35:00', '16:10:00');
const APPS = [
    // 40 minutes of a two-hour range across 1000 pixels: about 333 pixels.
    item(10, TrackItemType.AppTrackItem, 'Editor', '15:40:00', '16:20:00'),
    // Four minutes: about 33 pixels, room for the icon alone.
    item(11, TrackItemType.AppTrackItem, 'Editor', '16:30:00', '16:34:00'),
    // One minute: about 8 pixels, colour only.
    item(12, TrackItemType.AppTrackItem, 'Editor', '16:40:00', '16:41:00'),
    // No saved icon: the whole name where it fits, nothing where it does not.
    item(13, TrackItemType.AppTrackItem, 'Visual Studio Code', '16:50:00', '17:20:00'),
    item(14, TrackItemType.AppTrackItem, 'Visual Studio Code', '17:25:00', '17:35:00'),
];

const renderChart = (range = [at('15:40:00'), at('17:40:00')], apps = APPS) => {
    const actions = mainStore.getActions();
    actions.setVisibleTimerange(range);
    actions.setTimeItems({ AppTrackItem: apps, LogTrackItem: [ADMIN], StatusTrackItem: [], timerange: null });
    return render(
        <Provider>
            <ChartThemeProvider>
                <StoreProvider store={mainStore}>
                    <MainTimelineChart />
                </StoreProvider>
            </ChartThemeProvider>
        </Provider>,
    );
};

const labelsOf = (container: HTMLElement) =>
    [...container.querySelectorAll('svg text[aria-hidden]')].map((text) => text.textContent);

describe('MainTimelineChart', () => {
    beforeEach(() => {
        const actions = mainStore.getActions();
        actions.setSelectedTimelineItem(null);
        actions.setBarCluster(null);
        actions.setFocusedItemId(null);
        actions.setTitleSearch('');
    });

    it('shows an app as icon and whole name, icon alone or colour alone, and never cuts a name', () => {
        const { container } = renderChart();

        expect(screen.getAllByRole('button', { name: /^App: / })).toHaveLength(5);
        // The long editor bar and the short one carry the icon; the sliver carries nothing.
        expect(container.querySelectorAll('svg image')).toHaveLength(2);
        const labels = labelsOf(container);
        expect(labels.filter((label) => label === 'Editor')).toHaveLength(1);
        expect(labels.filter((label) => label === 'Visual Studio Code')).toHaveLength(1);
        expect(labels.some((label) => label?.includes('…'))).toBe(false);
    });

    it('draws a run of one app as one block when more than four hours are in view', () => {
        // Three windows of the editor, seconds apart, and a browser hour: ten hours across 1000 pixels.
        const run = [
            item(20, TrackItemType.AppTrackItem, 'Editor', '09:00:00', '09:30:00'),
            item(21, TrackItemType.AppTrackItem, 'Editor', '09:30:10', '10:00:00'),
            item(22, TrackItemType.AppTrackItem, 'Editor', '10:00:30', '10:40:00'),
        ];
        const browser = item(23, TrackItemType.AppTrackItem, 'Browser', '11:00:00', '12:00:00');
        const { container } = renderChart([at('08:00:00'), at('18:00:00')], [...run, browser]);

        expect(screen.getAllByRole('button', { name: /^App: / }).map((bar) => bar.getAttribute('aria-label'))).toEqual([
            'App: mostly Editor, 3 items, 09:00:00 to 10:40:00. Enter lists them.',
            'App: Browser, Browser window, 11:00:00 to 12:00:00, 1h',
        ]);
        // The block is 167 pixels long: the icon and the whole name, with no count after it.
        expect(labelsOf(container)).toContain('Editor');
        expect(labelsOf(container).some((label) => label?.includes('items'))).toBe(false);
    });

    it('marks nothing while nothing is selected', () => {
        const { container } = renderChart();

        expect(container.querySelectorAll('[data-selection-mark]')).toHaveLength(0);
    });

    it('marks a selected app item with the one selection mark', () => {
        mainStore.getActions().setSelectedTimelineItem(APPS[0] ?? null);
        const { container } = renderChart();

        expect(container.querySelectorAll('[data-selection-mark]')).toHaveLength(1);
    });

    it('marks the item opened from a search result the same way', () => {
        mainStore.getActions().setFocusedItemId(11);
        const { container } = renderChart();

        expect(container.querySelectorAll('[data-selection-mark]')).toHaveLength(1);
    });

    it('says where a selected task starts when the visible range cuts its start off', () => {
        mainStore.getActions().setSelectedTimelineItem(ADMIN);
        const { container } = renderChart();

        expect(container.querySelectorAll('[data-selection-mark]')).toHaveLength(1);
        expect(
            screen.getByRole('button', {
                name: 'Task: Admin, Admin window, 14:35:00 to 16:10:00, 1h 35m. Starts at 14:35',
            }),
        ).toBeInTheDocument();
        expect([...container.querySelectorAll('svg g > title')].map((title) => title.textContent)).toEqual([
            'Starts at 14:35',
        ]);
    });

    it('adds nothing to the name of a task that is not selected', () => {
        renderChart();

        expect(
            screen.getByRole('button', { name: 'Task: Admin, Admin window, 14:35:00 to 16:10:00, 1h 35m' }),
        ).toBeInTheDocument();
    });
});
