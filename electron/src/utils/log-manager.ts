import * as Sentry from '@sentry/electron/main';
import { app } from 'electron';
import log from 'electron-log/main';
import { config } from './config';
import { managedPolicy } from './managed-policy';

const version = app.getVersion();

// A packaged app has no NODE_ENV, so "production" means "not running from source".
const isProd = !config.isDev;

// The release build bakes the DSN in (see vite.config.ts). Builds without one never report.
const sentryDsn = process.env.SENTRY_DSN;
const crashReportsAllowed = managedPolicy.crashReports ?? config.persisted.get('isCrashReportingEnabled') ?? true;
export const isSentryEnabled = isProd && Boolean(sentryDsn) && crashReportsAllowed;

if (isSentryEnabled) {
    Sentry.init({
        dsn: sentryDsn,
        environment: 'production',
        release: version,
        // A minidump is a copy of the process's memory: window titles, URLs, even the database key.
        integrations: (defaults) => defaults.filter(({ name }) => name !== 'SentryMinidump'),
        // Console output can carry window titles and URLs. A crash report must not.
        beforeBreadcrumb: (breadcrumb) => (breadcrumb.category === 'console' ? null : breadcrumb),
        beforeSend(event) {
            // The computer's name and the signed-in account say who the user is.
            delete event.server_name;
            delete event.user;
            return event;
        },
    });
}

/** Turning reports off works at once. Turning them on needs a restart when they were off at start. */
export function setCrashReportsEnabled(enabled: boolean) {
    const client = Sentry.getClient();
    if (client) {
        client.getOptions().enabled = enabled;
    }
}

// Initialize electron-log for both main and renderer processes
log.initialize();

// Set reasonable log levels
log.transports.console.level = isProd ? 'warn' : 'debug';
log.transports.file.level = isProd ? 'info' : 'debug';

// Configure file logging based on user preference
let isLoggingEnabled = config.persisted.get('isLoggingEnabled');
if (!isLoggingEnabled) {
    log.transports.file.level = false;
}

const origConsole = log.transports.console.writeFn.bind(log.transports.console);

const isError = function (e: any) {
    return e && e.stack && e.message;
};

const cachedErrors: Record<string, boolean> = {};

// Create a wrapped Sentry transport
const sentryTransportConsole = (msgObj: any) => {
    const { level, data } = msgObj.message || msgObj;
    const [message] = data || [];

    if (message && !cachedErrors[String(message)]) {
        cachedErrors[String(message)] = true;

        Sentry.withScope((scope) => {
            // Only the message goes to Sentry. The other arguments of a log call are often app data
            // (a window title, a URL, a setting), so they stay on this machine.
            scope.setExtra('date', msgObj.date?.toLocaleTimeString() || new Date().toLocaleTimeString());
            scope.setLevel(level);
            if (isError(message)) {
                Sentry.captureException(message);
            } else if (level === 'debug') {
                // ignore debug for now
            } else {
                Sentry.captureMessage(String(message));
            }
        });
    }

    origConsole(msgObj);
};

// Override the console transport
log.transports.console.writeFn = isSentryEnabled ? sentryTransportConsole : origConsole;

class LogManager {
    logger: any;

    init(_settings: any) {
        console.log('init LogManager');
        // Re-initialize logger to ensure it's properly set up
        log.initialize();
    }

    getLogger(name: string) {
        return log.scope(name);
    }
}

export const logManager = new LogManager();
