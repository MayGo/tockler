/** How long the word "Saved" stays beside a control after a save. */
export const SAVED_SIGN_MS = 2000;

/** The controls showing "Saved" now, each with the time its sign goes away. */
export type SavedMarks = ReadonlyMap<string, number>;

/** Marks a control as just saved. Saving it again before the sign is gone starts the time over. */
export const markSaved = (marks: SavedMarks, key: string, now: number): SavedMarks =>
    new Map(marks).set(key, now + SAVED_SIGN_MS);

/** Removes the signs whose time is up. Returns the same map when none is, so nothing is drawn again. */
export const dropExpired = (marks: SavedMarks, now: number): SavedMarks => {
    const kept = new Map([...marks].filter(([, until]) => until > now));
    return kept.size === marks.size ? marks : kept;
};

/** When the next sign goes away, or null with no sign on show. */
export const nextExpiry = (marks: SavedMarks): number | null => {
    let next: number | null = null;
    for (const until of marks.values()) {
        if (next === null || until < next) {
            next = until;
        }
    }
    return next;
};

/**
 * The text for the live region after the given number of saves. A screen reader speaks a live region only when
 * its text changes, so every other save ends in a space that cannot be seen or heard.
 */
export const savedAnnouncement = (saveCount: number) => (saveCount % 2 === 1 ? 'Saved' : 'Saved ');

/**
 * The fields whose value differs between what was saved before and what is saved now. A form field holds text
 * and a stored setting may be a number, so the two are compared as text.
 */
export const changedFields = <T extends object>(before: T, after: Partial<T>): Extract<keyof T, string>[] => {
    const changed: Extract<keyof T, string>[] = [];
    for (const field in after) {
        if (String(after[field]) !== String(before[field])) {
            changed.push(field);
        }
    }
    return changed;
};
