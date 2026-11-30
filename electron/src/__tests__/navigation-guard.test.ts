import { describe, expect, it, vi } from 'vitest';
import { isAppPage } from '../app/navigation-guard';

vi.mock('electron');
vi.mock('../utils/log-manager');

const PACKAGED_PAGE = 'file:///Applications/Tockler.app/Contents/Resources/app/dist-electron/index.html';
const DEV_PAGE = 'http://127.0.0.1:3000';

describe('isAppPage', () => {
    it('accepts the app page and its hash routes', () => {
        expect(isAppPage(PACKAGED_PAGE, PACKAGED_PAGE)).toBe(true);
        expect(isAppPage(`${PACKAGED_PAGE}#/app/settings`, PACKAGED_PAGE)).toBe(true);
        expect(isAppPage(`${DEV_PAGE}/#/trayApp`, DEV_PAGE)).toBe(true);
    });

    it('rejects other local files', () => {
        expect(isAppPage('file:///etc/passwd', PACKAGED_PAGE)).toBe(false);
        expect(isAppPage('file:///Applications/Tockler.app/Contents/Resources/app/other.html', PACKAGED_PAGE)).toBe(
            false,
        );
    });

    it('rejects web pages and other schemes', () => {
        expect(isAppPage('https://example.com/', PACKAGED_PAGE)).toBe(false);
        expect(isAppPage('http://127.0.0.1:3001/', DEV_PAGE)).toBe(false);
        expect(isAppPage('http://evil.test/#http://127.0.0.1:3000', DEV_PAGE)).toBe(false);
        expect(isAppPage('javascript:alert(1)', DEV_PAGE)).toBe(false);
    });

    it('rejects text that is not a URL', () => {
        expect(isAppPage('not a url', PACKAGED_PAGE)).toBe(false);
    });
});
