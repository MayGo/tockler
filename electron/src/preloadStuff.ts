// Runs in a sandboxed renderer: only `electron`'s renderer modules are available here, no Node.
// Exposes the channel the page's Sentry SDK uses to hand events to the main process.
import '@sentry/electron/preload';
import { contextBridge, ipcRenderer } from 'electron';
import {
    CONFIG_GET_CHANNEL,
    CONFIG_SET_CHANNEL,
    isInvokeChannel,
    isReadableConfigKey,
    isReceiveChannel,
    isSafeExternalUrl,
    isSendChannel,
    isWritableConfigKey,
    OPEN_EXTERNAL_CHANNEL,
} from './ipc-channels';
import { SENTRY_ENABLED_ARGUMENT } from './utils/sentry.shared';

// The main process decides whether Sentry runs. When it does, the page starts its own SDK and needs
// the DSN to address the crash report dialog. A DSN is a public client key, not a secret.
const sentryDsn = process.argv.includes(SENTRY_ENABLED_ARGUMENT) ? process.env.SENTRY_DSN || null : null;

type Listener = (_event: unknown, ...args: unknown[]) => void;

const listeners = new Map<string, Listener>();

const removeListener = (key: string) => {
    const listener = listeners.get(key);
    if (listener) {
        ipcRenderer.removeListener(key, listener);
        listeners.delete(key);
    }
};

contextBridge.exposeInMainWorld('electronBridge', {
    configGet: (key: string): unknown => {
        if (!isReadableConfigKey(key)) {
            return undefined;
        }
        return ipcRenderer.sendSync(CONFIG_GET_CHANNEL, key);
    },
    configSet: (key: string, value: unknown) => {
        if (isWritableConfigKey(key)) {
            ipcRenderer.send(CONFIG_SET_CHANNEL, key, value);
        }
    },
    platform: process.platform,
    isMas: process.mas === true,
    sentryDsn,
    appVersion: () => ipcRenderer.invoke('get-app-version'),

    openUrlInExternalWindow: (url: string) => {
        // The main process checks the URL again before it hands it to the OS.
        if (isSafeExternalUrl(url)) {
            ipcRenderer.send(OPEN_EXTERNAL_CHANNEL, url);
        }
    },

    invokeIpc: async (actionName: string, payload: unknown) => {
        if (!isInvokeChannel(actionName)) {
            throw new Error(`Unknown IPC action: ${String(actionName)}`);
        }
        return await ipcRenderer.invoke(actionName, payload);
    },
    sendIpc: (key: string, ...args: unknown[]) => {
        if (isSendChannel(key)) {
            ipcRenderer.send(key, ...args);
        }
    },
    onIpc: (key: string, fn: (...args: unknown[]) => void) => {
        if (!isReceiveChannel(key)) {
            return;
        }
        // Deliberately strip event as it includes `sender`
        const listener: Listener = (_event, ...args) => fn(...args);
        ipcRenderer.on(key, listener);
        listeners.set(key, listener);
    },
    removeListenerIpc: (key: string) => {
        removeListener(key);
    },
});
