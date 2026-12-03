/** How much of a browser address is kept. `page` leaves out the query and fragment, `site` the path as well. */
export const URL_DETAILS = ['full', 'page', 'site', 'none'] as const;

export type UrlDetail = (typeof URL_DETAILS)[number];

export interface RecordingSettings {
    recordTitles: boolean;
    urlDetail: UrlDetail;
    /** Names of apps that are never recorded. */
    excludedApps: string[];
    /** A window with any of these in its title or address is never recorded. */
    excludedText: string[];
    /** Older records are deleted. Zero keeps everything. */
    retentionDays: number;
}

export const DEFAULT_RECORDING_SETTINGS: RecordingSettings = {
    recordTitles: true,
    urlDetail: 'full',
    excludedApps: [],
    excludedText: [],
    retentionDays: 0,
};

const MAX_RETENTION_DAYS = 36_500;

export const isUrlDetail = (value: unknown): value is UrlDetail =>
    typeof value === 'string' && (URL_DETAILS as readonly string[]).includes(value);

/** Trimmed, without empty entries and repeats. Undefined when it is not a list of texts. */
export function toTextList(value: unknown): string[] | undefined {
    if (!Array.isArray(value) || !value.every((entry): entry is string => typeof entry === 'string')) {
        return undefined;
    }
    return [...new Set(value.map((entry) => entry.trim()).filter(Boolean))];
}

export const toRetentionDays = (value: unknown) =>
    typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= MAX_RETENTION_DAYS
        ? value
        : undefined;

/** Settings from the database or the page. A missing or invalid value falls back to the one in `fallback`. */
export function parseRecordingSettings(
    raw: unknown,
    fallback: RecordingSettings = DEFAULT_RECORDING_SETTINGS,
): RecordingSettings {
    const value: Record<string, unknown> = typeof raw === 'object' && raw !== null ? { ...raw } : {};
    return {
        recordTitles: typeof value.recordTitles === 'boolean' ? value.recordTitles : fallback.recordTitles,
        urlDetail: isUrlDetail(value.urlDetail) ? value.urlDetail : fallback.urlDetail,
        excludedApps: toTextList(value.excludedApps) ?? fallback.excludedApps,
        excludedText: toTextList(value.excludedText) ?? fallback.excludedText,
        retentionDays: toRetentionDays(value.retentionDays) ?? fallback.retentionDays,
    };
}
