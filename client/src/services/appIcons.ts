import { useEffect, useSyncExternalStore } from 'react';
import { ElectronEventEmitter } from './ElectronEventEmitter';

/**
 * Icons of recorded apps. The main process saves one the first time an app comes to the front and hands
 * them out as data URLs. Apps recorded before that, and tasks, have none.
 */
interface IconEntry {
    icon: string | null;
    askedAt: number;
}

/** An app without an icon is asked about again after this long: it may have come to the front since. */
const ASK_AGAIN_AFTER_MS = 5 * 60 * 1000;

const entries = new Map<string, IconEntry>();
const waiting = new Set<string>();
const listeners = new Set<() => void>();
let version = 0;
let flushScheduled = false;

const isStale = (entry: IconEntry) => entry.icon === null && Date.now() - entry.askedAt > ASK_AGAIN_AFTER_MS;

async function flush() {
    flushScheduled = false;
    const names = [...waiting];
    waiting.clear();

    let found: Record<string, string> = {};
    try {
        found = (await ElectronEventEmitter.emit<Record<string, string> | undefined>('getAppIcons', { names })) ?? {};
    } catch {
        // Without icons the names still stand on their own.
    }

    const askedAt = Date.now();
    for (const name of names) {
        const icon = found[name];
        entries.set(name, { icon: typeof icon === 'string' ? icon : null, askedAt });
    }
    version += 1;
    listeners.forEach((listener) => listener());
}

function request(name: string) {
    const entry = entries.get(name);
    if ((entry && !isStale(entry)) || waiting.has(name)) {
        return;
    }
    waiting.add(name);
    if (!flushScheduled) {
        flushScheduled = true;
        // One request for every name a page asks about while it renders.
        setTimeout(() => void flush(), 0);
    }
}

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};

const getVersion = () => version;

/** The icon saved for an app, or null while it is unknown. */
export function useAppIcon(appName: string | undefined): string | null {
    useSyncExternalStore(subscribe, getVersion);

    useEffect(() => {
        if (appName) {
            request(appName);
        }
    }, [appName]);

    return (appName && entries.get(appName)?.icon) || null;
}

/** True once any app has an icon; lists then keep a place for it so names line up. */
export function useHasAppIcons(): boolean {
    useSyncExternalStore(subscribe, getVersion);
    for (const entry of entries.values()) {
        if (entry.icon) {
            return true;
        }
    }
    return false;
}
