/**
 * Every IPC name the page may use. The preload script refuses anything that is not listed here, so a
 * script that ends up running in a window cannot reach a handler the UI itself never calls.
 * This file is bundled into the preload script: keep it free of imports.
 */

/** Request and response: `ipcRenderer.invoke` in the page, `ipcMain.handle` in the main process. */
export const INVOKE_CHANNELS = [
    'get-app-version',
    // Settings
    'getLogFilePath',
    'fetchAnalyserSettingsJsonString',
    'updateByName',
    'getRunningLogItemAsJson',
    'updateByNameDataSettings',
    'fetchWorkSettingsJsonString',
    'fetchDataSettingsJsonString',
    'saveThemeAndNotify',
    'notifyUser',
    'getManagedPolicy',
    'getRecordingSettings',
    'saveRecordingSettings',
    'countItemsOlderThan',
    'getRecordingPaused',
    'setRecordingPaused',
    'checkForUpdates',
    'getTaskAnalyserEnabled',
    'setTaskAnalyserEnabled',
    'getDatabaseLock',
    'setDatabaseLock',
    'saveRecoveryKey',
    // Apps
    'changeColorForApp',
    'setCategoryForApp',
    'retrieveAllAppSettingsWithCategory',
    'setCategoryForApps',
    'getAppIcons',
    // Categories
    'getCategories',
    'createCategory',
    'updateCategory',
    'deleteCategory',
    // Track items
    'findAllDayItems',
    'createTrackItem',
    'updateTrackItem',
    'updateTrackItemColor',
    'deleteByIds',
    'searchFromItems',
    'groupItems',
    'exportFromItems',
    'exportReport',
    'findFirstChunkLogItems',
    'getWrapped',
    'getWrappedPatterns',
] as const;

export type InvokeChannel = (typeof INVOKE_CHANNELS)[number];

/** One way, page to main process. */
export const SEND_CHANNELS = [
    'close-app',
    'toggle-main-window',
    'openAtLoginChanged',
    'nativeThemeChanged',
    'usePurpleTrayIconChanged',
    'start-new-log-item',
    'end-running-log-item',
] as const;

export type SendChannel = (typeof SEND_CHANNELS)[number];

/** One way, main process to page. */
export const RECEIVE_CHANNELS = [
    'activeThemeChanged',
    'WORK_SETTINGS_UPDATED',
    'side:preferences',
    'log-items-changed',
    'recording-paused-changed',
    'main-window-focus',
    'main-window-focus-maximized',
] as const;

export type ReceiveChannel = (typeof RECEIVE_CHANNELS)[number];

/** Channels the preload script uses for its own bridge functions. The page cannot name them. */
export const CONFIG_GET_CHANNEL = 'config-get';
export const CONFIG_SET_CHANNEL = 'config-set';
export const OPEN_EXTERNAL_CHANNEL = 'open-external';

/** Keys of config.json the page may read. Everything else in that file stays in the main process. */
export const READABLE_CONFIG_KEYS = [
    'selectedTheme',
    'isNativeThemeEnabled',
    'isLoggingEnabled',
    'openAtLogin',
    'isAutoUpdateEnabled',
    'isCrashReportingEnabled',
    'usePurpleTrayIcon',
    'macAutoHideMenuBarEnabled',
] as const;

export type ReadableConfigKey = (typeof READABLE_CONFIG_KEYS)[number];

/** Keys the page may write. All of them are on/off switches in Settings. */
export const WRITABLE_CONFIG_KEYS = [
    'isNativeThemeEnabled',
    'isLoggingEnabled',
    'openAtLogin',
    'isAutoUpdateEnabled',
    'isCrashReportingEnabled',
    'usePurpleTrayIcon',
    'macAutoHideMenuBarEnabled',
] as const satisfies readonly ReadableConfigKey[];

export type WritableConfigKey = (typeof WRITABLE_CONFIG_KEYS)[number];

const includes = <T extends string>(list: readonly T[], value: unknown): value is T =>
    typeof value === 'string' && (list as readonly string[]).includes(value);

export const isInvokeChannel = (value: unknown): value is InvokeChannel => includes(INVOKE_CHANNELS, value);
export const isSendChannel = (value: unknown): value is SendChannel => includes(SEND_CHANNELS, value);
export const isReceiveChannel = (value: unknown): value is ReceiveChannel => includes(RECEIVE_CHANNELS, value);
export const isReadableConfigKey = (value: unknown): value is ReadableConfigKey =>
    includes(READABLE_CONFIG_KEYS, value);
export const isWritableConfigKey = (value: unknown): value is WritableConfigKey =>
    includes(WRITABLE_CONFIG_KEYS, value);

/** Anything else (file:, smb:, custom app schemes) could run local programs when handed to the OS. */
const EXTERNAL_URL_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

export const isSafeExternalUrl = (url: unknown): url is string => {
    if (typeof url !== 'string') {
        return false;
    }
    try {
        return EXTERNAL_URL_PROTOCOLS.has(new URL(url).protocol);
    } catch {
        return false;
    }
};
