// Define interface for electron bridge

interface ElectronBridge {
    platform: string;
    configGet: (key: string) => unknown;
    configSet: (key: string, value: unknown) => void;
    /** Where this copy was installed from. A store installs, updates and starts its own copies. */
    distribution: 'direct' | 'mac-app-store' | 'microsoft-store';
    /** True when the main process reports errors to Sentry, so the page should hand it its own. */
    crashReports?: boolean;
    appVersion: () => Promise<string>;
    invokeIpc: <T = unknown>(actionName: string, payload?: unknown) => Promise<T>;
    sendIpc: (key: string, ...args: unknown[]) => void;
    onIpc: (key: string, fn: (...args: unknown[]) => void) => void;
    removeListenerIpc: (key: string) => void;
    openUrlInExternalWindow: (url: string) => void;
}

// Extend Window interface to include electronBridge
declare global {
    interface Window {
        electronBridge: ElectronBridge;
    }
}

export {};
