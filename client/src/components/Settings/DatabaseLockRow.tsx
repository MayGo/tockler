import { ChangeEvent, useEffect, useState } from 'react';
import { Logger } from '../../logger';
import { DatabaseLockStatus, getDatabaseLock, setDatabaseLock } from '../../services/settings.api';
import { Switch } from '../ui/switch';
import { KEY_PROTECTION_NOTES, lockErrorText } from './DatabaseLockRow.util';
import { useReportSaved } from './SavedSign';
import { SettingRow } from './SettingRow';

const SAVED_KEY = 'data.databaseLock';

type Change = { kind: 'idle' } | { kind: 'busy'; locking: boolean } | { kind: 'failed'; message: string };

/** The switch that encrypts the database file, so only Tockler can read what it recorded. */
export const DatabaseLockRow = () => {
    const [status, setStatus] = useState<DatabaseLockStatus | null>(null);
    const [change, setChange] = useState<Change>({ kind: 'idle' });
    // Counts the times the switch had to be put back to what the database really is.
    const [resets, setResets] = useState(0);
    const reportSaved = useReportSaved();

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
        }
    };

    const busy = change.kind === 'busy';
    const unavailable = status?.unavailableReason ?? null;

    let progress: string | null = null;
    if (change.kind === 'busy') {
        progress = change.locking ? 'Encrypting the database…' : 'Decrypting the database…';
    }

    return (
        <SettingRow
            label="Lock the database"
            description={
                <>
                    Encrypts the file that holds your activity, so a database tool or a script cannot read it and a copy
                    of it is useless. {status ? KEY_PROTECTION_NOTES[status.keyProtection] : ''} If that key is lost,
                    the records cannot be read again.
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
                disabled={status === null || busy || (unavailable !== null && !status.locked)}
            />
        </SettingRow>
    );
};
