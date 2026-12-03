import { RecordingSettings, UrlDetail } from '../../recording-settings.shared';
import type { ManagedPolicy } from '../../utils/managed-policy';
import type { NormalizedActiveWindow } from './watchForActiveWindow.utils';

const NO_TITLE = 'NO_TITLE';

/** The user's settings under the administrator's. Lists add up, and the shorter retention wins. */
export function withPolicy(settings: RecordingSettings, policy: ManagedPolicy): RecordingSettings {
    const longest = policy.retentionDays ?? 0;
    const chosen = settings.retentionDays;
    return {
        recordTitles: policy.recordTitles ?? settings.recordTitles,
        urlDetail: policy.urlDetail ?? settings.urlDetail,
        excludedApps: [...settings.excludedApps, ...(policy.excludedApps ?? [])],
        excludedText: [...settings.excludedText, ...(policy.excludedText ?? [])],
        retentionDays: longest && chosen ? Math.min(longest, chosen) : longest || chosen,
    };
}

export function reduceUrl(url: string, detail: UrlDetail): string | undefined {
    if (detail === 'full') {
        return url;
    }
    if (detail === 'none' || !URL.canParse(url)) {
        return undefined;
    }
    const parsed = new URL(url);
    if (detail === 'site') {
        return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.origin : undefined;
    }
    parsed.search = '';
    parsed.hash = '';
    parsed.username = '';
    parsed.password = '';
    return parsed.href;
}

/** The window as it may be recorded, or null when it must not be. */
export function applyRecordingRules(
    window: NormalizedActiveWindow,
    rules: RecordingSettings,
): NormalizedActiveWindow | null {
    const app = window.app.toLowerCase();
    if (rules.excludedApps.some((name) => name.toLowerCase() === app)) {
        return null;
    }
    const text = `${window.title}\n${window.url ?? ''}`.toLowerCase();
    if (rules.excludedText.some((part) => text.includes(part.toLowerCase()))) {
        return null;
    }

    const { url, ...rest } = window;
    const reducedUrl = url === undefined ? undefined : reduceUrl(url, rules.urlDetail);
    return {
        ...rest,
        title: rules.recordTitles ? window.title : NO_TITLE,
        ...(reducedUrl === undefined ? {} : { url: reducedUrl }),
    };
}
