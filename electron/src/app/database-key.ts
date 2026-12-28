import { app, safeStorage } from 'electron';
import { randomBytes } from 'crypto';
import { DATABASE_KEY_PATTERN, DATABASE_UNREADABLE } from '../drizzle/dbErrors';
import { config } from '../utils/config';

export interface StoredLock {
    /** The database key, wrapped by the operating system's secret store. Base64. */
    wrappedKey: string;
    /** False while the lock is being taken off again. */
    enabled: boolean;
}

const LOCK_CONFIG_KEY = 'databaseLock';

/** The lock as saved in config.json, or null. The file is on disk, so its shape is checked. */
export function readStoredLock(): StoredLock | null {
    const stored: unknown = config.persisted.get(LOCK_CONFIG_KEY);
    if (
        typeof stored === 'object' &&
        stored !== null &&
        'wrappedKey' in stored &&
        typeof stored.wrappedKey === 'string' &&
        stored.wrappedKey.length > 0 &&
        'enabled' in stored &&
        typeof stored.enabled === 'boolean'
    ) {
        return { wrappedKey: stored.wrappedKey, enabled: stored.enabled };
    }
    return null;
}

export function saveStoredLock(lock: StoredLock) {
    config.persisted.set(LOCK_CONFIG_KEY, lock);
}

export function clearStoredLock() {
    config.persisted.delete(LOCK_CONFIG_KEY);
}

/**
 * Why the key cannot be kept safely on this computer, or null when nothing rules it out.
 * Never touches the secret store, so it is safe to call just to show the setting: macOS would ask for the
 * keychain password.
 */
export async function knownKeyStoreProblem(): Promise<string | null> {
    await app.whenReady();
    // Without a keyring, Linux falls back to a password that is written in Chromium's source code.
    if (process.platform === 'linux' && safeStorage.getSelectedStorageBackend() === 'basic_text') {
        return 'No system keyring (GNOME Keyring or KWallet) is running to keep the key in.';
    }
    return null;
}

/** Opens the secret store to see that it works. The system may prompt, so call it only to store a key. */
export async function keyStoreProblem(): Promise<string | null> {
    const problem = await knownKeyStoreProblem();
    if (problem) {
        return problem;
    }
    if (!(await safeStorage.isAsyncEncryptionAvailable())) {
        return 'The operating system gave no access to a secret store to keep the key in.';
    }
    return null;
}

async function wrapKey(key: string) {
    const wrapped = await safeStorage.encryptStringAsync(key);
    return wrapped.toString('base64');
}

async function unwrapKey(wrappedKey: string) {
    const { result, shouldReEncrypt } = await safeStorage.decryptStringAsync(Buffer.from(wrappedKey, 'base64'));
    if (!DATABASE_KEY_PATTERN.test(result)) {
        throw new Error('The stored database key is not valid');
    }
    return { key: result, shouldReEncrypt };
}

/** A new random key, wrapped for storage. Fails unless the wrapped form opens again to the same key. */
export async function createWrappedKey() {
    const key = randomBytes(32).toString('hex');
    const wrappedKey = await wrapKey(key);
    const unwrapped = await unwrapKey(wrappedKey);
    if (unwrapped.key !== key) {
        throw new Error('The system secret store did not return the key it was given');
    }
    return { key, wrappedKey };
}

/** A key from a recovery file, tried on the next connection instead of the stored one. */
let recoveryKey: string | null = null;

export function tryRecoveryKey(key: string | null) {
    recoveryKey = key;
}

/** Stores the recovery key that opened the database. The stored one stays until then: it may still be good. */
export async function keepRecoveryKey() {
    const key = recoveryKey;
    if (!key) {
        return;
    }
    recoveryKey = null;
    const problem = await keyStoreProblem();
    if (problem) {
        throw new Error(problem);
    }
    saveStoredLock({ wrappedKey: await wrapKey(key), enabled: true });
}

/**
 * The key of a locked database, or null when it is not locked.
 * On macOS this reads the keychain, which answers without a prompt only for Tockler itself.
 */
export async function loadDatabaseKey(): Promise<string | null> {
    if (recoveryKey) {
        return recoveryKey;
    }
    const lock = readStoredLock();
    if (!lock) {
        return null;
    }

    await app.whenReady();
    let unwrapped: Awaited<ReturnType<typeof unwrapKey>>;
    try {
        unwrapped = await unwrapKey(lock.wrappedKey);
    } catch (error) {
        // The keychain refused, or the entry is gone. The database stays as it is.
        const reason = error instanceof Error ? error.message : String(error);
        throw new Error(`${DATABASE_UNREADABLE}: the system would not hand over its key (${reason}).`);
    }
    const { key, shouldReEncrypt } = unwrapped;

    // The system rotated its own key: wrap ours again under the new one.
    if (shouldReEncrypt) {
        saveStoredLock({ ...lock, wrappedKey: await wrapKey(key) });
    }
    return key;
}
