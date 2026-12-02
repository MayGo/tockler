import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ITrackItem } from '../../@types/ITrackItem';
import { Provider } from '../ui/provider';
import { OnlineChart } from './OnlineChart';

// The settings service reads the bridge to the main process as it is imported. The dial needs none of it.
vi.mock('../../services/settings.api', () => ({
    fetchDataSettings: vi.fn(),
    fetchWorkSettings: vi.fn(),
    saveDataSettings: vi.fn(),
    saveWorkSettings: vi.fn(),
}));

const NOW = new Date('2025-10-24T17:40:00').getTime();
const MINUTE = 60 * 1000;

/** Online from so many minutes ago until just now, so the session is still running. */
const onlineFor = (minutes: number): ITrackItem[] => [
    {
        id: 1,
        app: 'ONLINE',
        taskName: 'StatusTrackItem',
        color: '#2e9d5b',
        beginDate: NOW - minutes * MINUTE,
        endDate: NOW - 1000,
    },
];

const renderDial = (items: ITrackItem[]) =>
    render(
        <Provider>
            <OnlineChart items={items} />
        </Provider>,
    );

describe('OnlineChart', () => {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(NOW);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('says which way the ring runs and where it begins', () => {
        renderDial(onlineFor(30));

        expect(screen.getByText('Last 12 hours, clockwise from 05:40')).toBeInTheDocument();
        expect(
            screen.getByTitle(
                'Online time over the last 12 hours, 05:40 to 17:40, clockwise, ending at the current time at the top',
            ),
        ).toBeInTheDocument();
    });

    it('says so for the ring of 24 hours too', () => {
        renderDial(onlineFor(30));

        fireEvent.click(screen.getByRole('button', { name: '24h' }));

        expect(screen.getByText('Last 24 hours, clockwise from 17:40')).toBeInTheDocument();
    });

    it('draws the running session as an arc that ends at the top of the ring', () => {
        renderDial(onlineFor(30));

        const arc = screen.getByTestId('session-arc');
        // The dial is 164 wide and the arc's middle line is 59.5 from its centre.
        expect(arc.getAttribute('d')).toMatch(/ 82 22\.5$/);
        expect(arc).toHaveAttribute('stroke-width', '3');
        expect(arc).toHaveAttribute('stroke', 'var(--chakra-colors-brand-600)');
    });

    it('draws the arc red once the session has run past its length', () => {
        // The session length is 50 minutes unless Settings say otherwise.
        renderDial(onlineFor(90));

        expect(screen.getByTestId('session-arc')).toHaveAttribute('stroke', 'var(--chakra-colors-red-500)');
    });

    it('draws no arc while no session is running', () => {
        renderDial([]);

        expect(screen.queryByTestId('session-arc')).not.toBeInTheDocument();
    });
});
