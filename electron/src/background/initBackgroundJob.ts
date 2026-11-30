import { dbClient } from '../drizzle/dbClient';
import { logManager } from '../utils/log-manager';
import { watchForBreakNotification, watchForBreakNotificationCleanup } from './watchBreak/watchForBreakNotification';
import { watchAndPropagateState, watchAndPropagateStateCleanup } from './watchStates/watchAndPropagateState';
import { watchForIdleState, watchForIdleStateCleanup } from './watchStates/watchForIdleState';
import { watchForPowerState, watchForPowerStateCleanup } from './watchStates/watchForPowerState';
import { watchAndSetAppTrackItem, watchAndSetAppTrackItemCleanup } from './watchTrackItems/watchAndSetAppTrackItem';
import { watchAndSetLogTrackItem, watchAndSetLogTrackItemCleanup } from './watchTrackItems/watchAndSetLogTrackItem';
import {
    watchAndSetStatusTrackItem,
    watchAndSetStatusTrackItemCleanup,
} from './watchTrackItems/watchAndSetStatusTrackItem';

let logger = logManager.getLogger('BackgroundJob');

export async function initBackgroundJob() {
    logger.debug('Init background service.');
    const dataSettings = await dbClient.fetchDataSettings();
    logger.debug('With settings:', dataSettings);

    const { idleAfterSeconds, backgroundJobInterval } = dataSettings;

    watchForIdleState(idleAfterSeconds);
    watchForPowerState();
    watchAndPropagateState();

    watchAndSetStatusTrackItem();
    watchAndSetAppTrackItem(backgroundJobInterval);
    await watchAndSetLogTrackItem();

    await watchForBreakNotification();
}

export async function cleanupBackgroundJob() {
    logger.debug('Cleaning up background job');

    watchForIdleStateCleanup();
    watchForPowerStateCleanup();
    watchAndPropagateStateCleanup();

    await watchAndSetStatusTrackItemCleanup();
    await watchAndSetAppTrackItemCleanup();
    await watchAndSetLogTrackItemCleanup();

    watchForBreakNotificationCleanup();
}

let pendingRestart: Promise<void> = Promise.resolve();

/**
 * Applies changed settings. Starting the job again without stopping it first would stack a second set of
 * watchers and record every track item twice. Calls run one after another.
 */
export function restartBackgroundJob() {
    pendingRestart = pendingRestart
        .catch(() => undefined)
        .then(async () => {
            await cleanupBackgroundJob();
            await initBackgroundJob();
        });
    return pendingRestart;
}
