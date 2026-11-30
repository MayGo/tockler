import { app } from 'electron';
import { logManager } from '../utils/log-manager';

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

/**
 * Tockler's windows only ever show the bundled UI, and that UI opens links through the preload bridge.
 * So a window that tries to load another document, open a popup or embed a webview is doing something
 * the app never asks for. Refuse all three for every window, including ones created later.
 */
export function guardNavigation(appPageUrl: string) {
    app.on('web-contents-created', (_event, contents) => {
        contents.setWindowOpenHandler(({ url }) => {
            logger.warn('Blocked opening a new window for', url);
            return { action: 'deny' };
        });

        contents.on('will-navigate', (event, url) => {
            if (!isAppPage(url, appPageUrl)) {
                logger.warn('Blocked navigation to', url);
                event.preventDefault();
            }
        });

        contents.on('will-attach-webview', (event) => {
            logger.warn('Blocked attaching a webview');
            event.preventDefault();
        });
    });
}
