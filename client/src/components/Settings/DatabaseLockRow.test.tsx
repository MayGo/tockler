import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
    DatabaseLockStatus,
    getDatabaseLock,
    getManagedPolicy,
    saveRecoveryKey,
    setDatabaseLock,
} from '../../services/settings.api';
import { Provider } from '../ui/provider';
import { DatabaseLockRow } from './DatabaseLockRow';
import { lockErrorText } from './DatabaseLockRow.util';
import { SavedProvider } from './SavedSign';

vi.mock('../../services/settings.api', () => ({
    getDatabaseLock: vi.fn(),
    setDatabaseLock: vi.fn(),
    saveRecoveryKey: vi.fn(),
    getManagedPolicy: vi.fn(async () => ({})),
}));

const status = (overrides: Partial<DatabaseLockStatus> = {}): DatabaseLockStatus => ({
    locked: false,
    unavailableReason: null,
    keyProtection: 'keychain',
    ...overrides,
});

const renderRow = () =>
    render(
        <Provider>
            <SavedProvider>
                <DatabaseLockRow />
            </SavedProvider>
        </Provider>,
    );

const lockSwitch = () => screen.getByRole('switch', { name: /Lock the database/ });

describe('DatabaseLockRow', () => {
    beforeEach(() => {
        vi.mocked(getDatabaseLock).mockReset();
        vi.mocked(setDatabaseLock).mockReset();
        vi.mocked(saveRecoveryKey).mockReset();
        vi.mocked(saveRecoveryKey).mockResolvedValue(false);
        vi.mocked(getManagedPolicy).mockResolvedValue({});
    });

    it('offers the recovery key only while the database is locked', async () => {
        vi.mocked(getDatabaseLock).mockResolvedValue(status());
        const { unmount } = renderRow();
        await waitFor(() => expect(lockSwitch()).toBeEnabled());
        expect(screen.queryByRole('button', { name: /Save/ })).not.toBeInTheDocument();
        unmount();

        vi.mocked(getDatabaseLock).mockResolvedValue(status({ locked: true }));
        renderRow();
        expect(await screen.findByRole('button', { name: /Save/ })).toBeEnabled();
    });

    it('cannot be switched off where the organisation requires the lock', async () => {
        vi.mocked(getDatabaseLock).mockResolvedValue(status({ locked: true }));
        vi.mocked(getManagedPolicy).mockResolvedValue({ requireDatabaseLock: true });
        renderRow();

        expect(await screen.findByText(/Set by your organisation/)).toBeInTheDocument();
        await waitFor(() => expect(lockSwitch()).toBeChecked());
        expect(lockSwitch()).toBeDisabled();
    });

    it('shows the lock as it is and says who keeps the key', async () => {
        vi.mocked(getDatabaseLock).mockResolvedValue(status({ locked: true }));
        renderRow();

        await waitFor(() => expect(lockSwitch()).toBeChecked());
        expect(screen.getByText(/macOS keychain/)).toBeInTheDocument();
    });

    it('says plainly that on Windows a program running as the user can still get the key', async () => {
        vi.mocked(getDatabaseLock).mockResolvedValue(status({ keyProtection: 'user-account' }));
        renderRow();

        expect(await screen.findByText(/a program running as you still can/)).toBeInTheDocument();
    });

    it('locks when switched on and reports the progress', async () => {
        vi.mocked(getDatabaseLock).mockResolvedValue(status());
        let finish: (value: DatabaseLockStatus) => void = () => {};
        vi.mocked(setDatabaseLock).mockReturnValue(new Promise((resolve) => (finish = resolve)));
        renderRow();
        await waitFor(() => expect(lockSwitch()).toBeEnabled());

        fireEvent.click(lockSwitch());

        expect(setDatabaseLock).toHaveBeenCalledWith(true);
        expect(await screen.findByText('Encrypting the database…')).toBeInTheDocument();
        expect(lockSwitch()).toBeDisabled();

        finish(status({ locked: true }));
        await waitFor(() => expect(lockSwitch()).toBeEnabled());
        expect(lockSwitch()).toBeChecked();
        expect(screen.queryByText('Encrypting the database…')).not.toBeInTheDocument();
    });

    it('offers to save the recovery key once the database is locked', async () => {
        vi.mocked(getDatabaseLock).mockResolvedValue(status());
        vi.mocked(setDatabaseLock).mockResolvedValue(status({ locked: true }));
        renderRow();
        expect(await screen.findByText(/offers to save one when you lock/)).toBeInTheDocument();
        await waitFor(() => expect(lockSwitch()).toBeEnabled());

        fireEvent.click(lockSwitch());

        await waitFor(() => expect(saveRecoveryKey).toHaveBeenCalledOnce());
        // Cancelling the save leaves the database locked.
        expect(lockSwitch()).toBeChecked();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        expect(screen.queryByText(/offers to save one/)).not.toBeInTheDocument();
    });

    it('stays locked and says so when only saving the recovery key fails', async () => {
        vi.mocked(getDatabaseLock).mockResolvedValue(status());
        vi.mocked(setDatabaseLock).mockResolvedValue(status({ locked: true }));
        vi.mocked(saveRecoveryKey).mockRejectedValue(new Error('disk full'));
        renderRow();
        await waitFor(() => expect(lockSwitch()).toBeEnabled());

        fireEvent.click(lockSwitch());

        expect(await screen.findByRole('alert')).toHaveTextContent('The recovery key could not be saved: disk full');
        expect(lockSwitch()).toBeChecked();
    });

    it('unlocks on the first click when the page opens with the database locked', async () => {
        vi.mocked(getDatabaseLock).mockResolvedValue(status({ locked: true }));
        vi.mocked(setDatabaseLock).mockResolvedValue(status({ locked: false }));
        renderRow();
        await waitFor(() => expect(lockSwitch()).toBeChecked());

        fireEvent.click(lockSwitch());

        expect(setDatabaseLock).toHaveBeenCalledWith(false);
        expect(saveRecoveryKey).not.toHaveBeenCalled();
        await waitFor(() => expect(lockSwitch()).not.toBeChecked());
        expect(lockSwitch()).toBeEnabled();
    });

    it('goes back to unlocked and gives the reason when locking fails', async () => {
        vi.mocked(getDatabaseLock).mockResolvedValue(status());
        vi.mocked(setDatabaseLock).mockRejectedValue(new Error('Error: The keychain refused.'));
        renderRow();
        await waitFor(() => expect(lockSwitch()).toBeEnabled());

        fireEvent.click(lockSwitch());

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'The database could not be locked: The keychain refused. Not saved.',
        );
        expect(lockSwitch()).not.toBeChecked();
        expect(saveRecoveryKey).not.toHaveBeenCalled();
    });

    it('cannot be switched on where the key cannot be kept safely', async () => {
        vi.mocked(getDatabaseLock).mockResolvedValue(status({ unavailableReason: 'No system keyring is running.' }));
        renderRow();

        expect(await screen.findByText(/Not available here: No system keyring is running\./)).toBeInTheDocument();
        expect(lockSwitch()).toBeDisabled();
    });
});

describe('lockErrorText', () => {
    it('drops the "Error:" the IPC layer adds and the closing full stop', () => {
        expect(lockErrorText(new Error('Error: disk full.'))).toBe('disk full');
        expect(lockErrorText('plain text')).toBe('plain text');
    });
});
