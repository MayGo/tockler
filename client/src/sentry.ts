import * as Sentry from '@sentry/electron/renderer';
import './types/electron-bridge';

/**
 * Reports uncaught errors in the page. The preload script cannot do this for us: it runs in an
 * isolated world where page errors arrive stripped of their details.
 */
export function initSentry() {
    const dsn = window.electronBridge?.sentryDsn;
    if (!dsn) {
        return;
    }

    Sentry.init({
        dsn,
        beforeSend(event) {
            // Ask the user what happened when the app hit an exception.
            if (event.exception && event.event_id) {
                Sentry.showReportDialog({ eventId: event.event_id });
            }
            return event;
        },
    });
}
