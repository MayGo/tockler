import { mkdtempSync, readFileSync, rmSync, statSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DATABASE_UNREADABLE } from '../drizzle/dbErrors';

const KEY = 'a1'.repeat(32);
const OTHER_KEY = 'b2'.repeat(32);
const MARKER = 'window-title-that-must-not-be-readable';

let folder: string;
let databaseFile: string;

/** Loads the worker's database module the way the worker thread does, against a real file. */
async function openDatabase(key: string | null) {
    vi.resetModules();
    vi.doMock('worker_threads', () => ({
        workerData: { outputPath: databaseFile, migrationsPath: '', key },
    }));
    const db = await import('../drizzle/worker/db');
    const { encryptionService } = await import('../drizzle/worker/queries/encryption-service');
    return { ...db, encryptionService };
}

const fileContains = (text: string) => readFileSync(databaseFile).includes(text);

const titles = (sqlite: { prepare: (sql: string) => { all: () => unknown[] } }) =>
    sqlite.prepare('SELECT title FROM items ORDER BY id').all();

describe('database encryption', () => {
    beforeEach(() => {
        folder = mkdtempSync(join(tmpdir(), 'tockler-encryption-test-'));
        databaseFile = join(folder, 'tracker.db');
    });

    afterEach(() => {
        vi.doUnmock('worker_threads');
        rmSync(folder, { recursive: true, force: true });
    });

    async function createPlainDatabase() {
        const opened = await openDatabase(null);
        opened.sqlite.exec('CREATE TABLE items (id INTEGER PRIMARY KEY, title TEXT)');
        const insert = opened.sqlite.prepare('INSERT INTO items (title) VALUES (?)');
        for (let i = 0; i < 500; i++) {
            insert.run(`${MARKER} ${i}`);
        }
        opened.sqlite.pragma('wal_checkpoint(TRUNCATE)');
        return opened;
    }

    it('starts out plain: the records can be read straight from the file', async () => {
        const { sqlite, encryptionService } = await createPlainDatabase();

        expect(await encryptionService.getDatabaseEncrypted()).toBe(false);
        expect(fileContains(MARKER)).toBe(true);
        sqlite.close();
    });

    it('encrypts the file in place and keeps every record', async () => {
        const { sqlite, encryptionService } = await createPlainDatabase();

        await encryptionService.encryptDatabase(KEY);

        expect(await encryptionService.getDatabaseEncrypted()).toBe(true);
        expect(titles(sqlite)).toHaveLength(500);
        // Still written to after the change, and still in write-ahead logging.
        sqlite.prepare('INSERT INTO items (title) VALUES (?)').run(`${MARKER} later`);
        expect(sqlite.pragma('journal_mode', { simple: true })).toBe('wal');
        sqlite.pragma('wal_checkpoint(TRUNCATE)');
        sqlite.close();

        expect(fileContains(MARKER)).toBe(false);
        expect(fileContains('SQLite format 3')).toBe(false);
    });

    it('opens an encrypted file with its key', async () => {
        const first = await createPlainDatabase();
        await first.encryptionService.encryptDatabase(KEY);
        first.sqlite.close();

        const { sqlite, encryptionState } = await openDatabase(KEY);

        expect(encryptionState.encrypted).toBe(true);
        expect(titles(sqlite)).toHaveLength(500);
        sqlite.close();
    });

    it('refuses an encrypted file without the key, and with another key', async () => {
        const first = await createPlainDatabase();
        await first.encryptionService.encryptDatabase(KEY);
        first.sqlite.close();
        const sizeBefore = statSync(databaseFile).size;

        await expect(openDatabase(null)).rejects.toThrow(DATABASE_UNREADABLE);
        await expect(openDatabase(OTHER_KEY)).rejects.toThrow(DATABASE_UNREADABLE);

        // A failed attempt leaves the file as it was.
        expect(statSync(databaseFile).size).toBe(sizeBefore);
        const { sqlite } = await openDatabase(KEY);
        expect(titles(sqlite)).toHaveLength(500);
        sqlite.close();
    });

    it('opens a plain file even when a key is given, and says it is plain', async () => {
        // The state left behind when the app stops between saving the key and encrypting.
        const first = await createPlainDatabase();
        first.sqlite.close();

        const { sqlite, encryptionState } = await openDatabase(KEY);

        expect(encryptionState.encrypted).toBe(false);
        expect(titles(sqlite)).toHaveLength(500);
        sqlite.close();
    });

    it('decrypts back to a plain file with every record', async () => {
        const { sqlite, encryptionService } = await createPlainDatabase();
        await encryptionService.encryptDatabase(KEY);

        await encryptionService.decryptDatabase();

        expect(await encryptionService.getDatabaseEncrypted()).toBe(false);
        sqlite.pragma('wal_checkpoint(TRUNCATE)');
        sqlite.close();
        expect(fileContains(MARKER)).toBe(true);

        const reopened = await openDatabase(null);
        expect(titles(reopened.sqlite)).toHaveLength(500);
        reopened.sqlite.close();
    });

    it('rejects a key that is not 64 hex characters', async () => {
        const { sqlite, encryptionService } = await createPlainDatabase();

        await expect(encryptionService.encryptDatabase("x'; ATTACH DATABASE 'evil.db' AS e; --")).rejects.toThrow(
            'Invalid database key',
        );
        expect(await encryptionService.getDatabaseEncrypted()).toBe(false);
        sqlite.close();
    });

    it.skipIf(process.platform === 'win32')('keeps the database file readable by its owner only', async () => {
        const { sqlite } = await createPlainDatabase();

        expect(statSync(databaseFile).mode & 0o777).toBe(0o600);
        sqlite.close();
    });
});
