import { execFileSync } from 'child_process';
import { existsSync, readFileSync } from 'fs';
import * as path from 'path';
import { isUrlDetail, toRetentionDays, toTextList, UrlDetail } from '../recording-settings.shared';

/**
 * Settings an administrator sets for every user of a computer. They come from a place only an administrator
 * can write to, win over the user's own settings, and cannot be changed in the app. See docs/DEPLOYMENT.md.
 * This file is imported by log-manager, so it must not import it back.
 */
export interface ManagedPolicy {
    autoUpdate?: boolean;
    crashReports?: boolean;
    feedbackForm?: boolean;
    requireDatabaseLock?: boolean;
    recordTitles?: boolean;
    urlDetail?: UrlDetail;
    excludedApps?: string[];
    excludedText?: string[];
    /** The longest time records may be kept. The user can choose a shorter one. */
    retentionDays?: number;
}

const BUNDLE_ID = 'ee.trimatech.tockler';
const LINUX_POLICY_FILE = '/etc/tockler/policy.json';
const WINDOWS_POLICY_KEY = 'HKLM\\Software\\Policies\\Tockler';

/** The registry has no booleans, so 0 and 1 count as well. */
const toBoolean = (value: unknown) => {
    if (typeof value === 'boolean') {
        return value;
    }
    return value === 0 || value === 1 ? value === 1 : undefined;
};

const parsers: { [K in keyof Required<ManagedPolicy>]: (value: unknown) => ManagedPolicy[K] } = {
    autoUpdate: toBoolean,
    crashReports: toBoolean,
    feedbackForm: toBoolean,
    requireDatabaseLock: toBoolean,
    recordTitles: toBoolean,
    urlDetail: (value) => (isUrlDetail(value) ? value : undefined),
    excludedApps: toTextList,
    excludedText: toTextList,
    // Zero would mean "forever", which is the same as no policy.
    retentionDays: (value) => toRetentionDays(value) || undefined,
};

const isPolicyKey = (key: string): key is keyof ManagedPolicy => Object.keys(parsers).includes(key);

/** Takes the known keys with valid values. Anything else is named in `ignored`, so a typo can be found. */
export function parsePolicy(raw: unknown): { policy: ManagedPolicy; ignored: string[] } {
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
        throw new Error('The policy is not a list of keys and values');
    }
    const policy: ManagedPolicy = {};
    const ignored: string[] = [];
    const take = <K extends keyof ManagedPolicy>(key: K, value: unknown) => {
        const parsed = parsers[key](value);
        if (parsed === undefined) {
            ignored.push(key);
        } else {
            policy[key] = parsed;
        }
    };
    for (const [key, value] of Object.entries(raw)) {
        if (isPolicyKey(key)) {
            take(key, value);
        } else if (!key.startsWith('Payload')) {
            ignored.push(key);
        }
    }
    return { policy, ignored };
}

/** Reads what `reg query` prints: one "    name    REG_TYPE    value" line per value. */
export function parseRegistryOutput(output: string): Record<string, unknown> {
    const values: Record<string, unknown> = {};
    for (const line of output.split(/\r?\n/)) {
        const match = /^ {4}(\S+) {4}(REG_\w+)(?: {4}(.*))?$/.exec(line);
        if (!match) {
            continue;
        }
        const [, name = '', type, data = ''] = match;
        if (type === 'REG_DWORD') {
            values[name] = Number(data);
        } else if (type === 'REG_MULTI_SZ') {
            values[name] = data.split('\\0').filter(Boolean);
        } else {
            values[name] = data;
        }
    }
    return values;
}

function readMacPolicy(): unknown {
    const file = `/Library/Managed Preferences/${BUNDLE_ID}.plist`;
    if (!existsSync(file)) {
        return null;
    }
    return JSON.parse(execFileSync('/usr/bin/plutil', ['-convert', 'json', '-o', '-', file], { encoding: 'utf8' }));
}

function readWindowsPolicy(): unknown {
    const reg = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'reg.exe');
    const query = [WINDOWS_POLICY_KEY, '/reg:64'];
    let output: string;
    try {
        output = execFileSync(reg, ['query', ...query], {
            encoding: 'utf8',
            windowsHide: true,
            stdio: ['ignore', 'pipe', 'ignore'],
        });
    } catch {
        // reg.exe exits with 1 when the key does not exist, which is the usual case.
        return null;
    }
    return parseRegistryOutput(output);
}

function readLinuxPolicy(): unknown {
    return existsSync(LINUX_POLICY_FILE) ? JSON.parse(readFileSync(LINUX_POLICY_FILE, 'utf8')) : null;
}

function loadPolicy(): ManagedPolicy {
    try {
        const readers: Partial<Record<NodeJS.Platform, () => unknown>> = {
            darwin: readMacPolicy,
            win32: readWindowsPolicy,
            linux: readLinuxPolicy,
        };
        const raw = readers[process.platform]?.() ?? null;
        if (raw === null) {
            return {};
        }
        const { policy, ignored } = parsePolicy(raw);
        if (ignored.length > 0) {
            console.warn('Policy keys that are unknown or have an invalid value:', ignored.join(', '));
        }
        return policy;
    } catch (error) {
        // There is a policy and it cannot be read. Until it is repaired, nothing is sent out and only app names
        // are recorded. Nothing is deleted on a guess.
        console.error('The policy could not be read:', error);
        return { crashReports: false, feedbackForm: false, recordTitles: false, urlDetail: 'none' };
    }
}

/** Read once at start: a changed policy applies after a restart. */
export const managedPolicy: Readonly<ManagedPolicy> = loadPolicy();
