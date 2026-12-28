import { Button } from '@chakra-ui/react';
import { ChangeEvent, useEffect, useState } from 'react';
import { MANAGED_NOTE, useManagedPolicy } from '../../hooks/useManagedPolicy';
import { Logger } from '../../logger';
import { DatabaseLockStatus, getDatabaseLock, saveRecoveryKey, setDatabaseLock } from '../../services/settings.api';
import { Switch } from '../ui/switch';
import { KEY_PROTECTION_NOTES, lockErrorText } from './DatabaseLockRow.util';
import { useReportSaved } from './SavedSign';
import { SettingRow } from './SettingRow';

const SAVED_KEY = 'data.databaseLock';
const RECOVERY_SAVED_KEY = 'data.recoveryKey';

type Change = { kind: 'idle' } | { kind: 'busy'; locking: boolean } | { kind: 'failed'; message: string };

/** The switch that encrypts the database file, so only Tockler can read what it recorded. */
export const DatabaseLockRow = () => {
    const [status, setStatus] = useState<DatabaseLockStatus | null>(null);
    const [change, setChange] = useState<Change>({ kind: 'idle' });
    // Counts the times the switch had to be put back to what the database really is.
    const [resets, setResets] = useState(0);
    const reportSaved = useReportSaved();
    const isRequired = useManagedPolicy().requireDatabaseLock === true;

    useEffect(() => {
        const load = async () => {
            try {
                setStatus(await getDatabaseLock());
            } catch (error) {
                Logger.error('Failed to read the database lock', error);
            }
        };
        void load();
    }, []);

    const onSaveRecoveryKey = async () => {
        try {
            if (await saveRecoveryKey()) {
                reportSaved(RECOVERY_SAVED_KEY);
            }
        } catch (error) {
            Logger.error('Failed to save the recovery key', error);
            setChange({ kind: 'failed', message: `The recovery key could not be saved: ${lockErrorText(error)}` });
        }
    };

    const onChange = async (event: ChangeEvent<HTMLInputElement>) => {
        const locking = event.target.checked;
        setChange({ kind: 'busy', locking });
        try {
            setStatus(await setDatabaseLock(locking));
            setChange({ kind: 'idle' });
            reportSaved(SAVED_KEY);
        } catch (error) {
            Logger.error('Failed to change the database lock', error);
            setChange({
                kind: 'failed',
                message: `The database could not be ${locking ? 'locked' : 'unlocked'}: ${lockErrorText(error)}`,
            });
            setResets((count) => count + 1);
            return;
        }
        // Losing the key before a recovery key is saved loses the records, so offer one straight away.
        if (locking) {
            await onSaveRecoveryKey();
        }
    };

    const busy = change.kind === 'busy';
    const unavailable = status?.unavailableReason ?? null;

    let progress: string | null = null;
    if (change.kind === 'busy') {
        progress = change.locking ? 'Encrypting the database…' : 'Decrypting the database…';
    }

    const lockRow = (
        <SettingRow
            label="Lock the database"
            description={
                <>
                    Encrypts the file that holds your activity, so a database tool or a script cannot read it and a copy
                    of it is useless. {status ? KEY_PROTECTION_NOTES[status.keyProtection] : ''} If that key is lost,
                    only a recovery key opens the records again.
                    {status?.locked ? '' : ' Tockler offers to save one when you lock the database.'}
                    {isRequired ? ` ${MANAGED_NOTE}` : ''}
                    {unavailable && <span style={{ display: 'block' }}>Not available here: {unavailable}</span>}
                    {progress && (
                        <span role="status" style={{ display: 'block' }}>
                            {progress}
                        </span>
                    )}
                </>
            }
            error={change.kind === 'failed' ? change.message : undefined}
            savedKey={SAVED_KEY}
        >
            {/* The switch keeps its own on/off state, like the other switches of the page, and is made anew
                whenever that state has to follow the database: once the lock is known, and after a failed
                change. Driving it with `checked` loses the first click after the value arrives. */}
            <Switch
                key={`${status === null ? 'loading' : status.locked}-${resets}`}
                defaultChecked={status?.locked ?? false}
                onChange={(event) => void onChange(event)}
                disabled={
                    status === null || busy || (isRequired && status.locked) || (unavailable !== null && !status.locked)
                }
            />
        </SettingRow>
    );

    return (
        <>
            {lockRow}
            {status?.locked && (
                <SettingRow
                    label="Recovery key"
                    description="Save the key to a file and keep it away from this computer. It opens the database after a reinstall or on another computer, for anyone who has both."
                    savedKey={RECOVERY_SAVED_KEY}
                >
                    <Button variant="outline" disabled={busy} onClick={() => void onSaveRecoveryKey()}>
                        Save…
                    </Button>
                </SettingRow>
            )}
        </>
    );
};
