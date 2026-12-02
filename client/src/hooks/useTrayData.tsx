import { DateTime } from 'luxon';
import { useEffect, useState } from 'react';
import { ITrackItem } from '../@types/ITrackItem';
import { getTodayTimerange } from '../components/Timeline/timeline.utils';
import { TrackItemType } from '../enum/TrackItemType';
import { Logger } from '../logger';
import { ElectronEventEmitter } from '../services/ElectronEventEmitter';
import { getRunningLogItem } from '../services/settings.api';
import { findAllDayItems, findFirstChunkLogItems } from '../services/trackItem.api';

export const useTrayData = () => {
    const [isLoading, setIsLoading] = useState(false);
    const [statusItems, setStatusItems] = useState<ITrackItem[]>([]);
    const [logItems, setLogItems] = useState<ITrackItem[]>([]);
    const [runningLogItem, setRunningLogItem] = useState<ITrackItem>();

    // The main process announces started/stopped log items once they are saved; reload the list then.
    useEffect(() => {
        const onLogItemsChanged = () => {
            void fetchLogItems();
            void fetchRunningLogItem();
        };

        ElectronEventEmitter.on('log-items-changed', onLogItemsChanged);

        return () => {
            ElectronEventEmitter.off('log-items-changed', onLogItemsChanged);
        };
        // The fetchers only call state setters and the API, so the first render's copies are fine.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    async function fetchStatusItems() {
        // The dial covers up to the last 24 hours, which reach into yesterday.
        const [, endOfToday] = getTodayTimerange();
        const timerange = [DateTime.now().minus({ hours: 24 }), endOfToday];
        Logger.debug('TrayApp - Loading status items:', JSON.stringify(timerange));

        try {
            // Only fetch status items
            const items = await findAllDayItems(timerange[0], timerange[1], TrackItemType.StatusTrackItem);
            setStatusItems(items);
            return items;
        } catch (error) {
            Logger.error('Error fetching status items:', error);
            return [];
        }
    }

    async function fetchLogItems() {
        Logger.debug('TrayApp - Loading log items');

        try {
            const items = await findFirstChunkLogItems();
            setLogItems(items);
            // Logger.debug('TrayApp - Log items loaded:', items);
            return items;
        } catch (error) {
            Logger.error('Error fetching log items:', error);
            return [];
        }
    }

    async function fetchRunningLogItem() {
        Logger.debug('TrayApp - Loading running log item');

        try {
            const logItem = await getRunningLogItem();
            setRunningLogItem(logItem);
            Logger.debug('TrayApp - Running log item loaded:', logItem);
            return logItem;
        } catch (error) {
            Logger.error('Error fetching running log item:', error);
            return undefined;
        }
    }

    // Fetch both status and log items
    async function refreshData() {
        // Prevent multiple simultaneous refreshes
        if (isLoading) {
            Logger.debug('Already loading data, skipping refresh');
            return;
        }

        setIsLoading(true);
        Logger.debug('Starting data refresh');

        try {
            await Promise.all([fetchStatusItems(), fetchLogItems(), fetchRunningLogItem()]);
            Logger.debug('Data refresh completed');
        } catch (error) {
            Logger.error('Error during data refresh:', error);
        } finally {
            setIsLoading(false);
        }
    }

    return {
        isLoading,
        statusItems,
        logItems,
        runningLogItem,
        setRunningLogItem,
        fetchStatusItems,
        fetchLogItems,
        fetchRunningLogItem,
        refreshData,
    };
};
