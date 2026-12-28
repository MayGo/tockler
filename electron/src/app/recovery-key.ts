import { dialog } from 'electron';
import { readFile, writeFile } from 'fs/promises';
import { dbClient } from '../drizzle/dbClient';
import { loadDatabaseKey, readStoredLock } from './database-key';

const FILTERS = [{ name: 'Text', extensions: ['txt'] }];

const recoveryText = (key: string) =>
    [
        'Tockler recovery key',
        '',
        key,
        '',
        'Whoever has this key and a copy of tracker.db can read everything Tockler recorded.',
        'Keep it somewhere safe and away from this computer. It stops working once the database is unlocked,',
        'and locking it again makes a new one.',
        '',
    ].join('\n');

/** The key in the text of a recovery file, or null. */
export const findRecoveryKey = (text: string) => /\b[0-9a-f]{64}\b/.exec(text.toLowerCase())?.[0] ?? null;

/**
 * Asks where to write the key of the locked database. The key goes from the system's secret store into the
 * file and never to the page. Resolves with whether a file was written.
 */
export async function saveRecoveryKey(): Promise<boolean> {
    const isLocked = readStoredLock() !== null && (await dbClient.getDatabaseEncrypted());
    const key = isLocked ? await loadDatabaseKey() : null;
    if (!key) {
        throw new Error('The database is not locked');
    }
    const { canceled, filePath } = await dialog.showSaveDialog({
        title: 'Save the recovery key',
        // macOS shows no title on this dialog, only the message.
        message: 'Save the recovery key and keep it away from this computer.',
        defaultPath: 'Tockler recovery key.txt',
        filters: FILTERS,
    });
    if (canceled || !filePath) {
        return false;
    }
    await writeFile(filePath, recoveryText(key), { mode: 0o600 });
    return true;
}

/** Asks for a recovery file. Resolves with its key, or null when none was chosen or it holds no key. */
export async function chooseRecoveryKey(): Promise<string | null> {
    const { filePaths } = await dialog.showOpenDialog({
        title: 'Open the recovery key',
        properties: ['openFile'],
        filters: [...FILTERS, { name: 'All Files', extensions: ['*'] }],
    });
    if (!filePaths[0]) {
        return null;
    }
    const text = await readFile(filePaths[0], 'utf8').catch(() => '');
    return findRecoveryKey(text);
}
