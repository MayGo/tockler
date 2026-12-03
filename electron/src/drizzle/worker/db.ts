import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { chmodSync, existsSync } from 'fs';
import { workerData } from 'worker_threads';
import { DATABASE_KEY_PATTERN, DATABASE_UNREADABLE } from '../dbErrors';
import * as schema from '../schema';

interface WorkerData {
    outputPath: string;
    migrationsPath: string;
    /** Set when the database is locked. See app/database-lock.ts in the main process. */
    key: string | null;
}

const { outputPath, migrationsPath, key }: WorkerData = workerData;

/** Builds the pragma that sets or changes the key. The key is checked first, so it cannot break out of the quotes. */
export function keyPragma(pragma: 'key' | 'rekey', databaseKey: string) {
    if (!DATABASE_KEY_PATTERN.test(databaseKey)) {
        throw new Error('Invalid database key');
    }
    return `${pragma}='${databaseKey}'`;
}

function canRead(sqlite: Database.Database) {
    try {
        sqlite.prepare('SELECT count(*) FROM sqlite_master').get();
        return true;
    } catch {
        return false;
    }
}

const connect = () => new Database(outputPath, { timeout: 5000 });

/**
 * Opens the database with the key when there is one. A key can also arrive for a plain file: locking saves
 * the key first and encrypts second, so a crash in between leaves that pair behind. The main process
 * finishes the job once it learns the file is still plain.
 */
function openDatabase(): { sqlite: Database.Database; encrypted: boolean } {
    if (key) {
        const locked = connect();
        locked.pragma(keyPragma('key', key));
        if (canRead(locked)) {
            return { sqlite: locked, encrypted: true };
        }
        locked.close();
    }

    const plain = connect();
    if (canRead(plain)) {
        return { sqlite: plain, encrypted: false };
    }
    plain.close();

    throw new Error(
        key
            ? `${DATABASE_UNREADABLE}: the stored key does not open it.`
            : `${DATABASE_UNREADABLE}: it is locked and the key is missing, or the file is damaged.`,
    );
}

const opened = openDatabase();
const { sqlite } = opened;

/** Whether the file on disk is encrypted right now. Changed by the encryption service. */
export const encryptionState = { encrypted: opened.encrypted };

/** Only the owner reads the database. SQLite gives the -wal and -shm files the mode of the main file. */
export function restrictDatabaseFiles() {
    if (process.platform === 'win32') {
        return;
    }
    for (const file of [outputPath, `${outputPath}-wal`, `${outputPath}-shm`]) {
        try {
            if (existsSync(file)) {
                chmodSync(file, 0o600);
            }
        } catch (error) {
            console.error('Could not restrict a database file to its owner:', error);
        }
    }
}

restrictDatabaseFiles();

// Apply performance optimizations
sqlite.pragma('journal_mode = WAL'); // Use Write-Ahead Logging for better concurrency
sqlite.pragma('synchronous = NORMAL'); // Reduce synchronous disk writes (balance between safety and speed)
sqlite.pragma('cache_size = -64000'); // 64MB page cache (negative means kibibytes)
sqlite.pragma('foreign_keys = ON'); // Ensure data integrity
sqlite.pragma('temp_store = MEMORY'); // Store temporary tables and indices in memory
sqlite.pragma('mmap_size = 1000000000'); // 1GB memory-mapped I/O. Ignored for an encrypted database.

// Deleted records are overwritten with zeros, so they cannot be read back out of the file.
sqlite.pragma('secure_delete = ON');

// Additional performance optimizations
sqlite.pragma('page_size = 8192'); // Larger page size for better read performance (default is 4096)
sqlite.pragma('auto_vacuum = INCREMENTAL'); // Use incremental vacuum for better space management
sqlite.pragma('busy_timeout = 5000'); // Set busy timeout to prevent SQLITE_BUSY errors

restrictDatabaseFiles();

const db = drizzle(sqlite, { schema });

export { db, migrationsPath, outputPath, sqlite };
