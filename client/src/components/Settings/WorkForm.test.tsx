import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { RootContext } from '../../RootContext';
import { Provider } from '../ui/provider';
import { WorkForm } from './WorkForm';
import { WorkSettingsI } from './WorkForm.util';

vi.mock('../../services/settings.api', () => ({
    fetchDataSettings: vi.fn(),
    fetchWorkSettings: vi.fn(),
    saveDataSettings: vi.fn(),
    saveWorkSettings: vi.fn(),
    notifyUser: vi.fn(),
}));

const baseSettings: WorkSettingsI = {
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
};

const renderForm = (workSettings: WorkSettingsI) => {
    const updateWorkSettings = vi.fn();
    render(
        <Provider>
            <RootContext.Provider
                value={{
                    workSettings,
                    updateWorkSettings,
                    dataSettings: { idleAfterSeconds: 60, backgroundJobInterval: 3, recentDaysCount: 7 },
                    updateDataSettings: vi.fn(),
                }}
            >
                <WorkForm />
            </RootContext.Provider>
        </Provider>,
    );
    return { updateWorkSettings, reminderSwitch: screen.getByRole('switch') };
};

describe('WorkForm', () => {
    it('shows the saved state of the reminder switch', () => {
        expect(renderForm(baseSettings).reminderSwitch).toBeChecked();
    });

    it('shows the switch off when reminders are disabled', () => {
        expect(renderForm({ ...baseSettings, smallNotificationsEnabled: false }).reminderSwitch).not.toBeChecked();
    });

    it('saves the new state when the switch is toggled', async () => {
        const { updateWorkSettings, reminderSwitch } = renderForm(baseSettings);

        fireEvent.click(reminderSwitch);

        await waitFor(() => expect(updateWorkSettings).toHaveBeenCalledTimes(1), { timeout: 3000 });
        expect(updateWorkSettings.mock.calls[0][0]).toMatchObject({ smallNotificationsEnabled: false, hoursToWork: 8 });
    });
});
