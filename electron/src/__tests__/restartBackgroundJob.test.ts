import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('electron-is-dev');
vi.mock('../utils/log-manager');

const APP_EVENTS = [
    'start-new-log-item2',
    'system-is-idling',
    'system-is-engaged',
    'system-is-sleeping',
    'system-is-resuming',
    'state-changed',
    'active-window-changed',
    'active-window-unrecorded',
    'smallNotificationsEnabled-changed',
] as const;

describe('restartBackgroundJob', () => {
    const stopActiveWindowWatcher = vi.fn();
    const startActiveWindowWatcher = vi.fn();
    const ipcListeners = new Map<string, number>();

    beforeEach(() => {
        vi.resetModules();
        ipcListeners.clear();
        startActiveWindowWatcher.mockReturnValue(stopActiveWindowWatcher);

        vi.doMock('electron', () => ({
            app: { getPath: () => '/mock/path' },
            ipcMain: {
                on: (channel: string) => ipcListeners.set(channel, (ipcListeners.get(channel) ?? 0) + 1),
                removeAllListeners: (channel: string) => ipcListeners.delete(channel),
            },
            powerMonitor: { on: vi.fn(), removeAllListeners: vi.fn(), getSystemIdleTime: () => 0 },
        }));
        vi.doMock('../app/notification-window', () => ({ showNotificationWindow: vi.fn() }));
        vi.doMock('../background/watchTrackItems/watchForActiveWindow', () => ({ startActiveWindowWatcher }));
        vi.doMock('../drizzle/dbClient', () => ({
            dbClient: {
                fetchDataSettings: async () => ({ idleAfterSeconds: 60, backgroundJobInterval: 3 }),
                fetchWorkSettings: async () => ({ smallNotificationsEnabled: false }),
                fetchRecordingSettings: async () => null,
                getRunningLogItemAsJson: async () => null,
                insertTrackItemInternal: async () => undefined,
                getAppColor: async () => '#000000',
            },
        }));
    });

    afterEach(async () => {
        const { cleanupBackgroundJob } = await import('../background/initBackgroundJob');
        await cleanupBackgroundJob();
    });

    it('does not stack watchers or listeners when settings are saved repeatedly', async () => {
        const { appEmitter } = await import('../utils/appEmitter');
        const { initBackgroundJob, restartBackgroundJob } = await import('../background/initBackgroundJob');
        const listenerCounts = () =>
            Object.fromEntries(APP_EVENTS.map((event) => [event, appEmitter.listenerCount(event)]));

        await initBackgroundJob();
        const countsAfterInit = listenerCounts();
        const ipcAfterInit = Object.fromEntries(ipcListeners);

        await restartBackgroundJob();
        await restartBackgroundJob();

        expect(listenerCounts()).toEqual(countsAfterInit);
        expect(Object.fromEntries(ipcListeners)).toEqual(ipcAfterInit);
        // One running active-window watcher: started three times, the first two stopped.
        expect(startActiveWindowWatcher).toHaveBeenCalledTimes(3);
        expect(stopActiveWindowWatcher).toHaveBeenCalledTimes(2);
    });

    it('keeps listeners that other modules registered for the same events', async () => {
        const { appEmitter } = await import('../utils/appEmitter');
        const { initBackgroundJob, restartBackgroundJob } = await import('../background/initBackgroundJob');
        // The task analyser subscribes to active window changes on its own.
        const taskAnalyserListener = vi.fn();
        appEmitter.on('active-window-changed', taskAnalyserListener);

        await initBackgroundJob();
        await restartBackgroundJob();
        appEmitter.emit('active-window-changed', { app: 'Code', title: 'index.ts' });

        expect(taskAnalyserListener).toHaveBeenCalledTimes(1);
    });

    it('records nothing while paused, also when a setting is saved, and starts again after it', async () => {
        const { appEmitter } = await import('../utils/appEmitter');
        const { initBackgroundJob, isRecordingPaused, restartBackgroundJob, setRecordingPaused } =
            await import('../background/initBackgroundJob');
        await initBackgroundJob();

        await setRecordingPaused(true);
        await restartBackgroundJob();

        expect(isRecordingPaused()).toBe(true);
        expect(APP_EVENTS.filter((event) => appEmitter.listenerCount(event) > 0)).toEqual([]);
        expect(startActiveWindowWatcher).toHaveBeenCalledTimes(1);
        expect(stopActiveWindowWatcher).toHaveBeenCalled();

        await setRecordingPaused(false);

        expect(appEmitter.listenerCount('active-window-changed')).toBe(1);
        expect(startActiveWindowWatcher).toHaveBeenCalledTimes(2);
    });

    it('runs overlapping restarts one after another', async () => {
        const { appEmitter } = await import('../utils/appEmitter');
        const { initBackgroundJob, restartBackgroundJob } = await import('../background/initBackgroundJob');

        await initBackgroundJob();
        const expected = appEmitter.listenerCount('active-window-changed');

        await Promise.all([restartBackgroundJob(), restartBackgroundJob(), restartBackgroundJob()]);

        expect(appEmitter.listenerCount('active-window-changed')).toBe(expected);
    });
});
