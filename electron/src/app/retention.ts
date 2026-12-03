import { DateTime } from 'luxon';
import { dbClient } from '../drizzle/dbClient';
import { logManager } from '../utils/log-manager';
import { getRecordingRules } from './recording-settings';

const logger = logManager.getLogger('Retention');

const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

/** Whole days are kept: the cut is at the start of a day. */
const cutoff = (days: number) => DateTime.now().startOf('day').minus({ days }).toMillis();

export const countItemsOlderThan = (days: number) => dbClient.countItemsEndedBefore(cutoff(days));

/** Deletes what is older than the retention period, if there is one. */
export async function deleteExpiredItems() {
    const { retentionDays } = getRecordingRules();
    if (retentionDays <= 0) {
        return;
    }
    const deleted = await dbClient.deleteItemsEndedBefore(cutoff(retentionDays));
    if (deleted > 0) {
        logger.info(`Deleted ${deleted} records older than ${retentionDays} days`);
    }
}

export function startRetention() {
    const run = () => void deleteExpiredItems().catch((error) => logger.error('Deleting old records failed:', error));
    run();
    setInterval(run, CHECK_INTERVAL_MS);
}
