import { describe, expect, it } from 'vitest';
import {
    isInvokeChannel,
    isReadableConfigKey,
    isReceiveChannel,
    isSafeExternalUrl,
    isSendChannel,
    isWritableConfigKey,
} from '../ipc-channels';

describe('IPC allowlists', () => {
    it('accepts the channels the page uses', () => {
        expect(isInvokeChannel('findAllDayItems')).toBe(true);
        expect(isSendChannel('toggle-main-window')).toBe(true);
        expect(isReceiveChannel('activeThemeChanged')).toBe(true);
    });

    it('rejects channels that belong to the preload script or to Electron', () => {
        expect(isInvokeChannel('config-get')).toBe(false);
        expect(isSendChannel('open-external')).toBe(false);
        expect(isSendChannel('config-set')).toBe(false);
        expect(isInvokeChannel('ELECTRON_BROWSER_REQUIRE')).toBe(false);
        expect(isReceiveChannel('sentry-electron.scope')).toBe(false);
    });

    it('rejects names inherited from Object and values that are not strings', () => {
        expect(isInvokeChannel('constructor')).toBe(false);
        expect(isInvokeChannel('__proto__')).toBe(false);
        expect(isInvokeChannel(undefined)).toBe(false);
        expect(isInvokeChannel(['findAllDayItems'])).toBe(false);
    });
});

describe('config keys the page may use', () => {
    it('lets the page read and switch its own settings', () => {
        expect(isReadableConfigKey('openAtLogin')).toBe(true);
        expect(isWritableConfigKey('openAtLogin')).toBe(true);
    });

    it('keeps the theme read-only: it is saved through saveThemeAndNotify', () => {
        expect(isReadableConfigKey('selectedTheme')).toBe(true);
        expect(isWritableConfigKey('selectedTheme')).toBe(false);
    });

    it('keeps the database key and the analytics id in the main process', () => {
        for (const key of ['databaseLock', 'databaseLock.wrappedKey', 'analyticsClientId', 'windowsize']) {
            expect(isReadableConfigKey(key)).toBe(false);
            expect(isWritableConfigKey(key)).toBe(false);
        }
    });
});

describe('isSafeExternalUrl', () => {
    it('accepts web and mail links', () => {
        expect(isSafeExternalUrl('https://github.com/MayGo/tockler')).toBe(true);
        expect(isSafeExternalUrl('http://example.com')).toBe(true);
        expect(isSafeExternalUrl('mailto:someone@example.com')).toBe(true);
    });

    it('rejects links that could start a local program', () => {
        expect(isSafeExternalUrl('file:///Applications/Calculator.app')).toBe(false);
        expect(isSafeExternalUrl('smb://server/share')).toBe(false);
        expect(isSafeExternalUrl('ms-msdt:/id PCWDiagnostic')).toBe(false);
        expect(isSafeExternalUrl('javascript:alert(1)')).toBe(false);
    });

    it('rejects what is not a URL at all', () => {
        expect(isSafeExternalUrl('not a url')).toBe(false);
        expect(isSafeExternalUrl(undefined)).toBe(false);
        expect(isSafeExternalUrl({ href: 'https://example.com' })).toBe(false);
    });
});
