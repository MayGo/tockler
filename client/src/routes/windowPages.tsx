import { ComponentType, lazy } from 'react';

/**
 * A page in a file of its own. `lazy` alone shows the empty Suspense fallback first, and React keeps a fallback
 * up for about 300ms: the tray popup opened blank for that long. So a page that was preloaded before the first
 * render is used directly, and `lazy` only serves a window that moves on to another page.
 */
function windowPage(load: () => Promise<ComponentType>) {
    let preloaded: ComponentType | null = null;
    const LazyPage = lazy(async () => ({ default: await load() }));

    return {
        preload: async () => {
            preloaded = await load();
        },
        Page: () => {
            const Page = preloaded ?? LazyPage;
            return <Page />;
        },
    };
}

// Each window shows one of these, so each loads only its own code.
const mainApp = windowPage(() => import('./MainAppPage').then((module) => module.MainAppPage));
const trayApp = windowPage(() => import('./TrayApp').then((module) => module.TrayApp));
const notificationApp = windowPage(() => import('./NotificationAppPage').then((module) => module.NotificationAppPage));

export const MainAppPage = mainApp.Page;
export const TrayApp = trayApp.Page;
export const NotificationAppPage = notificationApp.Page;

/** Loads the code of the page this window was opened on. Await it before the first render, and only then. */
export function preloadWindowPage(hash: string) {
    if (hash.startsWith('#/trayApp')) {
        return trayApp.preload();
    }
    if (hash.startsWith('#/notificationApp')) {
        return notificationApp.preload();
    }
    return mainApp.preload();
}
