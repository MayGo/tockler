import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DATABASE_KEY_PATTERN } from '../drizzle/dbErrors';

vi.mock('../utils/log-manager');

/** Stands in for the operating system's secret store: wraps by prefixing, like a keychain that always agrees. */
const safeStorage = {
    getSelectedStorageBackend: vi.fn(() => 'gnome_libsecret'),
    isAsyncEncryptionAvailable: vi.fn(async () => true),
    encryptStringAsync: vi.fn(async (text: string) => Buffer.from(`wrapped:${text}`)),
    decryptStringAsync: vi.fn(async (wrapped: Buffer) => ({
        result: wrapped.toString().replace(/^wrapped:/, ''),
        shouldReEncrypt: false,
    })),
};

/** Stands in for the worker thread: remembers whether the file is encrypted and with which key. */
const database = {
    encrypted: false,
    key: null as string | null,
    failEncrypt: false,
};

const dbClient = {
    getDatabaseEncrypted: vi.fn(async () => database.encrypted),
    encryptDatabase: vi.fn(async (key: string) => {
        if (database.failEncrypt) {
            throw new Error('disk full');
        }
        database.encrypted = true;
        database.key = key;
        return true;
    }),
    decryptDatabase: vi.fn(async () => {
        database.encrypted = false;
        database.key = null;
        return false;
    }),
};

const stored = new Map<string, unknown>();
const persisted = {
    get: (key: string) => stored.get(key),
    set: (key: string, value: unknown) => void stored.set(key, value),
    delete: (key: string) => void stored.delete(key),
    has: (key: string) => stored.has(key),
};

async function loadLock() {
    vi.resetModules();
    vi.doMock('electron', () => ({ app: { whenReady: async () => undefined }, safeStorage }));
    vi.doMock('../drizzle/dbClient', () => ({ dbClient }));
    vi.doMock('../utils/config', () => ({ config: { persisted } }));
    return import('../app/database-lock');
}

const storedLock = () => stored.get('databaseLock') as { wrappedKey: string; enabled: boolean } | undefined;

