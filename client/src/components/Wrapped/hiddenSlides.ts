import { Logger } from '../../logger';

const HIDDEN_KEY = 'tockler-wrapped-hidden';

/**
 * Stands for a slide in what is stored. The id of a slide holds the name of a site or a search, and what somebody
 * hides should not be left in plain sight. This is the 53-bit cyrb53 hash.
 */
export function markOf(slideId: string) {
    let a = 0xdeadbeef;
    let b = 0x41c6ce57;
    for (let i = 0; i < slideId.length; i++) {
        const code = slideId.charCodeAt(i);
        a = Math.imul(a ^ code, 2654435761);
        b = Math.imul(b ^ code, 1597334677);
    }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

export function loadHidden(): ReadonlySet<string> {
    try {
        const stored: unknown = JSON.parse(localStorage.getItem(HIDDEN_KEY) ?? '[]');
        return new Set(Array.isArray(stored) ? stored.filter((mark) => typeof mark === 'string') : []);
    } catch (error) {
        Logger.error('Could not read which slides are hidden', error);
        return new Set();
    }
}

export function saveHidden(marks: ReadonlySet<string>) {
    try {
        localStorage.setItem(HIDDEN_KEY, JSON.stringify([...marks]));
    } catch (error) {
        Logger.error('Could not keep which slides are hidden', error);
    }
}
