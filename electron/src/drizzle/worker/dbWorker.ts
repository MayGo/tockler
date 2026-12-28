import { parentPort } from 'worker_threads';
import { WorkerActionArgs, WorkerActionReturns, WorkerServices } from '../dbTypes';
import { dbService } from './dbService';
import { appSettingService } from './queries/app-setting-service';
import { categoryService } from './queries/category-service';
import { encryptionService } from './queries/encryption-service';
import { settingsService } from './queries/settings-service';
import { trackItemService } from './queries/track-item-service';
import { trackItemDb } from './queries/trackItem.db';
import { wrappedService } from './queries/wrapped-service';

const actions: {
    [K in keyof WorkerServices]: (...args: WorkerActionArgs[K]) => Promise<WorkerActionReturns[K]>;
} = Object.assign(
    {},
    trackItemService,
    appSettingService,
    settingsService,
    trackItemDb,
    dbService,
    categoryService,
    encryptionService,
    wrappedService,
);

// Messages and results are not logged: they are the user's window titles and URLs.
parentPort!.on(
    'message',
    async <K extends keyof WorkerActionArgs>(msg: { id: number; action: K; args: WorkerActionArgs[K] }) => {
        const { id, action, args } = msg;

        try {
            const result = await actions[action](...args);
            parentPort!.postMessage({ id, result });
        } catch (error: any) {
            console.warn(`dbWorker: ${String(action)} failed:`, error?.message);
            parentPort!.postMessage({ id, error: error.message });
        }
    },
);
