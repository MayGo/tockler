import { app, ipcMain } from 'electron';
import log from 'electron-log/main';
import { getAppIcons, watchAppIcons } from './app/app-icons';
import AppManager from './app/app-manager';
import AppUpdater from './app/app-updater';
import { getDatabaseLock, setDatabaseLock } from './app/database-lock';
import { exportFile, exportReport } from './app/exportFile';
import { showNotificationWindow } from './app/notification-window';
import { loadRecordingSettings, saveRecordingSettings } from './app/recording-settings';
import { saveRecoveryKey } from './app/recovery-key';
import { countItemsOlderThan, deleteExpiredItems } from './app/retention';
import { taskAnalyser } from './app/task-analyser';
import WindowManager, { sendToMainWindow, sendToTrayWindow } from './app/window-manager';
import { getLastItemsAll, getOngoingItemWithDuration } from './background/background.utils';
import { isRecordingPaused, restartBackgroundJob, setRecordingPaused } from './background/initBackgroundJob';
import { dbClient } from './drizzle/dbClient';
import { ItemGroupKey, OrderByKey, REPORT_KINDS, ReportKind } from './drizzle/query.utils';
import { NewCategory, TrackItem } from './drizzle/schema';
import { InvokeChannel } from './ipc-channels';
import { appEmitter } from './utils/appEmitter';
import { managedPolicy } from './utils/managed-policy';
import { setupMainHandler } from './utils/setupMainHandler';

/** The settings the page saves by name. Other rows of the Settings table belong to the main process. */
const PAGE_SETTINGS = new Set(['WORK_SETTINGS', 'DATA_SETTINGS', 'ANALYSER_SETTINGS']);

const assertPageSetting = (name: unknown) => {
    if (typeof name !== 'string' || !PAGE_SETTINGS.has(name)) {
        throw new Error(`Unknown setting: ${String(name)}`);
    }
};

const THEMES = new Set(['light', 'dark']);

const notifyPausedChanged = () => {
    if (WindowManager.menubar?.window) {
        sendToTrayWindow('recording-paused-changed');
    }
    if (WindowManager.mainWindow) {
        sendToMainWindow('recording-paused-changed');
    }
};

const settingsActions = {
    'get-app-version': async () => {
        return app.getVersion();
    },
    getLogFilePath: async () => {
        return log.transports.file.getFile().path;
    },
    fetchAnalyserSettingsJsonString: async () => {
        return dbClient.fetchAnalyserSettingsJsonString();
    },
    updateByName: async (payload: { name: string; jsonData: string }) => {
        assertPageSetting(payload.name);
        if (payload.name === 'WORK_SETTINGS') {
            setTimeout(() => {
                sendToTrayWindow('WORK_SETTINGS_UPDATED');
            }, 1000);
        }

        return dbClient.updateByName(payload.name, payload.jsonData);
    },
    getRunningLogItemAsJson: async () => {
        return dbClient.getRunningLogItemAsJson();
    },
    updateByNameDataSettings: async (payload: { name: string; jsonData: string }) => {
        assertPageSetting(payload.name);
        const result = await dbClient.updateByName(payload.name, payload.jsonData);
        await restartBackgroundJob();
        return result;
    },

    fetchWorkSettingsJsonString: async () => {
        return dbClient.fetchWorkSettingsJsonString();
    },

    fetchDataSettingsJsonString: async () => {
        return dbClient.fetchDataSettingsJsonString();
    },
    saveThemeAndNotify: async (payload: { theme: string }) => {
        if (!THEMES.has(payload?.theme)) {
            throw new Error('Unknown theme');
        }
        AppManager.saveThemeAndNotify(payload.theme);
    },
    notifyUser: async (payload: { durationMs: number }) => {
        void showNotificationWindow(payload.durationMs);
    },
    getManagedPolicy: async () => {
        return managedPolicy;
    },
    getRecordingSettings: async () => {
        return loadRecordingSettings();
    },
    saveRecordingSettings: async (payload: unknown) => {
        const saved = await saveRecordingSettings(payload);
        await deleteExpiredItems();
        return saved;
    },
    countItemsOlderThan: async (payload: { days: number }) => {
        if (!Number.isInteger(payload?.days) || payload.days < 1) {
            throw new Error('Expected a number of days');
        }
        return countItemsOlderThan(payload.days);
    },
    getRecordingPaused: async () => {
        return isRecordingPaused();
    },
    setRecordingPaused: async (payload: { paused: boolean }) => {
        if (typeof payload?.paused !== 'boolean') {
            throw new Error('Expected paused to be true or false');
        }
        const paused = await setRecordingPaused(payload.paused);
        WindowManager.tray?.setToolTip(paused ? 'Tockler: recording is paused' : 'Tockler');
        notifyPausedChanged();
        return paused;
    },
    checkForUpdates: async () => {
        await AppUpdater.checkForUpdatesManual();
    },
    getDatabaseLock: async () => {
        return getDatabaseLock();
    },
    setDatabaseLock: async (payload: { locked: boolean }) => {
        if (typeof payload?.locked !== 'boolean') {
            throw new Error('Expected locked to be true or false');
        }
        return setDatabaseLock(payload.locked);
    },
    saveRecoveryKey: async () => {
        return saveRecoveryKey();
    },
    getTaskAnalyserEnabled: async () => {
        return taskAnalyser.isEnabled;
    },
    setTaskAnalyserEnabled: async (payload: { enabled: boolean }) => {
        await taskAnalyser.setEnabled(payload.enabled);
        return taskAnalyser.isEnabled;
    },
};

