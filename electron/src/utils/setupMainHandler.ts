import type { IpcMain } from 'electron';
import { logManager } from './log-manager';
import { isTrustedSender } from './trusted-ipc';

const logger = logManager.getLogger('setupMainHandler');

// The payload comes from the page: each action checks what it needs before using it.
// oxlint-disable-next-line typescript/no-explicit-any
type Action = (payload: any) => Promise<unknown>;

/**
 * Registers one `ipcMain.handle` per action. A failing action resolves with `{ error }`, which the page's
 * `emitOrThrow` turns back into a rejection.
 * Payloads and results are never logged: they hold window titles, URLs and search terms.
 */
export const setupMainHandler = (ipcMain: Pick<IpcMain, 'handle'>, availableActions: Record<string, Action>) => {
    for (const [actionName, action] of Object.entries(availableActions)) {
        ipcMain.handle(actionName, async (event, payload: unknown) => {
            if (!isTrustedSender(event)) {
                logger.warn(`Refused "${actionName}" from an untrusted sender`);
                return { error: 'Refused' };
            }
            logger.debug(`IPC request: ${actionName}`);
            try {
                return await action(payload);
            } catch (e) {
                logger.error(e);
                return { error: e instanceof Error ? e.toString() : String(e) };
            }
        });
    }
};
