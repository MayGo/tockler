import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { RootContext } from '../../RootContext';
import { DataForm } from './DataForm';
import { DataSettingsI } from './DataForm.util';
import { Provider } from '../ui/provider';
import { SavedProvider } from './SavedSign';

vi.mock('../../services/settings.api', () => ({
    fetchDataSettings: vi.fn(),
    fetchWorkSettings: vi.fn(),
    saveDataSettings: vi.fn(),
    saveWorkSettings: vi.fn(),
    // The Tracking section also holds the database lock. It stays on "loading" in these tests.
    getDatabaseLock: vi.fn(() => new Promise(() => {})),
    setDatabaseLock: vi.fn(),
    saveRecoveryKey: vi.fn(),
    getManagedPolicy: async () => ({}),
}));

const dataSettings: DataSettingsI = {
    idleAfterSeconds: 60,
    backgroundJobInterval: 3,
    recentDaysCount: 7,
};

// The form saves 1s after the last change.
const AUTOSAVE_WAIT_MS = 1500;

const renderForm = () => {
    const updateDataSettings = vi.fn();
    render(
        <Provider>
            <RootContext.Provider
                value={{
                    dataSettings,
                    updateDataSettings,
                    workSettings: {
                        workDayStartTime: '08:30',
                        workDayEndTime: '17:00',
                        splitTaskAfterIdlingForMinutes: 3,
                        hoursToWork: 8,
                        sessionLength: 50,
                        minBreakTime: 5,
                        notificationDuration: 10,
                        reNotifyInterval: 5,
                        smallNotificationsEnabled: true,
                        workdayEndsAtHour: 4,
                    },
                    updateWorkSettings: vi.fn(),
                }}
            >
                <SavedProvider>
                    <DataForm />
                </SavedProvider>
            </RootContext.Provider>
        </Provider>,
    );
    return { updateDataSettings, idleInput: screen.getByRole('textbox', { name: /Idle after/ }) };
};

describe('DataForm', () => {
    it('shows an error and does not save an invalid value', async () => {
        const { updateDataSettings, idleInput } = renderForm();

        fireEvent.change(idleInput, { target: { value: 'abc' } });

        expect(await screen.findByText(/Idle after must be a number/)).toBeInTheDocument();
        await new Promise((resolve) => setTimeout(resolve, AUTOSAVE_WAIT_MS));
        expect(updateDataSettings).not.toHaveBeenCalled();
        expect(screen.getByRole('status')).toBeEmptyDOMElement();
    });

    it('saves a valid value together with the settings the form does not edit', async () => {
        const { updateDataSettings, idleInput } = renderForm();

        fireEvent.change(idleInput, { target: { value: '120' } });

        await waitFor(() => expect(updateDataSettings).toHaveBeenCalledTimes(1), { timeout: 3000 });
        expect(updateDataSettings).toHaveBeenCalledWith({
            idleAfterSeconds: '120',
            backgroundJobInterval: 3,
            recentDaysCount: 7,
        });
    });

    it('shows "Saved" beside the field that was saved, and not beside the other', async () => {
        const { updateDataSettings, idleInput } = renderForm();

        fireEvent.change(idleInput, { target: { value: '120' } });
        // Nothing is saved while the form still waits for the typing to stop.
        expect(screen.getByRole('status')).toBeEmptyDOMElement();

        await waitFor(() => expect(updateDataSettings).toHaveBeenCalledTimes(1), { timeout: 3000 });
        const [checkIntervalSign, idleSign] = screen.getAllByTestId('saved-sign');
        expect(idleSign).toHaveTextContent('Saved');
        expect(checkIntervalSign).toBeEmptyDOMElement();
        expect(screen.getByRole('status')).toHaveTextContent('Saved');
    });
});
