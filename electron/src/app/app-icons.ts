import { createHash } from 'crypto';
import { app, nativeImage, NativeImage } from 'electron';
import { mkdir, readFile, stat, writeFile } from 'fs/promises';
import path from 'path';
import { NormalizedActiveWindow } from '../background/watchTrackItems/watchForActiveWindow.utils';
import { appEmitter } from '../utils/appEmitter';
import { logManager } from '../utils/log-manager';

const logger = logManager.getLogger('AppIcons');

/** Apps change their icon rarely, so a saved one is fetched again only after this long. */
const REFRESH_AFTER_MS = 30 * 24 * 60 * 60 * 1000;

/** The most icons one request may ask for; a page of the app never shows more apps than this. */
const MAX_NAMES_PER_REQUEST = 500;

// Linux has no per-application icon behind an executable path: every app would get the same generic one.
const isSupported = process.platform === 'darwin' || process.platform === 'win32';

/** Saved icons are this many pixels square: sharp at the 16 to 20 points they are shown at on a 2x display. */
const ICON_PIXELS = 48;

/**
 * The icon of the app installed at `appPath`.
 * On macOS the file icon of an app bundle can come back as the blank generic one, so the bundle's
 * thumbnail is used there: for an app that is its icon.
 */
async function loadIcon(appPath: string): Promise<NativeImage> {
    if (process.platform === 'darwin') {
        return nativeImage.createThumbnailFromPath(appPath, { width: ICON_PIXELS, height: ICON_PIXELS });
    }
    return app.getFileIcon(appPath, { size: 'normal' });
}

const iconDir = () => path.join(app.getPath('userData'), 'app-icons');

// App names come from other programs, so they never become file names directly.
const iconFile = (appName: string) => path.join(iconDir(), `${createHash('sha1').update(appName).digest('hex')}.png`);

/** Names handled since launch, so an app in front for hours costs one file check. */
const handled = new Set<string>();

async function isFresh(file: string) {
    try {
        const info = await stat(file);
        return Date.now() - info.mtimeMs < REFRESH_AFTER_MS;
    } catch {
        return false;
    }
}

async function saveIcon({ app: appName, appPath }: NormalizedActiveWindow) {
    if (!isSupported || !appPath || handled.has(appName)) {
        return;
    }
    handled.add(appName);

    try {
        const file = iconFile(appName);
        if (await isFresh(file)) {
            return;
        }
        const icon = await loadIcon(appPath);
        if (icon.isEmpty()) {
            return;
        }
        await mkdir(iconDir(), { recursive: true });
        // One size at one scale, whatever the display the icon was read on.
        await writeFile(file, icon.resize({ width: ICON_PIXELS, height: ICON_PIXELS, quality: 'best' }).toPNG());
    } catch (error) {
        logger.debug('Could not save the icon for', appName, error);
    }
}

async function readIcon(appName: string): Promise<string | null> {
    try {
        const data = await readFile(iconFile(appName));
        return `data:image/png;base64,${data.toString('base64')}`;
    } catch {
        return null;
    }
}

/** Icons saved for the given app names, as data URLs. Apps without one are left out. */
export async function getAppIcons(names: unknown): Promise<Record<string, string>> {
    if (!Array.isArray(names)) {
        return {};
    }
    const wanted = [...new Set(names.filter((name): name is string => typeof name === 'string'))].slice(
        0,
        MAX_NAMES_PER_REQUEST,
    );
    const icons = await Promise.all(wanted.map(async (name) => [name, await readIcon(name)] as const));

    return Object.fromEntries(icons.filter((entry): entry is readonly [string, string] => entry[1] !== null));
}

/** Saves the icon of each app the first time it comes to the front. */
export function watchAppIcons() {
    appEmitter.on('active-window-changed', (activeWindow) => void saveIcon(activeWindow));
}
