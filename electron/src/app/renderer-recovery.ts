import type { RenderProcessGoneDetails } from 'electron';
import { logManager } from '../utils/log-manager';

const logger = logManager.getLogger('RendererRecovery');

export const RELOAD_DELAY_MS = 1000;
export const RELOAD_LIMIT = 3;
export const RELOAD_LIMIT_WINDOW_MS = 60 * 1000;

interface RecoverableWebContents {
    on(event: 'render-process-gone', listener: (event: unknown, details: RenderProcessGoneDetails) => void): unknown;
    isDestroyed(): boolean;
    reload(): void;
}

/**
 * A window whose renderer process died stays open but blank, and Electron never restarts it.
 * Log why the renderer went away and reload the page, unless it keeps dying right after reload.
 */
export function reloadWhenRendererDies({
    windowName,
    webContents,
}: {
    windowName: string;
    webContents: RecoverableWebContents;
}) {
    let recentReloads: number[] = [];

    webContents.on('render-process-gone', (_event, details) => {
        logger.error(`${windowName} renderer process gone. Reason: ${details.reason}, exit code: ${details.exitCode}`);

        const now = Date.now();
        recentReloads = recentReloads.filter((reloadedAt) => now - reloadedAt < RELOAD_LIMIT_WINDOW_MS);

        if (recentReloads.length >= RELOAD_LIMIT) {
            logger.error(`${windowName} renderer died ${RELOAD_LIMIT} times in a row, not reloading again.`);
            return;
        }
        recentReloads.push(now);

        // Reloading inside the event handler is unreliable, so do it on a later tick.
        setTimeout(() => {
            if (webContents.isDestroyed()) {
                logger.debug(`${windowName} is destroyed, skipping reload.`);
                return;
            }

            logger.debug(`Reloading ${windowName} after renderer process loss.`);
            webContents.reload();
        }, RELOAD_DELAY_MS);
    });
}
