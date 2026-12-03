import { net, protocol } from 'electron';
import * as path from 'path';
import { pathToFileURL } from 'url';
import { PAGE_HOST, PAGE_SCHEME } from './page-url';

/** The bundle and the page it serves sit in the same folder (dist-electron). */
export const PAGE_FOLDER = __dirname;

/** Everything the page is made of. The main process's own files in the same folder are not served. */
const PAGE_FILES = /^\/(?:index\.html|blank\.html|tockler_icon\.svg|assets\/\w[\w.-]*)$/;

/** The file of the page folder that `url` stands for, or null when the page has no such file. */
export function pageFile(url: string): string | null {
    const { host, pathname } = new URL(url);
    return host === PAGE_HOST && PAGE_FILES.test(pathname) ? pathname.slice(1) : null;
}

/**
 * Must run before the app is ready, and after Sentry started: Electron keeps only the last call, and Sentry
 * adds its own scheme to the calls made after its own.
 */
export function registerPageScheme() {
    protocol.registerSchemesAsPrivileged([
        {
            scheme: PAGE_SCHEME,
            // V8 keeps the compiled page code between launches. It never does that for file:// pages.
            privileges: { standard: true, secure: true, supportFetchAPI: true, codeCache: true },
        },
    ]);
}

/** Serves the page. Call once the app is ready. */
export function servePage() {
    protocol.handle(PAGE_SCHEME, (request) => {
        const file = pageFile(request.url);
        if (!file) {
            return new Response('Not found', { status: 404 });
        }
        return net.fetch(pathToFileURL(path.join(PAGE_FOLDER, file)).toString());
    });
}
