import { ipcMain } from 'electron';
import { TrackItemRaw } from '../../app/task-analyser.utils';
import { dbClient } from '../../drizzle/dbClient';
import { NewTrackItem, TrackItem } from '../../drizzle/schema';
import { State } from '../../enums/state';
import { TrackItemType } from '../../enums/track-item-type';
import { appEmitter } from '../../utils/appEmitter';
import { logManager } from '../../utils/log-manager';
import { onTrustedIpc } from '../../utils/trusted-ipc';

const logger = logManager.getLogger('watchAndSetLogTrackItemCleanup');

let currentLogItem: NewTrackItem | null = null;

let lastState: State = State.Online;

const offlineStates = [State.Idle, State.Offline];

async function cutLogTrackItem(state: State) {
    const now = Date.now();
    logger.debug(`State changed to ${state}=>${now}`);

    if (!currentLogItem) {
        logger.debug('No log item to cut');
        lastState = state;
        return;
    }

    // we dont want to trigger new cut when state changes from Idle to Offline

    if (lastState === State.Online && offlineStates.includes(state)) {
        // When state changes from Online to Idle or Offline, insert the current log item and create a new one if needed
        const itemToInsert = {
            ...currentLogItem,
            endDate: now,
        };

        await dbClient.insertTrackItemInternal(itemToInsert);
    } else if (state === State.Online) {
        currentLogItem.beginDate = now;
    }

    lastState = state;
}

async function stopRunningLogTrackItem(endDate: number) {
    logger.debug('stopRunningLogTrackItem');

    if (!currentLogItem) {
        logger.debug('No log item to stop');
        return;
    }

    await dbClient.saveRunningLogItemReference(null);

    // Insert the item with the updated endDate rather than updating it
    const itemToInsert = {
        ...currentLogItem,
        endDate,
    };

    await dbClient.insertTrackItemInternal(itemToInsert);
    currentLogItem = null;
    appEmitter.emit('log-items-changed');
}

const optionalString = (value: unknown) => (typeof value === 'string' ? value : undefined);

/** A task as the page sends it. Only its text fields are taken over. */
function toTrackItemRaw(value: unknown): TrackItemRaw {
    const item: Record<string, unknown> = typeof value === 'object' && value !== null ? { ...value } : {};
    return {
        app: optionalString(item.app),
        title: optionalString(item.title),
        color: optionalString(item.color),
    };
}

async function createNewRunningLogTrackItem(rawItem: TrackItemRaw) {
    logger.debug('createNewRunningLogTrackItem', rawItem);

    const now = Date.now();

    await stopRunningLogTrackItem(now);

    const newLogItem: NewTrackItem = {
        taskName: TrackItemType.LogTrackItem,
        app: rawItem.app || 'unknown',
        title: rawItem.title || 'unknown',
        color: rawItem.color,
        beginDate: now,
        endDate: now,
    };

    currentLogItem = newLogItem;

    await dbClient.saveRunningLogItemReference(currentLogItem);
    appEmitter.emit('log-items-changed');
}

export async function getOngoingLogTrackItem() {
    if (!currentLogItem) {
        return null;
    }

    return { ...currentLogItem, endDate: Date.now() } as TrackItem;
}

export async function watchAndSetLogTrackItem() {
    const runningLogItem = await dbClient.getRunningLogItemAsJson();

    if (runningLogItem) {
        currentLogItem = { ...runningLogItem, beginDate: Date.now() };
    }

    appEmitter.on('state-changed', async (state) => {
        await cutLogTrackItem(state);
    });

    onTrustedIpc('start-new-log-item', async (_, rawItem) => {
        await createNewRunningLogTrackItem(toTrackItemRaw(rawItem));
    });

    onTrustedIpc('end-running-log-item', async () => {
        await stopRunningLogTrackItem(Date.now());
    });

    appEmitter.on('start-new-log-item2', async (rawItem) => {
        logger.debug('start-new-log-item2 event');
        await createNewRunningLogTrackItem(rawItem);
    });
}

const saveOngoingTrackItem = async () => {
    if (currentLogItem) {
        currentLogItem.endDate = Date.now();
        await dbClient.insertTrackItemInternal(currentLogItem);
        currentLogItem = null;
    }
};

export async function watchAndSetLogTrackItemCleanup() {
    appEmitter.removeAllListeners('state-changed');
    appEmitter.removeAllListeners('start-new-log-item2');
    ipcMain.removeAllListeners('start-new-log-item');
    ipcMain.removeAllListeners('end-running-log-item');
    await saveOngoingTrackItem();
    currentLogItem = null;
}
