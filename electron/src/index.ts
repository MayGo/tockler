// Must stay first: it stops a release build that was started with a debugging switch.
import './app/launch-guard';

import { app } from 'electron';
import contextMenu from 'electron-context-menu';
import AppManager from './app/app-manager';
import AppUpdater from './app/app-updater';
import { getDistribution } from './app/distribution';
import { applyNetworkPolicy, denyWebPermissions, guardNavigation } from './app/navigation-guard';
import { movePageStorage } from './app/move-page-storage';
import { registerPageScheme, servePage } from './app/page-protocol';
import { pageUrl } from './app/page-url';
import WindowManager from './app/window-manager';
import { cleanupBackgroundJob, initBackgroundJob } from './background/initBackgroundJob';
import { startRetention } from './app/retention';
import { config, restrictDataFolder } from './utils/config';
import { logManager } from './utils/log-manager';
import { onTrustedIpc } from './utils/trusted-ipc';
let logger = logManager.getLogger('AppIndex');

// Log app version
logger.info(`Tockler version: ${app.getVersion()}`);

// A Store package has its own ID, and Windows only shows notifications sent under it
if (getDistribution() !== 'microsoft-store') {
    app.setAppUserModelId('ee.trimatech.tockler');
}

/* Single Instance Check */

const gotTheLock = app.requestSingleInstanceLock();

if (gotTheLock) {
    app.on('second-instance', () => {
        // Someone tried to run a second instance, we should focus our window.
        logger.debug('Make single instance');
        WindowManager.openMainWindow();
    });

    restrictDataFolder();
    config.persisted.delete('analyticsClientId');
    guardNavigation(pageUrl);
    registerPageScheme();

    AppUpdater.init();

    contextMenu();

    onTrustedIpc('close-app', () => {
        logger.info('Closing Tockler');
        app.quit();
    });

    app.on('will-quit', async () => {
        logger.debug('will-quit');
        // Clean up any resources here that need to be terminated
        await cleanupBackgroundJob();
        await AppManager.destroy();
    });

    // Tockler records from the tray, with no window open most of the time. Without this listener Electron quits.
    app.on('window-all-closed', () => {
        logger.debug('window-all-closed');
    });

    // User wants to open main window when reopened app. (But not open main window on application launch)
    app.on('activate', () => {
        logger.debug('Activate event');
        if (app.isReady()) {
            WindowManager.openMainWindow();
        } else {
            logger.debug('App is not ready in activate event');
        }
    });

    app.on('ready', async () => {
        try {
            denyWebPermissions();
            applyNetworkPolicy();
            servePage();
            await movePageStorage();
            WindowManager.initMainWindowEvents();

            if (!config.isDev || config.trayEnabledInDev) {
                WindowManager.setTrayWindow();
            }

            await AppManager.init();

            await initBackgroundJob();
            startRetention();
        } catch (error) {
            logger.error(
                `App errored in ready event: ${error instanceof Error ? error.toString() : String(error)}`,
                error,
            );
        }
    });
} else {
    logger.debug('Quiting instance.');
    app.quit();
}
