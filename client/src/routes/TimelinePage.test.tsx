// Set up mocks before any imports
import { vi } from 'vitest';

// Now import the rest of the dependencies
import { render, screen, waitFor } from '@testing-library/react';
import { StoreProvider } from 'easy-peasy';
import { Settings } from 'luxon';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { getTimestamp } from '../__tests__/time.testUtils';
import { mainStore } from '../store/mainStore';
import { TimelinePage } from './TimelinePage';
import { Provider } from '../components/ui/provider';

const findAllDayItems = vi.fn();

const mockData = [
    {
        id: 1,
        app: 'Chrome',
        title: 'Test title',
        beginDate: Date.now() - 3600000, // 1 hour ago
        endDate: Date.now(),
        taskName: 'AppTrackItem',
    },
];

// Create a more robust mock function for invokeIpc that logs all arguments
const invokeIpc = vi.fn().mockImplementation((channel, ...args) => {
    console.warn('MOCK invokeIpc called with channel:', channel, 'and args:', JSON.stringify(args));

    if (channel === 'findAllDayItems') {
        return findAllDayItems(...args);
    }

    // Default return for other channels
    return Promise.resolve({});
});

// Create the mock electronBridge global
const mockElectronBridge = {
    configGet: vi.fn(),
    configSet: vi.fn(),
    logger: {
        info: vi.fn(),
        error: vi.fn(),
        warn: vi.fn(),
        debug: vi.fn(),
    },
    platform: 'darwin',
    isMas: false,
    appVersion: vi.fn(),
    openUrlInExternalWindow: vi.fn(),
    invokeIpc,
    sendIpc: vi.fn(),
    onIpc: vi.fn(),
    removeListenerIpc: vi.fn(),
};

const NOW = getTimestamp('2023-01-10T12:00:00');

const renderTimelinePage = () => {
    return render(
        <Provider>
            <MemoryRouter>
                <StoreProvider store={mainStore}>
                    <TimelinePage />
                </StoreProvider>
            </MemoryRouter>
        </Provider>,
    );
};

describe('TimelinePage Component', () => {
    beforeEach(() => {
        // Clear all mocks between tests
        // Clear all mocks between tests
        vi.clearAllMocks();
        Settings.now = () => NOW;
        vi.stubGlobal('electronBridge', mockElectronBridge);

        findAllDayItems.mockResolvedValue(mockData);
    });

    it('renders the timeline components correctly', async () => {
        renderTimelinePage();

        // Check for key components
        expect(screen.getByText('App usage')).toBeInTheDocument();
    });

    it('calls fetchTimerange on component mount', async () => {
        renderTimelinePage();

        await waitFor(() => expect(findAllDayItems).toHaveBeenCalled());
    });

    it('asks for nothing while the window is hidden and catches up when it is seen', async () => {
        const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
        const bgSyncInterval = vi.spyOn(mainStore.getActions(), 'bgSyncInterval').mockResolvedValue(undefined);
        renderTimelinePage();
        expect(bgSyncInterval).not.toHaveBeenCalled();

        hidden.mockReturnValue(false);
        document.dispatchEvent(new Event('visibilitychange'));
        expect(bgSyncInterval).toHaveBeenCalledTimes(1);

        bgSyncInterval.mockRestore();
        hidden.mockRestore();
    });
});
