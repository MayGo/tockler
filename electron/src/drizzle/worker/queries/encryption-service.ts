import { closeSync, openSync, readSync } from 'fs';
import { encryptionState, keyPragma, outputPath, restrictDatabaseFiles, sqlite } from '../db';

/** The first bytes of every plain SQLite file. An encrypted file starts with random-looking bytes. */
const PLAIN_HEADER = 'SQLite format 3\u0000';

function fileIsPlain() {
    const header = Buffer.alloc(PLAIN_HEADER.length);
    const fd = openSync(outputPath, 'r');
    try {
        readSync(fd, header, 0, header.length, 0);
    } finally {
        closeSync(fd);
    }
    return header.toString('latin1') === PLAIN_HEADER;
}

/**
 * Rewrites every page of the database file under a new key, or under none.
 * The rewrite goes through a rollback journal, which SQLite replays if the app dies half way. That journal
 * is the documented way to encrypt a plain file, so write-ahead logging is switched off for the duration.
 */
function rewriteWithKey(rekey: string) {
    sqlite.pragma('wal_checkpoint(TRUNCATE)');
    const journalMode = sqlite.pragma('journal_mode = DELETE', { simple: true });
    if (journalMode !== 'delete') {
        throw new Error(`Could not leave write-ahead logging (journal mode is ${String(journalMode)})`);
    }
    try {
        sqlite.pragma(rekey);
    } finally {
        sqlite.pragma('journal_mode = WAL');
        restrictDatabaseFiles();
    }
}

async function getDatabaseEncrypted() {
    return encryptionState.encrypted;
}

/** Encrypts the open database in place. Afterwards the file opens only with `key`. */
async function encryptDatabase(key: string) {
    if (encryptionState.encrypted) {
        return true;
    }
    rewriteWithKey(keyPragma('rekey', key));
    if (fileIsPlain()) {
        throw new Error('The database file is still plain after encrypting it');
    }
    encryptionState.encrypted = true;
    return true;
}

/** Writes the open database back as a plain SQLite file. */
async function decryptDatabase() {
    if (!encryptionState.encrypted) {
        return false;
    }
    rewriteWithKey("rekey=''");
    if (!fileIsPlain()) {
        throw new Error('The database file is still encrypted after decrypting it');
    }
    encryptionState.encrypted = false;
    return false;
}

export const encryptionService = {
    getDatabaseEncrypted,
    encryptDatabase,
    decryptDatabase,
};

export type EncryptionService = typeof encryptionService;
