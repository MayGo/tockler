// Exposes the channel the page's Sentry SDK uses to hand events to the main process.
import '@sentry/electron/preload';
import { contextBridge, ipcRenderer, shell } from 'electron';
import Store from 'electron-store';
import { SENTRY_ENABLED_ARGUMENT } from './utils/sentry.shared';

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

// The main process decides whether Sentry runs. When it does, the page starts its own SDK and needs
// the DSN to address the crash report dialog. A DSN is a public client key, not a secret.
const sentryDsn = process.argv.includes(SENTRY_ENABLED_ARGUMENT) ? process.env.SENTRY_DSN || null : null;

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
    sentryDsn,
    appVersion: () => ipcRenderer.invoke('get-app-version'),

    openUrlInExternalWindow: (url: string) => {
        console.info('URL', url);

        if (url.startsWith('http://127.0.0.1:3000') || !isSafeExternalUrl(url)) {
            return;
        }

        // open url in a browser and prevent default
        void shell.openExternal(url);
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
