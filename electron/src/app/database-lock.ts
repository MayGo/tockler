import { dbClient } from '../drizzle/dbClient';
import { logManager } from '../utils/log-manager';
import { managedPolicy } from '../utils/managed-policy';
import {
    clearStoredLock,
    createWrappedKey,
    keyStoreProblem,
    knownKeyStoreProblem,
    loadDatabaseKey,
    readStoredLock,
    saveStoredLock,
} from './database-key';

const logger = logManager.getLogger('DatabaseLock');

/**
 * What stands between the key and another program on this computer.
 * - `keychain`: macOS hands the key to Tockler alone and asks the user before giving it to anything else.
 * - `user-account`: Windows ties the key to the signed-in account, so a program run as that user can unwrap it.
 * - `keyring`: on Linux any program in the desktop session can ask the keyring for it.
 */
export type KeyProtection = 'keychain' | 'user-account' | 'keyring';

export interface DatabaseLockStatus {
    locked: boolean;
    /** Set when this computer is known to be unable to keep the key safely, with the reason to show. */
    unavailableReason: string | null;
    keyProtection: KeyProtection;
}

const keyProtection: KeyProtection =
    process.platform === 'darwin' ? 'keychain' : process.platform === 'win32' ? 'user-account' : 'keyring';

export async function getDatabaseLock(): Promise<DatabaseLockStatus> {
    const locked = await dbClient.getDatabaseEncrypted();
    return {
        locked,
        // Taking the lock off needs no key store, so a missing one only matters while unlocked.
        unavailableReason: locked ? null : await knownKeyStoreProblem(),
        keyProtection,
    };
}

/**
 * The key is saved before the file is encrypted and removed after it is decrypted. Whatever point the app
 * stops at, the key for an encrypted file is still there, and `finishInterruptedLockChange` completes the
 * change on the next start.
 */
async function lock() {
    if (await dbClient.getDatabaseEncrypted()) {
        return;
    }
    const problem = await keyStoreProblem();
    if (problem) {
        throw new Error(problem);
    }

    const { key, wrappedKey } = await createWrappedKey();
    saveStoredLock({ wrappedKey, enabled: true });

    try {
        await dbClient.encryptDatabase(key);
    } catch (error) {
        // Keep the key if the file did get encrypted: without it the data is gone.
        if (!(await dbClient.getDatabaseEncrypted())) {
            clearStoredLock();
        }
        throw error;
    }
    logger.info('Database locked');
}

async function unlock() {
    const stored = readStoredLock();
    if (await dbClient.getDatabaseEncrypted()) {
        if (stored) {
            saveStoredLock({ ...stored, enabled: false });
        }
        await dbClient.decryptDatabase();
    }
    clearStoredLock();
    logger.info('Database unlocked');
}

let pendingChange: Promise<unknown> = Promise.resolve();

/** Locks or unlocks the database. Changes run one after another. */
export function setDatabaseLock(enabled: boolean): Promise<DatabaseLockStatus> {
    if (!enabled && managedPolicy.requireDatabaseLock) {
        return Promise.reject(new Error('Your organisation requires the database to be locked'));
    }
    const change = pendingChange
        .catch(() => undefined)
        .then(() => (enabled ? lock() : unlock()))
        .then(getDatabaseLock);
    pendingChange = change;
    return change;
}

/** Locks the database when the administrator asks for it. A computer without a key store is only reported. */
export async function applyRequiredLock() {
    if (!managedPolicy.requireDatabaseLock) {
        return;
    }
    try {
        await setDatabaseLock(true);
    } catch (error) {
        logger.error('The policy asks for a locked database, and locking it failed:', error);
    }
}

/** Completes a lock or unlock that the app did not get to finish. Run once the database is open. */
export async function finishInterruptedLockChange() {
    const stored = readStoredLock();
    if (!stored) {
        return;
    }
    const encrypted = await dbClient.getDatabaseEncrypted();

    if (stored.enabled && !encrypted) {
        logger.warn('The database was left plain while being locked. Encrypting it now.');
        const key = await loadDatabaseKey();
        if (key) {
            await dbClient.encryptDatabase(key);
        }
    } else if (!stored.enabled) {
        logger.warn('The database was left half unlocked. Finishing that now.');
        await unlock();
    }
}
