import { BrowserWindow, session } from 'electron';
import * as path from 'path';
import { pathToFileURL } from 'url';
import { config } from '../utils/config';
import { logManager } from '../utils/log-manager';
import { PAGE_HOST, PAGE_SCHEME } from './page-url';

const logger = logManager.getLogger('MovePageStorage');

/**
 * Versions up to 4.0.23 loaded the page from file://, and local storage belongs to an address. Older ones kept
 * the dark theme only there. Copies it over once, before the first window opens. An empty page is loaded at
 * both addresses; values the new address already has are kept.
 * Needs the grantFileProtocolExtraPrivileges fuse: without it, file:// pages have no local storage.
 */
export async function movePageStorage() {
    if (config.isDev || config.persisted.get('pageStorageMoved')) {
        return;
    }
    const window = new BrowserWindow({ show: false, webPreferences: { sandbox: true } });
    try {
        await window.loadURL(pathToFileURL(path.join(__dirname, 'blank.html')).toString());
        const stored: unknown = await window.webContents.executeJavaScript('JSON.stringify({ ...localStorage })');

        await window.loadURL(`${PAGE_SCHEME}://${PAGE_HOST}/blank.html`);
        await window.webContents.executeJavaScript(
            `for (const [key, value] of Object.entries(JSON.parse(${JSON.stringify(stored)}))) {
                if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
            }`,
        );
        session.defaultSession.flushStorageData();
        config.persisted.set('pageStorageMoved', true);
    } catch (error) {
        // Tried again on the next start.
        logger.error('Could not move the page storage:', error);
    } finally {
        window.destroy();
    }
}
