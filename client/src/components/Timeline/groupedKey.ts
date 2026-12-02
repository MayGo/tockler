import { useSyncExternalStore } from 'react';

/**
 * Whether the chart's App lane shows blocks of several apps, for the key beside the chart. The chart knows
 * (it depends on the chart's width); the key is drawn elsewhere on the page.
 */
let current = false;
const listeners = new Set<() => void>();

export const setHasMixedBlocks = (hasMixedBlocks: boolean) => {
    if (current === hasMixedBlocks) {
        return;
    }
    current = hasMixedBlocks;
    listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};

const getSnapshot = () => current;

/** True while the App lane shows at least one block of several apps. */
export const useHasMixedBlocks = () => useSyncExternalStore(subscribe, getSnapshot);