describe('database lock', () => {
    beforeEach(() => {
        stored.clear();
        database.encrypted = false;
        database.key = null;
        database.failEncrypt = false;
        safeStorage.getSelectedStorageBackend.mockImplementation(() => 'gnome_libsecret');
        safeStorage.isAsyncEncryptionAvailable.mockImplementation(async () => true);
        safeStorage.encryptStringAsync.mockImplementation(async (text: string) => Buffer.from(`wrapped:${text}`));
        safeStorage.decryptStringAsync.mockImplementation(async (wrapped: Buffer) => ({
            result: wrapped.toString().replace(/^wrapped:/, ''),
            shouldReEncrypt: false,
        }));
        dbClient.getDatabaseEncrypted.mockImplementation(async () => database.encrypted);
        dbClient.encryptDatabase.mockImplementation(async (key: string) => {
            if (database.failEncrypt) {
                throw new Error('disk full');
            }
            database.encrypted = true;
            database.key = key;
            return true;
        });
        dbClient.decryptDatabase.mockImplementation(async () => {
            database.encrypted = false;
            database.key = null;
            return false;
        });
    });

    it('locks with a random key that it saves only in wrapped form', async () => {
        const { setDatabaseLock } = await loadLock();

        const status = await setDatabaseLock(true);

        expect(status.locked).toBe(true);
        expect(database.key).toMatch(DATABASE_KEY_PATTERN);
        expect(storedLock()).toEqual({ wrappedKey: expect.any(String), enabled: true });
        // What is on disk is what the secret store returned, not the key itself.
        expect(Buffer.from(storedLock()!.wrappedKey, 'base64').toString()).toBe(`wrapped:${database.key}`);
        expect(JSON.stringify([...stored])).not.toContain(database.key!);
    });

    it('saves the key before it encrypts, so no moment leaves an encrypted file without one', async () => {
        const { setDatabaseLock } = await loadLock();
        let keySavedWhenEncrypting = false;
        dbClient.encryptDatabase.mockImplementation(async (key: string) => {
            keySavedWhenEncrypting = storedLock()?.enabled === true;
            database.encrypted = true;
            database.key = key;
            return true;
        });

        await setDatabaseLock(true);

        expect(keySavedWhenEncrypting).toBe(true);
    });

    it('uses a new key each time', async () => {
        const { setDatabaseLock } = await loadLock();

        await setDatabaseLock(true);
        const firstKey = database.key;
        await setDatabaseLock(false);
        await setDatabaseLock(true);

        expect(database.key).not.toBe(firstKey);
    });

    it('forgets the key when encrypting fails and the file is still plain', async () => {
        const { setDatabaseLock } = await loadLock();
        database.failEncrypt = true;

        await expect(setDatabaseLock(true)).rejects.toThrow('disk full');

        expect(storedLock()).toBeUndefined();
        expect(database.encrypted).toBe(false);
    });

    it('unlocks and removes the key', async () => {
        const { setDatabaseLock } = await loadLock();
        await setDatabaseLock(true);

        const status = await setDatabaseLock(false);

        expect(status.locked).toBe(false);
        expect(database.encrypted).toBe(false);
        expect(storedLock()).toBeUndefined();
    });

    it('keeps the key until the file is decrypted', async () => {
        const { setDatabaseLock } = await loadLock();
        await setDatabaseLock(true);
        dbClient.decryptDatabase.mockImplementation(async () => {
            throw new Error('interrupted');
        });

        await expect(setDatabaseLock(false)).rejects.toThrow('interrupted');

        expect(database.encrypted).toBe(true);
        expect(storedLock()).toEqual({ wrappedKey: expect.any(String), enabled: false });
    });

    it('refuses to lock where the key could only be kept under a public password', async () => {
        const original = Object.getOwnPropertyDescriptor(process, 'platform')!;
        Object.defineProperty(process, 'platform', { value: 'linux' });
        try {
            const { setDatabaseLock, getDatabaseLock } = await loadLock();
            safeStorage.getSelectedStorageBackend.mockImplementation(() => 'basic_text');

            expect((await getDatabaseLock()).unavailableReason).toMatch(/keyring/);
            await expect(setDatabaseLock(true)).rejects.toThrow(/keyring/);
            expect(database.encrypted).toBe(false);
            expect(storedLock()).toBeUndefined();
        } finally {
            Object.defineProperty(process, 'platform', original);
        }
    });

    it('leaves the secret store alone when only asked for the status, and when unlocking', async () => {
        const { getDatabaseLock, setDatabaseLock } = await loadLock();
        const expectUntouched = () => {
            expect(safeStorage.isAsyncEncryptionAvailable).not.toHaveBeenCalled();
            expect(safeStorage.encryptStringAsync).not.toHaveBeenCalled();
            expect(safeStorage.decryptStringAsync).not.toHaveBeenCalled();
        };
        vi.clearAllMocks();

        expect((await getDatabaseLock()).unavailableReason).toBeNull();
        expectUntouched();

        await setDatabaseLock(true);
        expect(safeStorage.isAsyncEncryptionAvailable).toHaveBeenCalled();
        vi.clearAllMocks();

        await setDatabaseLock(false);
        expectUntouched();
    });

    it('refuses to lock when access to the secret store is denied', async () => {
        const { setDatabaseLock } = await loadLock();
        safeStorage.isAsyncEncryptionAvailable.mockImplementation(async () => false);

        await expect(setDatabaseLock(true)).rejects.toThrow(/no access to a secret store/);
        expect(database.encrypted).toBe(false);
        expect(storedLock()).toBeUndefined();
    });

    it('refuses to lock when the secret store hands back something else than it was given', async () => {
        const { setDatabaseLock } = await loadLock();
        safeStorage.decryptStringAsync.mockImplementation(async () => ({
            result: 'f'.repeat(64),
            shouldReEncrypt: false,
        }));

        await expect(setDatabaseLock(true)).rejects.toThrow(/did not return the key/);
        expect(database.encrypted).toBe(false);
        expect(storedLock()).toBeUndefined();
    });

    it('says the database cannot be read when the secret store refuses the key', async () => {
        await loadLock();
        const { loadDatabaseKey } = await import('../app/database-key');
        const { isDatabaseUnreadable } = await import('../drizzle/dbErrors');
        stored.set('databaseLock', { wrappedKey: 'd3JhcHBlZA==', enabled: true });
        safeStorage.decryptStringAsync.mockImplementation(async () => {
            throw new Error('User denied access');
        });

        const failure = await loadDatabaseKey().catch((error: unknown) => error);

        expect(isDatabaseUnreadable(failure)).toBe(true);
        // The key stays saved: a refusal today must not lose the data for good.
        expect(storedLock()).toEqual({ wrappedKey: 'd3JhcHBlZA==', enabled: true });
    });

    it('needs no key, and asks the secret store nothing, while the database is not locked', async () => {
        await loadLock();
        const { loadDatabaseKey } = await import('../app/database-key');

        expect(await loadDatabaseKey()).toBeNull();
        expect(safeStorage.decryptStringAsync).not.toHaveBeenCalled();
    });

    describe('after the app stopped in the middle of a change', () => {
        it('finishes locking: key saved, file still plain', async () => {
            const { finishInterruptedLockChange } = await loadLock();
            const key = 'c3'.repeat(32);
            stored.set('databaseLock', { wrappedKey: Buffer.from(`wrapped:${key}`).toString('base64'), enabled: true });

            await finishInterruptedLockChange();

            expect(database.encrypted).toBe(true);
            expect(database.key).toBe(key);
        });

        it('finishes unlocking: file still encrypted', async () => {
            const { finishInterruptedLockChange } = await loadLock();
            database.encrypted = true;
            stored.set('databaseLock', { wrappedKey: 'd3JhcHBlZA==', enabled: false });

            await finishInterruptedLockChange();

            expect(database.encrypted).toBe(false);
            expect(storedLock()).toBeUndefined();
        });

        it('finishes unlocking: file already plain, key still saved', async () => {
            const { finishInterruptedLockChange } = await loadLock();
            stored.set('databaseLock', { wrappedKey: 'd3JhcHBlZA==', enabled: false });

            await finishInterruptedLockChange();

            expect(dbClient.decryptDatabase).not.toHaveBeenCalled();
            expect(storedLock()).toBeUndefined();
        });

        it('leaves a locked database alone', async () => {
            const { finishInterruptedLockChange, setDatabaseLock } = await loadLock();
            await setDatabaseLock(true);
            const before = storedLock();
            dbClient.encryptDatabase.mockClear();

            await finishInterruptedLockChange();

            expect(dbClient.encryptDatabase).not.toHaveBeenCalled();
            expect(storedLock()).toEqual(before);
        });
    });

    it('opens with a recovery key, and replaces the stored key only once that worked', async () => {
        const { setDatabaseLock } = await loadLock();
        await setDatabaseLock(true);
        const key = database.key!;
        const before = storedLock();
        const { keepRecoveryKey, loadDatabaseKey, tryRecoveryKey } = await import('../app/database-key');

        tryRecoveryKey('0'.repeat(64));
        expect(await loadDatabaseKey()).toBe('0'.repeat(64));
        // That one did not open the database: the stored key is still there.
        tryRecoveryKey(null);
        expect(storedLock()).toEqual(before);
        expect(await loadDatabaseKey()).toBe(key);

        stored.clear();
        tryRecoveryKey(key);
        await keepRecoveryKey();
        expect(await loadDatabaseKey()).toBe(key);
        expect(storedLock()?.enabled).toBe(true);
    });
});
