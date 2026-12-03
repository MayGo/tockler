import { app } from 'electron';
import { chmodSync, mkdirSync } from 'fs';
import * as os from 'os';
import * as path from 'path';

import isDevelopment from 'electron-is-dev';
import Store from 'electron-store';

// Set a different app name in development mode
if (isDevelopment) {
    const appName = 'TocklerDev';
    app.setName(appName);
    const appData = app.getPath('appData');
    app.setPath('userData', path.join(appData, appName));
    console.warn(`App name set to: ${app.name}`);
}

let root = path.join(__dirname, '..');

let useRealDataInDev = false;
let userDir =
    isDevelopment && useRealDataInDev
        ? `/Users/${os.userInfo().username}/Library/Application Support/Tockler`
        : app.getPath('userData');

console.debug('User dir is:' + userDir);

const isWin = os.platform() === 'win32';

/**
 * Everything Tockler records sits in the data folder. Close it to the other accounts of the computer: on
 * Linux a config folder is often readable by everyone. Windows keeps profiles apart with its own ACLs.
 */
export function restrictDataFolder() {
    if (isWin) {
        return;
    }
    try {
        mkdirSync(userDir, { recursive: true, mode: 0o700 });
        chmodSync(userDir, 0o700);
    } catch (error) {
        console.error('Could not restrict the data folder to its owner:', error);
    }
}

interface StoreType {
    usePurpleTrayIcon: boolean;
    openAtLogin: boolean;
    isLoggingEnabled: boolean;
    isAutoUpdateEnabled: boolean;
    isCrashReportingEnabled: boolean;
    macAutoHideMenuBarEnabled: boolean;
    windowsize: {
        width: number;
        height: number;
        x?: number;
        y?: number;
    };
    wasMaximizedOrFullScreen: boolean;
    selectedTheme: string;
    isNativeThemeEnabled: boolean;
    /** Set once local storage was copied from the file:// page. See app/move-page-storage.ts. */
    pageStorageMoved: boolean;
    /** Left behind by versions that had usage statistics. Deleted at start. */
    analyticsClientId: string;
    /** Set while the database is locked or being locked. See app/database-lock.ts. */
    databaseLock: {
        /** The database key, wrapped by the operating system's secret store. Base64. */
        wrappedKey: string;
        /** False while the lock is being taken off again. */
        enabled: boolean;
    };
}

const persisted = new Store<StoreType>();

const getIcon = (winFileName: string, macFileName: string) => {
    // TODO: think something better. So we can remove - 'shared/**/*' from electron-builder.yml
    return path.join(root, isWin ? `shared/img/icon/win/${winFileName}` : `shared/img/icon/mac/${macFileName}`);
};

export const getTrayIcon = () => {
    const usePurpleTrayIcon = persisted.get('usePurpleTrayIcon');
    return getIcon(
        'tockler_icon_big.ico',
        usePurpleTrayIcon ? 'tockler_icon_tray.png' : 'tockler_icon_trayTemplate.png',
    );
};

export const config = {
    iconTray: getTrayIcon(),
    iconTrayUpdate: getIcon('tockler_icon_big_update.ico', 'tockler_icon_tray_updateTemplate.png'),
    iconNotification: getIcon('tockler_icon_big.ico', 'tockler_icon_big.png'),
    iconWindow: getIcon('tockler_icon_big.ico', 'tockler_icon_big.png'),

    // a flag to whether the app is running in development mode
    isDev: isDevelopment,

    // enable tray icon for dev mode
    trayEnabledInDev: true,

    databaseConfig: {
        database: 'bdgt',
        username: 'username',
        password: 'password',
        outputPath: path.join(userDir, 'tracker.db'),
    },
    persisted,
};
