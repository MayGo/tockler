import { describe, expect, it } from 'vitest';
import { parsePolicy, parseRegistryOutput } from '../utils/managed-policy';

describe('parsePolicy', () => {
    it('takes known keys and names the rest', () => {
        const { policy, ignored } = parsePolicy({
            crashReports: false,
            urlDetail: 'site',
            excludedApps: [' 1Password ', '', '1Password'],
            retentionDays: 90,
            recordTitles: 'no',
            crashReport: false,
            PayloadUUID: 'added by the MDM server',
        });

        expect(policy).toEqual({
            crashReports: false,
            urlDetail: 'site',
            excludedApps: ['1Password'],
            retentionDays: 90,
        });
        expect(ignored).toEqual(['recordTitles', 'crashReport']);
    });

    it('refuses a retention that would delete everything or makes no sense', () => {
        for (const retentionDays of [0, -1, 1.5, '30', Number.NaN]) {
            expect(parsePolicy({ retentionDays }).policy).toEqual({});
        }
    });

    it('does not take inherited names for keys', () => {
        expect(parsePolicy({ constructor: true, toString: true }).policy).toEqual({});
    });

    it('rejects anything that is not a list of keys', () => {
        expect(() => parsePolicy('crashReports')).toThrow('not a list');
        expect(() => parsePolicy([])).toThrow('not a list');
    });
});

describe('parseRegistryOutput', () => {
    it('reads numbers, texts and lists', () => {
        const output = [
            '',
            'HKEY_LOCAL_MACHINE\\Software\\Policies\\Tockler',
            '    autoUpdate    REG_DWORD    0x0',
            '    retentionDays    REG_DWORD    0x5a',
            '    urlDetail    REG_SZ    site',
            '    excludedApps    REG_MULTI_SZ    1Password\\0Signal Desktop',
            '',
        ].join('\r\n');

        expect(parsePolicy(parseRegistryOutput(output)).policy).toEqual({
            autoUpdate: false,
            retentionDays: 90,
            urlDetail: 'site',
            excludedApps: ['1Password', 'Signal Desktop'],
        });
    });
});
