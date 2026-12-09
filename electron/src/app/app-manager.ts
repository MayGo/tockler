import { app, dialog, ipcMain, nativeTheme, shell } from 'electron';
import { initIpcActions } from '../API';
import { dbClient, resetDatabaseConnection } from '../drizzle/dbClient';
import { isDatabaseUnreadable } from '../drizzle/dbErrors';
import {
    CONFIG_GET_CHANNEL,
    CONFIG_SET_CHANNEL,
    isReadableConfigKey,
    isSafeExternalUrl,
    isWritableConfigKey,
    OPEN_EXTERNAL_CHANNEL,
} from '../ipc-channels';
import { config } from '../utils/config';
import { logManager, setCrashReportsEnabled } from '../utils/log-manager';
import { managedSettingValue } from '../utils/managed-settings';
import { isTrustedSender, onTrustedIpc } from '../utils/trusted-ipc';
import { keepRecoveryKey, tryRecoveryKey } from './database-key';
import { getDistribution } from './distribution';
import { applyRequiredLock, finishInterruptedLockChange } from './database-lock';
import { chooseRecoveryKey } from './recovery-key';
import WindowManager, { sendToMainWindow, sendToTrayWindow } from './window-manager';

let logger = logManager.getLogger('AppManager');

const IS_NATIVE_THEME_ENABLED = 'isNativeThemeEnabled';
const NATIVE_THEME_CONFIG_CHANGED = 'nativeThemeChanged';
const USE_PURPLE_TRAY_ICON_CHANGED = 'usePurpleTrayIconChanged';
const THEME_CONFIG_KEY = 'selectedTheme';

const theThemeHasChanged = () => {
    AppManager.saveThemeAndNotify(AppManager.getNativeTheme());
};

export default class AppManager {
    static async init() {
        logger.info('Initializing Tockler');
        initIpcActions();
        AppManager.initBridgeEvents();

        await AppManager.openDatabase();
        logger.debug('Database initialized.');

        AppManager.initAppEvents();
        AppManager.setOpenAtLogin();
    }

    /**
     * Opens the database, and with a locked one keeps asking until it opens or the user quits.
     * A locked database that will not open is never replaced by a new one: the records are still in it.
     */
    static async openDatabase() {
        for (;;) {
            try {
                await dbClient.initDb();
                // The database is open either way. Without a stored key the next start asks for the file again.
                await keepRecoveryKey().catch((error) => logger.error('Could not store the recovery key:', error));
                await finishInterruptedLockChange();
                await applyRequiredLock();
                return;
            } catch (error) {
                // Anything else, a failed migration for one, is not about the lock and is not retried here.
                if (!isDatabaseUnreadable(error)) {
                    throw error;
                }
                tryRecoveryKey(null);
                logger.error('Could not open the locked database:', error instanceof Error ? error.message : error);

                const { response } = await dialog.showMessageBox({
                    type: 'error',
                    buttons: ['Try Again', 'Use Recovery Key…', 'Quit'],
                    defaultId: 0,
                    cancelId: 2,
                    title: 'Tockler',
                    message: 'Tockler could not unlock its database',
                    detail:
                        'The database is locked and its key is kept by the operating system. ' +
                        'Reading the key failed or was refused, so nothing is being recorded.\n\n' +
                        (error instanceof Error ? error.message : String(error)),
                });
                if (response === 1) {
                    tryRecoveryKey(await chooseRecoveryKey());
                } else if (response !== 0) {
                    app.exit(1);
                    // Nothing after this may run against a database that is not open.
                    return new Promise<void>(() => undefined);
                }
                resetDatabaseConnection();
            }
        }
    }

    /** What the preload script's own bridge functions talk to. Each checks who is asking and for what. */
    static initBridgeEvents() {
        ipcMain.on(CONFIG_GET_CHANNEL, (event, key: unknown) => {
            event.returnValue =
                isTrustedSender(event) && isReadableConfigKey(key)
                    ? (managedSettingValue(key) ?? config.persisted.get(key))
                    : undefined;
        });

        onTrustedIpc(CONFIG_SET_CHANNEL, (_event, key, value) => {
            // Every setting the page may change is an on/off switch.
            if (isWritableConfigKey(key) && typeof value === 'boolean' && managedSettingValue(key) === undefined) {
                config.persisted.set(key, value);
                if (key === 'isCrashReportingEnabled') {
                    setCrashReportsEnabled(value);
                }
            }
        });

        onTrustedIpc(OPEN_EXTERNAL_CHANNEL, (_event, url) => {
            if (isSafeExternalUrl(url)) {
                void shell.openExternal(url);
            } else {
                logger.warn('Refused to open a link that is not http, https or mailto');
            }
        });
    }

    static async destroy() {
        logger.info('Closing db connection');
        await dbClient.closeDb();
    }

    static initAppEvents() {
        logger.debug('Init app events.');

        onTrustedIpc('openAtLoginChanged', () => {
            AppManager.setOpenAtLogin();
        });

        const checkNativeThemeState = () => {
            if (config.persisted.get(IS_NATIVE_THEME_ENABLED)) {
                AppManager.setToggleNativeThemeListeners(true);
                AppManager.saveThemeAndNotify(AppManager.getNativeTheme());
            } else {
                AppManager.setToggleNativeThemeListeners(false);
            }
        };

        onTrustedIpc(NATIVE_THEME_CONFIG_CHANGED, () => {
            checkNativeThemeState();
        });
        onTrustedIpc(USE_PURPLE_TRAY_ICON_CHANGED, () => {
            WindowManager.toggleTrayIcon();
        });

        checkNativeThemeState();
    }

    static setOpenAtLogin() {
        // The package's startup task starts it, and the user turns that on and off in Windows Settings
        if (getDistribution() === 'microsoft-store') {
            return;
        }

        let openAtLogin = config.persisted.get('openAtLogin');

        const firstTime = typeof openAtLogin === 'undefined';
        if (firstTime) {
            config.persisted.set('openAtLogin', true);
            openAtLogin = true;
        }

        logger.debug('Setting openAtLogin to:', openAtLogin);
        app.setLoginItemSettings({
            openAtLogin: openAtLogin,
            args: ['--process-start-args', `"--hidden"`],
        });
    }

    static setToggleNativeThemeListeners(enable: boolean) {
        nativeTheme.removeListener('updated', theThemeHasChanged);

        if (enable) {
            nativeTheme.addListener('updated', theThemeHasChanged);
        }
    }

    static getNativeTheme() {
        return nativeTheme.shouldUseDarkColors ? 'dark' : 'light';
    }

    static saveActiveTheme(theme: string) {
        config.persisted.set(THEME_CONFIG_KEY, theme);
    }

    static saveThemeAndNotify(theme: string) {
        logger.info('Theme changed', theme);
        AppManager.saveActiveTheme(theme);

        sendToMainWindow('activeThemeChanged', theme);
        sendToTrayWindow('activeThemeChanged', theme);
    }
}
