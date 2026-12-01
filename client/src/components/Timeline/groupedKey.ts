import { useSyncExternalStore } from 'react';

/**
 * Whether the chart's App lane is drawn as grouped blocks, and in which colours, for the key beside the chart.
 * The chart knows (it depends on the chart's width); the key is drawn elsewhere on the page.
 */
export interface GroupedSample {
    /** The colour of a block: the app with the most time in it. */
    main: string;
    /** The colours of its strip: the other apps. */
    others: [string, string];
}

let current: GroupedSample | null = null;
const listeners = new Set<() => void>();

const isSame = (a: GroupedSample | null, b: GroupedSample | null) =>
    a === b || (!!a && !!b && a.main === b.main && a.others[0] === b.others[0] && a.others[1] === b.others[1]);

export const setGroupedSample = (sample: GroupedSample | null) => {
    if (isSame(current, sample)) {
        return;
    }
    current = sample;
    listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};

const getSnapshot = () => current;

/** The sample to draw the key from, or null while the App lane shows single items. */
export const useGroupedSample = () => useSyncExternalStore(subscribe, getSnapshot);
