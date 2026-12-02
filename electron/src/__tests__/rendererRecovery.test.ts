import { EventEmitter } from 'events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    RELOAD_DELAY_MS,
    RELOAD_LIMIT,
    RELOAD_LIMIT_WINDOW_MS,
    reloadWhenRendererDies,
} from '../app/renderer-recovery';

vi.mock('../utils/log-manager');

class FakeWebContents extends EventEmitter {
    destroyed = false;
    reload = vi.fn();

    isDestroyed() {
        return this.destroyed;
    }

    killRenderer() {
        this.emit('render-process-gone', {}, { reason: 'killed', exitCode: 9 });
    }
}

describe('reloadWhenRendererDies', () => {
    let webContents: FakeWebContents;

    beforeEach(() => {
        vi.useFakeTimers();
        webContents = new FakeWebContents();
        reloadWhenRendererDies({ windowName: 'Test window', webContents });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('reloads the page after the renderer process is gone', () => {
        webContents.killRenderer();

        expect(webContents.reload).not.toHaveBeenCalled();
        vi.advanceTimersByTime(RELOAD_DELAY_MS);
        expect(webContents.reload).toHaveBeenCalledTimes(1);
    });

    it('does not reload a destroyed window', () => {
        webContents.killRenderer();
        webContents.destroyed = true;

        vi.advanceTimersByTime(RELOAD_DELAY_MS);
        expect(webContents.reload).not.toHaveBeenCalled();
    });

    it('stops reloading when the renderer keeps dying', () => {
        for (let i = 0; i < RELOAD_LIMIT + 2; i++) {
            webContents.killRenderer();
            vi.advanceTimersByTime(RELOAD_DELAY_MS);
        }

        expect(webContents.reload).toHaveBeenCalledTimes(RELOAD_LIMIT);
    });

    it('reloads again once the crash loop window has passed', () => {
        for (let i = 0; i < RELOAD_LIMIT + 1; i++) {
            webContents.killRenderer();
            vi.advanceTimersByTime(RELOAD_DELAY_MS);
        }

        vi.advanceTimersByTime(RELOAD_LIMIT_WINDOW_MS);
        webContents.killRenderer();
        vi.advanceTimersByTime(RELOAD_DELAY_MS);

        expect(webContents.reload).toHaveBeenCalledTimes(RELOAD_LIMIT + 1);
    });
});
