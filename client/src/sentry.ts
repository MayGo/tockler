import * as Sentry from '@sentry/electron/renderer';
import './types/electron-bridge';

/**
 * Reports uncaught errors in the page. The preload script cannot do this for us: it runs in an
 * isolated world where page errors arrive stripped of their details. Events go to the main process over IPC,
 * which sends them: the page itself never talks to Sentry.
 */
export function initSentry() {
    if (!window.electronBridge?.crashReports) {
        return;
    }

    Sentry.init({
        sendDefaultPii: false,
        // Console lines and the labels of clicked elements can hold window titles and URLs.
        // A crash report must not carry what the user was doing.
        beforeBreadcrumb: (breadcrumb) =>
            breadcrumb.category === 'console' || breadcrumb.category?.startsWith('ui.') ? null : breadcrumb,
        beforeSend(event) {
            delete event.user;
            return event;
        },
    });
}
