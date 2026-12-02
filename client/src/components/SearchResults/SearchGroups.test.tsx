import { fireEvent, render, screen, within } from '@testing-library/react';
import { DateTime } from 'luxon';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ItemGroup, ItemGroupKey } from '../../services/trackItem.api';
import { Provider } from '../ui/provider';
import { SearchGroups } from './SearchGroups';

const HOUR = 60 * 60 * 1000;
const LAST_SEEN = new Date('2025-10-03T17:00:00').getTime();

const SLACK: ItemGroup = {
    app: 'Slack',
    title: null,
    color: '#b9488f',
    lastEndDate: LAST_SEEN,
    count: 3,
    duration: 3 * HOUR,
};
const CHROME: ItemGroup = { ...SLACK, app: 'Chrome', color: '#4a8fd9', count: 1, duration: HOUR };
const SLACK_GENERAL: ItemGroup = { ...SLACK, title: 'general' };
const SLACK_UNTITLED: ItemGroup = { ...SLACK, title: '', count: 1, duration: HOUR };

const invokeIpc = vi.fn();

const renderGroups = (groupBy: ItemGroupKey, groups: ItemGroup[]) => {
    invokeIpc.mockResolvedValue({ groups, groupCount: groups.length });
    const onOpenGroup = vi.fn();
    render(
        <Provider>
            <SearchGroups
                timerange={[DateTime.fromISO('2025-10-01'), DateTime.fromISO('2025-10-31')]}
                taskName="AppTrackItem"
                searchText=""
                groupBy={groupBy}
                totalDuration={4 * HOUR}
                onOpenGroup={onOpenGroup}
            />
        </Provider>,
    );
    return onOpenGroup;
};

describe('SearchGroups', () => {
    beforeEach(() => {
        invokeIpc.mockReset();
        vi.stubGlobal('electronBridge', {
            configGet: vi.fn(),
            configSet: vi.fn(),
            invokeIpc,
            sendIpc: vi.fn(),
            onIpc: vi.fn(),
            removeListenerIpc: vi.fn(),
        });
    });

    it('gives each app row one control, named for the app', async () => {
        renderGroups('app', [SLACK, CHROME]);

        const slack = await screen.findByRole('button', { name: 'Show items for Slack' });
        expect(screen.getByRole('button', { name: 'Show items for Chrome' })).toBeInTheDocument();

        const row = slack.closest('tr');
        if (!row) {
            throw new Error('The button is not in a table row');
        }
        expect(within(row).getAllByRole('button')).toHaveLength(1);
    });

    it('names a title row for its app and its title', async () => {
        renderGroups('title', [SLACK_GENERAL, SLACK_UNTITLED]);

        expect(await screen.findByRole('button', { name: 'Show items for Slack: general' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Show items for Slack: no title' })).toBeInTheDocument();
    });

    it('lists the items of a group once, from a click anywhere in its row', async () => {
        const onOpenGroup = renderGroups('app', [SLACK, CHROME]);

        // A cell that is not the button.
        fireEvent.click(await screen.findByText('75%'));

        expect(onOpenGroup).toHaveBeenCalledTimes(1);
        expect(onOpenGroup).toHaveBeenCalledWith(SLACK);
    });

    it('lists the items of a group once from its button, as the keyboard does', async () => {
        const onOpenGroup = renderGroups('app', [SLACK, CHROME]);

        fireEvent.click(await screen.findByRole('button', { name: 'Show items for Chrome' }));

        expect(onOpenGroup).toHaveBeenCalledTimes(1);
        expect(onOpenGroup).toHaveBeenCalledWith(CHROME);
    });

    it('has no column of repeated words: the last heading is for screen readers only', async () => {
        renderGroups('app', [SLACK]);

        await screen.findByRole('button', { name: 'Show items for Slack' });
        // "Last seen" is left out here: only a wide window shows it.
        const headers = screen.getAllByRole('columnheader').map((header) => header.textContent?.trim());
        expect(headers).toEqual(['App', 'Items', 'Total time', 'Share', 'Show items']);
        expect(screen.queryByRole('columnheader', { name: 'View' })).not.toBeInTheDocument();
        // In the heading only, not once more in every row.
        expect(screen.getAllByText('Show items')).toHaveLength(1);
    });
});
