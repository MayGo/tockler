import { app } from 'electron';
import isDev from 'electron-is-dev';
import path from 'path';
import { Worker } from 'worker_threads';

import { loadDatabaseKey } from '../app/database-key';
import { config } from '../utils/config';
import { WorkerActionArgs, WorkerActionReturns } from './dbTypes';

const workerFilePath = path.resolve(__dirname, './dbWorker.js');

const outputPath = config.databaseConfig.outputPath;
const migrationsPath = isDev
    ? path.resolve(app.getAppPath(), 'src/drizzle/migrations')
    : path.join(__dirname, 'drizzle', 'migrations');

let messageId = 0;
const pending = new Map<number, { resolve: (value: any) => void; reject: (reason: Error) => void }>();

function rejectPending(error: Error) {
    for (const call of pending.values()) {
        call.reject(error);
    }
    pending.clear();
}

/** The worker thread that owns the database, started on the first call. Rejected when it could not start. */
let connection: Promise<Worker> | null = null;

async function startWorker() {
    // Waits for the app to be ready when the database is locked: the key comes from the system keychain.
    const key = await loadDatabaseKey();

    const worker = new Worker(workerFilePath, {
        workerData: { outputPath, migrationsPath, key },
    });

    // Messages are not logged: they are the user's window titles and URLs.
    worker.on('message', ({ id, result, error }) => {
        const call = pending.get(id);
        if (!call) return;
        pending.delete(id);
        if (error) {
            call.reject(new Error(error));
        } else {
            call.resolve(result);
        }
    });

    // The worker dies when it cannot open the database, for example with a wrong or missing key.
    // Fail every call until `resetDatabaseConnection`, instead of leaving them waiting for an answer.
    worker.on('error', (error) => {
        const failure = error instanceof Error ? error : new Error(String(error));
        const failed = Promise.reject<Worker>(failure);
        failed.catch(() => undefined);
        connection = failed;
        rejectPending(failure);
    });

    return worker;
}

function connect() {
    connection ??= startWorker();
    return connection;
}

/** Forget a failed start, so the next call tries to open the database again. */
export function resetDatabaseConnection() {
    connection = null;
}

async function callWorker<K extends keyof WorkerActionArgs>(
    action: K,
    args: WorkerActionArgs[K],
): Promise<WorkerActionReturns[K]> {
    const worker = await connect();
    const id = ++messageId;
    return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        worker.postMessage({ id, action, args });
    });
}

// Proxy client API
export const dbClient: {
    [K in keyof WorkerActionArgs]: (...args: WorkerActionArgs[K]) => Promise<WorkerActionReturns[K]>;
} = new Proxy({} as any, {
    get:
        (_, action: string) =>
        (...args: any[]) =>
            callWorker(action as any, args),
});
