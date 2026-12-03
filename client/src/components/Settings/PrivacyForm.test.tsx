import { vi } from 'vitest';

vi.hoisted(() => {
    vi.stubGlobal('electronBridge', { platform: 'darwin', configGet: vi.fn(), configSet: vi.fn() });
});

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import {
    countItemsOlderThan,
    getManagedPolicy,
    getRecordingSettings,
    RecordingSettings,
    saveRecordingSettings,
} from '../../services/settings.api';
import { Provider } from '../ui/provider';
import { PrivacyForm } from './PrivacyForm';
import { keepsLess, retentionChoices } from './PrivacyForm.util';
import { SavedProvider } from './SavedSign';

vi.mock('../../services/settings.api', () => ({
    countItemsOlderThan: vi.fn(),
    getIsCrashReportingEnabled: () => true,
    getManagedPolicy: vi.fn(),
    getRecordingSettings: vi.fn(),
    saveIsCrashReportingEnabled: vi.fn(),
    saveRecordingSettings: vi.fn(),
}));

const SETTINGS: RecordingSettings = {
    recordTitles: true,
    urlDetail: 'full',
    excludedApps: [],
    excludedText: [],
    retentionDays: 0,
};

const renderForm = () =>
    render(
        <Provider>
            <SavedProvider>
                <PrivacyForm />
            </SavedProvider>
        </Provider>,
    );

const retentionSelect = () => screen.findByRole('combobox', { name: /Keep records for/ });

describe('PrivacyForm', () => {
    beforeEach(() => {
        vi.mocked(countItemsOlderThan).mockReset().mockResolvedValue(1234);
        vi.mocked(getManagedPolicy).mockReset().mockResolvedValue({});
        vi.mocked(getRecordingSettings).mockReset().mockResolvedValue(SETTINGS);
        vi.mocked(saveRecordingSettings)
            .mockReset()
            .mockImplementation(async (change) => ({ ...SETTINGS, ...change }));
    });

    it('deletes nothing when a shorter period is chosen and then cancelled', async () => {
        renderForm();
        const select = await retentionSelect();
        fireEvent.change(select, { target: { value: '90' } });

        expect(await screen.findByText(/1,234 records are older than 90 days/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

        expect(saveRecordingSettings).not.toHaveBeenCalled();
        expect(select).toHaveValue('0');
    });

    it('saves the shorter period after a yes', async () => {
        renderForm();
        fireEvent.change(await retentionSelect(), { target: { value: '90' } });
        fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));

        await waitFor(() => expect(saveRecordingSettings).toHaveBeenCalledWith({ retentionDays: 90 }));
    });

    it('saves a list when its field is left, and not while it is typed', async () => {
        renderForm();
        const field = await screen.findByRole('textbox', { name: /Apps that are not recorded/ });
        fireEvent.change(field, { target: { value: ' 1Password \n\nSignal' } });
        expect(saveRecordingSettings).not.toHaveBeenCalled();
        fireEvent.blur(field);

        await waitFor(() =>
            expect(saveRecordingSettings).toHaveBeenCalledWith({ excludedApps: ['1Password', 'Signal'] }),
        );
    });

    it('shows what the organisation set and leaves it alone', async () => {
        vi.mocked(getManagedPolicy).mockResolvedValue({ recordTitles: false, retentionDays: 90 });
        renderForm();

        const titles = await screen.findByRole('switch', { name: /Record window titles/ });
        await waitFor(() => expect(titles).toBeDisabled());
        expect(titles).not.toBeChecked();
        expect(await retentionSelect()).toHaveValue('90');
        expect(screen.queryByRole('option', { name: 'Forever' })).not.toBeInTheDocument();
    });
});

describe('retention', () => {
    it('counts forever as the longest period', () => {
        expect(keepsLess(30, 0)).toBe(true);
        expect(keepsLess(0, 30)).toBe(false);
        expect(keepsLess(90, 30)).toBe(false);
    });

    it('offers nothing longer than allowed, and always the period in use', () => {
        expect(retentionChoices(0, 100)).toEqual([30, 90, 100]);
        expect(retentionChoices(45, undefined)).toEqual([0, 30, 45, 90, 180, 365, 730]);
    });
});
