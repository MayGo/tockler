import { BrowserWindow } from 'electron';
import positioner from 'electron-traywindow-positioner';
import { dbClient } from '../drizzle/dbClient';
import { logManager } from '../utils/log-manager';
import { pageUrl } from './page-url';
import WindowManager, { commonWebPreferences } from './window-manager';

const logger = logManager.getLogger('NotificationWindow');

let notificationWindow: BrowserWindow | null = null;
let closeTimer: NodeJS.Timeout | null = null;

function createWindow() {
    const created = new BrowserWindow({
        focusable: false,
        alwaysOnTop: true,
        hasShadow: false,
        frame: false,
        show: false,
        resizable: false,
        opacity: 0.7,
        webPreferences: commonWebPreferences,
        width: 80,
        height: 30,
    });
    created.on('closed', () => {
        if (notificationWindow === created) {
            notificationWindow = null;
        }
    });
    return created;
}

/**
 * Shows how long the current session has lasted in a small window by the tray icon.
 * The window lives only while it is on screen: kept around hidden, its renderer process costs about 150 MB.
 */
export async function showNotificationWindow(durationMs: number) {
    try {
        const { notificationDuration } = await dbClient.fetchWorkSettings();

        if (closeTimer) {
            clearTimeout(closeTimer);
            closeTimer = null;
        }
        notificationWindow ??= createWindow();
        const shown = notificationWindow;

        // The duration is part of the address, so the page has it on its first render. With the window
        // already open only the hash changes and the page is not loaded again.
        await shown.loadURL(`${pageUrl}#/notificationApp?durationMs=${Math.round(durationMs)}`);
        if (shown.isDestroyed()) {
            return;
        }

        if (WindowManager.tray) {
            positioner.position(shown, WindowManager.tray.getBounds());
        } else {
            logger.error('Tray not defined yet, notification window is not placed by it');
        }
        shown.showInactive();

        closeTimer = setTimeout(() => shown.destroy(), notificationDuration * 1000);
    } catch (error) {
        logger.error('Error showing the notification window:', error);
    }
}
