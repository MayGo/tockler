import { describe, expect, it } from 'vitest';
import {
    changedFields,
    dropExpired,
    markSaved,
    nextExpiry,
    SAVED_SIGN_MS,
    savedAnnouncement,
    SavedMarks,
} from './savedSign.util';

const NONE: SavedMarks = new Map();

describe('markSaved', () => {
    it('shows the sign for two seconds from the save', () => {
        expect(markSaved(NONE, 'general.logging', 1000).get('general.logging')).toBe(1000 + SAVED_SIGN_MS);
    });

    it('starts the two seconds over when the same control is saved again', () => {
        const once = markSaved(NONE, 'general.logging', 1000);
        const twice = markSaved(once, 'general.logging', 2500);
        expect(twice.get('general.logging')).toBe(2500 + SAVED_SIGN_MS);
        expect(twice.size).toBe(1);
    });

    it('keeps the signs of other controls and leaves the given map as it was', () => {
        const first = markSaved(NONE, 'a', 1000);
        const both = markSaved(first, 'b', 1500);
        expect([...both.keys()]).toEqual(['a', 'b']);
        expect(first.size).toBe(1);
    });
});

describe('dropExpired', () => {
    const marks = markSaved(markSaved(NONE, 'a', 1000), 'b', 2000);

    it('removes a sign once its two seconds are up', () => {
        expect([...dropExpired(marks, 3000).keys()]).toEqual(['b']);
        expect(dropExpired(marks, 4000).size).toBe(0);
    });

    it('returns the same map while every sign still has time left', () => {
        expect(dropExpired(marks, 2999)).toBe(marks);
    });
});

describe('nextExpiry', () => {
    it('is the earliest time a sign goes away', () => {
        expect(nextExpiry(markSaved(markSaved(NONE, 'a', 5000), 'b', 1000))).toBe(1000 + SAVED_SIGN_MS);
    });

    it('is null with no sign on show', () => {
        expect(nextExpiry(NONE)).toBeNull();
    });
});

describe('savedAnnouncement', () => {
    it('reads as "Saved" every time', () => {
        expect(savedAnnouncement(1).trim()).toBe('Saved');
        expect(savedAnnouncement(2).trim()).toBe('Saved');
    });

    it('differs from one save to the next, so a screen reader speaks each one', () => {
        expect(savedAnnouncement(1)).not.toBe(savedAnnouncement(2));
        expect(savedAnnouncement(2)).not.toBe(savedAnnouncement(3));
    });
});

describe('changedFields', () => {
    const saved = { idleAfterSeconds: 60, backgroundJobInterval: 3, recentDaysCount: 7 };

    it('names the fields whose value is different', () => {
        expect(changedFields(saved, { ...saved, idleAfterSeconds: 120 })).toEqual(['idleAfterSeconds']);
    });

    it('treats the text a field holds and the number that was stored as the same value', () => {
        const typed = { idleAfterSeconds: '60', backgroundJobInterval: '5', recentDaysCount: 7 };
        expect(changedFields<Record<string, string | number>>(saved, typed)).toEqual(['backgroundJobInterval']);
    });

    it('names nothing when the form is saved unchanged', () => {
        expect(changedFields(saved, { ...saved })).toEqual([]);
    });
});