const appSettingsActions = {
    changeColorForApp: async (payload: { appName: string; color: string }) => {
        return dbClient.changeColorForApp(payload.appName, payload.color);
    },
    setCategoryForApp: async (payload: { appName: string; categoryId: number | null }) => {
        return dbClient.setCategoryForApp(payload.appName, payload.categoryId);
    },
    retrieveAllAppSettingsWithCategory: async () => {
        return dbClient.retrieveAllAppSettingsWithCategory();
    },
    setCategoryForApps: async (payload: { appNames: string[]; categoryId: number | null }) => {
        return dbClient.setCategoryForApps(payload.appNames, payload.categoryId);
    },
    getAppIcons: async (payload: { names: string[] }) => {
        return getAppIcons(payload?.names);
    },
};

const categoryActions = {
    getCategories: async () => {
        return dbClient.getCategories();
    },
    createCategory: async (payload: NewCategory) => {
        return dbClient.createCategory(payload);
    },
    updateCategory: async (payload: { id: number; category: Partial<NewCategory> }) => {
        return dbClient.updateCategory(payload.id, payload.category);
    },
    deleteCategory: async (payload: { id: number }) => {
        return dbClient.deleteCategory(payload.id);
    },
};

const expectYear = (year: number) => {
    if (!Number.isInteger(year) || year < 1970 || year > 9999) {
        throw new Error('Expected a year');
    }
    return year;
};

const trackItemActions = {
    findAllDayItems: async ({ from, to, taskName }: { from: string; to: string; taskName: string }) => {
        const data = await dbClient.findAllDayItemsDb(from, to, taskName);

        const lastItems = await getLastItemsAll({ from, to, taskName });
        return [...data, ...lastItems];
    },

    createTrackItem: async (payload: { trackItem: TrackItem }) => {
        return dbClient.createTrackItem(payload.trackItem);
    },
    updateTrackItem: async (payload: { trackItem: TrackItem; trackItemId: number }) => {
        return dbClient.updateTrackItemDb(payload.trackItem, payload.trackItemId);
    },
    updateTrackItemColor: async (payload: { appName: string; color: string }) => {
        return dbClient.updateTrackItemColor(payload.appName, payload.color);
    },
    deleteByIds: async (payload: { trackItemIds: number[] }) => {
        return dbClient.deleteByIds(payload.trackItemIds);
    },
    searchFromItems: async (payload: {
        from: string;
        to: string;
        taskName: string;
        searchStr: string;
        paging: { limit: number; offset: number; sortByKey?: OrderByKey; sortByOrder?: 'asc' | 'desc' };
        sumTotal: boolean;
    }) => {
        const { from, to, taskName, searchStr, paging, sumTotal } = payload;
        return dbClient.findAllItems(from, to, taskName, searchStr, paging, sumTotal);
    },
    groupItems: async (payload: {
        from: string;
        to: string;
        taskName: string;
        searchStr: string;
        groupBy: ItemGroupKey;
        limit?: number;
    }) => {
        const { from, to, taskName, searchStr, groupBy, limit } = payload;
        return dbClient.findItemGroups(from, to, taskName, searchStr, groupBy, limit);
    },
    exportFromItems: async (payload: {
        from: string;
        to: string;
        taskName: string;
        searchStr: string;
        format?: 'csv' | 'json';
    }) => {
        const { from, to, taskName, searchStr } = payload;
        const format = payload.format === 'json' ? 'json' : 'csv';

        const results = await dbClient.findItemsForExport(from, to, taskName, searchStr);
        return exportFile(from, to, taskName, results, format);
    },
    exportReport: async (payload: { from: number; to: number; kind: ReportKind }) => {
        const { from, to, kind } = payload;
        if (!REPORT_KINDS.includes(kind) || !Number.isFinite(from) || !Number.isFinite(to)) {
            throw new Error('Unknown report');
        }
        return exportReport({ from, to, kind, rows: await dbClient.findReportRows(from, to, kind) });
    },
    getWrapped: async (payload: { year: number }) => dbClient.findWrapped(expectYear(payload?.year)),
    getWrappedPatterns: async (payload: { year: number; withTitles: unknown }) =>
        dbClient.findWrappedPatterns(expectYear(payload?.year), payload.withTitles === true),
    findFirstChunkLogItems: async () => {
        const items = await dbClient.findFirstChunkLogItemsDb();
        const ongoingLogItem = await getOngoingItemWithDuration();

        if (ongoingLogItem) {
            items.push(ongoingLogItem);
        }

        return items;
    },
};

// Exactly the channels the preload script lets the page invoke: a missing or extra action fails the build.
// The payload types are the page's side of the contract; nothing from the page is trusted to match them.
// oxlint-disable-next-line typescript/no-explicit-any
const actions: Record<InvokeChannel, (payload: any) => Promise<unknown>> = {
    ...settingsActions,
    ...appSettingsActions,
    ...trackItemActions,
    ...categoryActions,
};

const forwardLogItemChanges = () => {
    appEmitter.on('log-items-changed', () => {
        if (WindowManager.menubar?.window) {
            sendToTrayWindow('log-items-changed');
        }
        if (WindowManager.mainWindow) {
            sendToMainWindow('log-items-changed');
        }
    });
};

export const initIpcActions = () => {
    forwardLogItemChanges();
    watchAppIcons();
    setupMainHandler(ipcMain, actions);
};
