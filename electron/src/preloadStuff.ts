import * as Sentry from '@sentry/electron/renderer';
import { contextBridge, ipcRenderer, shell } from 'electron';
import Store from 'electron-store';

const config = new Store();

// Anything else (file:, smb:, custom app schemes) could run local programs when handed to the OS.
const EXTERNAL_URL_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

const isSafeExternalUrl = (url: string) => {
    try {
        return EXTERNAL_URL_PROTOCOLS.has(new URL(url).protocol);
    } catch {
        return false;
    }
};

if (process.env.NODE_ENV === 'production') {
    Sentry.init({
        dsn: process.env.SENTRY_DSN,
        environment: process.env.NODE_ENV,
        release: process.env.npm_package_version,
        beforeSend(event) {
            // Check if it is an exception, if so, show the report dialog
            if ('exception' in event) {
                Sentry.showReportDialog();
            }
            return event;
        },
    });
}

// Used type definitions
interface Listeners {
    [key: string]: (...args: unknown[]) => void;
}

const listeners: Listeners = {};

contextBridge.exposeInMainWorld('electronBridge', {
    configGet: (key: string) => {
        return config.get(key);
    },
    configSet: (key: string, value: unknown) => {
        return config.set(key, value);
    },
    platform: process.platform,
    isMas: process.mas === true,
    appVersion: () => ipcRenderer.invoke('get-app-version'),

    openUrlInExternalWindow: (url: string) => {
        console.info('URL', url);

        if (url.startsWith('http://127.0.0.1:3000') || !isSafeExternalUrl(url)) {
            return;
        }

        // open url in a browser and prevent default
        shell.openExternal(url);
    },

    invokeIpc: async (actionName: string, payload: unknown) => {
        return await ipcRenderer.invoke(actionName, payload);
    },
    sendIpc: (key: string, ...args: unknown[]) => {
        console.debug('Send message with key: ' + key, args);
        ipcRenderer.send(key, ...args);
    },
    onIpc: (key: string, fn: (...args: unknown[]) => void) => {
        const saferFn = (_event: unknown, ...args: unknown[]) => fn(...args);
        // Deliberately strip event as it includes `sender`
        console.debug('Add listener with key: ' + key);
        ipcRenderer.on(key, saferFn);
        listeners[key] = saferFn;
    },
    removeListenerIpc: (key: string) => {
        console.debug('Remove listener with key: ' + key);
        const fn = listeners[key];
        ipcRenderer.removeListener(key, fn);
        delete listeners[key];
    },
});

declare global {
    interface Window {
        Sentry: typeof Sentry;
    }
}

window.Sentry = Sentry;
