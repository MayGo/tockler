import type { IpcMainEvent, IpcMainInvokeEvent } from 'electron';
import { ipcMain } from 'electron';
import { isAppPage } from '../app/navigation-guard';
import { pageUrl } from '../app/page-url';
import { logManager } from './log-manager';

const logger = logManager.getLogger('TrustedIpc');

/**
 * True when the message comes from the app's own page. Navigation away from that page is blocked, so this
 * should always hold; the check is here for the day something slips past that guard.
 */
export function isTrustedSender(event: IpcMainEvent | IpcMainInvokeEvent) {
    const url = event.senderFrame?.url;
    return typeof url === 'string' && isAppPage(url, pageUrl);
}

/** `ipcMain.on` that drops messages from anything but the app's own page. */
export function onTrustedIpc(channel: string, listener: (event: IpcMainEvent, ...args: unknown[]) => unknown) {
    ipcMain.on(channel, (event, ...args: unknown[]) => {
        if (!isTrustedSender(event)) {
            logger.warn(`Dropped "${channel}" from an untrusted sender`);
            return undefined;
        }
        return listener(event, ...args);
    });
}
