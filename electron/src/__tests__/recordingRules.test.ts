import { describe, expect, it } from 'vitest';
import { applyRecordingRules, reduceUrl, withPolicy } from '../background/watchTrackItems/recordingRules';
import { DEFAULT_RECORDING_SETTINGS, parseRecordingSettings } from '../recording-settings.shared';

const WINDOW = {
    app: 'Google Chrome',
    title: 'Account overview - My Bank',
    url: 'https://user:pass@bank.example/accounts?token=secret#top',
};

const rules = (changes: Partial<typeof DEFAULT_RECORDING_SETTINGS>) => ({ ...DEFAULT_RECORDING_SETTINGS, ...changes });

describe('applyRecordingRules', () => {
    it('changes nothing by default', () => {
        expect(applyRecordingRules(WINDOW, DEFAULT_RECORDING_SETTINGS)).toEqual(WINDOW);
    });

    it('drops an excluded app by its whole name, whatever the case', () => {
        expect(applyRecordingRules(WINDOW, rules({ excludedApps: ['google chrome'] }))).toBeNull();
        expect(applyRecordingRules(WINDOW, rules({ excludedApps: ['Chrome'] }))).toEqual(WINDOW);
    });

    it('drops a window by text in its title or in its full address', () => {
        expect(applyRecordingRules(WINDOW, rules({ excludedText: ['my bank'] }))).toBeNull();
        expect(applyRecordingRules(WINDOW, rules({ excludedText: ['bank.example'], urlDetail: 'none' }))).toBeNull();
    });

    it('can leave out the title and the address', () => {
        expect(applyRecordingRules(WINDOW, rules({ recordTitles: false, urlDetail: 'none' }))).toEqual({
            app: 'Google Chrome',
            title: 'NO_TITLE',
        });
    });
});

describe('reduceUrl', () => {
    it('keeps the page without the query, fragment and login', () => {
        expect(reduceUrl(WINDOW.url, 'page')).toBe('https://bank.example/accounts');
    });

    it('keeps the site only for web addresses', () => {
        expect(reduceUrl(WINDOW.url, 'site')).toBe('https://bank.example');
        expect(reduceUrl('file:///Users/me/salary.pdf', 'site')).toBeUndefined();
        expect(reduceUrl('not an address', 'page')).toBeUndefined();
    });
});

describe('withPolicy', () => {
    it('puts the policy over the settings and adds up the lists', () => {
        const result = withPolicy(rules({ recordTitles: true, excludedApps: ['Signal'] }), {
            recordTitles: false,
            excludedApps: ['1Password'],
        });
        expect(result.recordTitles).toBe(false);
        expect(result.excludedApps).toEqual(['Signal', '1Password']);
    });

    it('uses the shorter retention, where zero means forever', () => {
        const days = (chosen: number, longest?: number) =>
            withPolicy(rules({ retentionDays: chosen }), { retentionDays: longest }).retentionDays;
        expect([days(0), days(0, 90), days(30, 90), days(365, 90), days(30)]).toEqual([0, 90, 30, 90, 30]);
    });
});

describe('parseRecordingSettings', () => {
    it('falls back per value, so one bad value does not reset the others', () => {
        const saved = rules({ excludedApps: ['Signal'], retentionDays: 30 });
        expect(parseRecordingSettings({ recordTitles: false, retentionDays: -5 }, saved)).toEqual({
            ...saved,
            recordTitles: false,
        });
    });
});
