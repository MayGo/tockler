import { app, session } from 'electron';
import { logManager } from '../utils/log-manager';
import { managedPolicy } from '../utils/managed-policy';

const logger = logManager.getLogger('NavigationGuard');

/** True when `url` is the app's own page. Hash routes of that page count, any other document does not. */
export function isAppPage(url: string, appPageUrl: string) {
    try {
        const target = new URL(url);
        const appPage = new URL(appPageUrl);
        return (
            target.protocol === appPage.protocol && target.host === appPage.host && target.pathname === appPage.pathname
        );
    } catch {
        return false;
    }
}

/** A URL without its query and fragment, so a blocked address can be logged without what it carried. */
const withoutQuery = (url: string) => url.split(/[?#]/)[0];

/**
 * Tockler's windows only ever show the bundled UI, and that UI opens links through the preload bridge.
 * So a window that tries to load another document, open a popup or embed a webview is doing something
 * the app never asks for. Refuse all three for every window, including ones created later.
 */
export function guardNavigation(appPageUrl: string) {
    app.on('web-contents-created', (_event, contents) => {
        contents.setWindowOpenHandler(({ url }) => {
            logger.warn('Blocked opening a new window for', withoutQuery(url));
            return { action: 'deny' };
        });

        contents.on('will-navigate', (event, url) => {
            if (!isAppPage(url, appPageUrl)) {
                logger.warn('Blocked navigation to', withoutQuery(url));
                event.preventDefault();
            }
        });

        contents.on('will-attach-webview', (event) => {
            logger.warn('Blocked attaching a webview');
            event.preventDefault();
        });
    });
}

/** The page copies support details to the clipboard. It asks for nothing else. */
const ALLOWED_PERMISSIONS = new Set(['clipboard-sanitized-write']);

/**
 * Electron grants every permission a page asks for unless told otherwise: camera, microphone, location,
 * screen capture. The UI needs none of them. Call once the app is ready.
 */
export function denyWebPermissions() {
    const { defaultSession } = session;

    defaultSession.setPermissionRequestHandler((_contents, permission, callback) => {
        const allowed = ALLOWED_PERMISSIONS.has(permission);
        if (!allowed) {
            logger.warn('Denied permission request:', permission);
        }
        callback(allowed);
    });

    defaultSession.setPermissionCheckHandler((_contents, permission) => ALLOWED_PERMISSIONS.has(permission));
    defaultSession.setDevicePermissionHandler(() => false);
}

/** Keeps the page from reaching out on its own. Call once the app is ready. */
export function applyNetworkPolicy() {
    // Chromium downloads its dictionaries from Google. macOS brings its own spell checker.
    if (process.platform !== 'darwin') {
        session.defaultSession.setSpellCheckerEnabled(false);
    }

    // The contact form is hidden when the administrator turns it off. This makes sure nothing is sent either way.
    if (managedPolicy.feedbackForm === false) {
        session.defaultSession.webRequest.onBeforeRequest(
            { urls: ['https://api.emailjs.com/*'] },
            (_details, callback) => callback({ cancel: true }),
        );
    }
}
