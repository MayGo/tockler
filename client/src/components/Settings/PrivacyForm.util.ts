import type { ManagedPolicy, RecordingSettings } from '../../services/settings.api';

/** One entry per line, without empty lines. */
export const linesToList = (text: string) =>
    text
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

export const listToLines = (list: string[]) => list.join('\n');

const RETENTION_CHOICES = [30, 90, 180, 365, 730];

export const retentionLabel = (days: number) => {
    if (days === 0) {
        return 'Forever';
    }
    if (days % 365 === 0) {
        return days === 365 ? '1 year' : `${days / 365} years`;
    }
    return `${days} days`;
};

/** The periods to choose from: none longer than the administrator allows, and always the one in use. */
export const retentionChoices = (saved: number, longest: ManagedPolicy['retentionDays']) => {
    const inUse = effectiveRetention(saved, longest);
    const allowed = longest ? [...RETENTION_CHOICES.filter((days) => days < longest), longest] : RETENTION_CHOICES;
    const sorted = [...new Set([...allowed, inUse])].filter((days) => days > 0).sort((a, b) => a - b);
    return longest ? sorted : [0, ...sorted];
};

/** The same rule as in the main process: the shorter one wins, and zero means forever. */
export const effectiveRetention = (saved: number, longest: ManagedPolicy['retentionDays']) =>
    longest && saved ? Math.min(longest, saved) : longest || saved;

/** True when the new period keeps less than the one in use. */
export const keepsLess = (next: number, current: number) => next !== 0 && (current === 0 || next < current);

export type RecordingChange = Partial<RecordingSettings>;
