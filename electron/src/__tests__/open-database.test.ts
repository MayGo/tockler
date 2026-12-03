import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DATABASE_UNREADABLE } from '../drizzle/dbErrors';

vi.mock('../utils/log-manager');

const unreadable = () => new Error(`${DATABASE_UNREADABLE}: the stored key does not open it.`);

const TRY_AGAIN = 0;
const USE_RECOVERY_KEY = 1;
const QUIT = 2;

const initDb = vi.fn<() => Promise<void>>();
const resetDatabaseConnection = vi.fn();
const showMessageBox = vi.fn<(options: { message: string; buttons: string[] }) => Promise<{ response: number }>>();
const exit = vi.fn();
const tryRecoveryKey = vi.fn();
const keepRecoveryKey = vi.fn<() => Promise<void>>();
const chooseRecoveryKey = vi.fn<() => Promise<string | null>>();
const finishInterruptedLockChange = vi.fn<() => Promise<void>>();
const applyRequiredLock = vi.fn<() => Promise<void>>();

async function loadAppManager() {
    vi.resetModules();
    vi.doMock('electron', () => ({
        app: { exit },
        dialog: { showMessageBox },
        ipcMain: {},
        nativeTheme: {},
        shell: {},
    }));
    vi.doMock('../API', () => ({ initIpcActions: vi.fn() }));
    vi.doMock('../drizzle/dbClient', () => ({ dbClient: { initDb }, resetDatabaseConnection }));
    vi.doMock('../utils/config', () => ({ config: { persisted: {} } }));
    vi.doMock('../utils/managed-settings', () => ({ managedSettingValue: vi.fn() }));
    vi.doMock('../utils/trusted-ipc', () => ({ isTrustedSender: vi.fn(), onTrustedIpc: vi.fn() }));
    vi.doMock('../app/database-key', () => ({ keepRecoveryKey, tryRecoveryKey }));
    vi.doMock('../app/database-lock', () => ({ applyRequiredLock, finishInterruptedLockChange }));
    vi.doMock('../app/recovery-key', () => ({ chooseRecoveryKey }));
    vi.doMock('../app/window-manager', () => ({ default: {}, sendToMainWindow: vi.fn(), sendToTrayWindow: vi.fn() }));
    return (await import('../app/app-manager')).default;
}

describe('opening the database at start', () => {
    beforeEach(() => {
        initDb.mockResolvedValue(undefined);
        keepRecoveryKey.mockResolvedValue(undefined);
        finishInterruptedLockChange.mockResolvedValue(undefined);
        applyRequiredLock.mockResolvedValue(undefined);
    });

    it('asks nothing when the database opens', async () => {
        const AppManager = await loadAppManager();
        await AppManager.openDatabase();

        expect(showMessageBox).not.toHaveBeenCalled();
        expect(finishInterruptedLockChange).toHaveBeenCalledOnce();
    });

    it('connects again after "Try Again"', async () => {
        initDb.mockRejectedValueOnce(unreadable());
        showMessageBox.mockResolvedValue({ response: TRY_AGAIN });

        const AppManager = await loadAppManager();
        await AppManager.openDatabase();

        expect(showMessageBox).toHaveBeenCalledOnce();
        expect(showMessageBox.mock.calls[0]?.[0].message).toBe('Tockler could not unlock its database');
        expect(resetDatabaseConnection).toHaveBeenCalledOnce();
        expect(initDb).toHaveBeenCalledTimes(2);
        expect(exit).not.toHaveBeenCalled();
    });

    it('tries the key of the chosen recovery file', async () => {
        const key = 'a'.repeat(64);
        initDb.mockRejectedValueOnce(unreadable());
        showMessageBox.mockResolvedValue({ response: USE_RECOVERY_KEY });
        chooseRecoveryKey.mockResolvedValue(key);

        const AppManager = await loadAppManager();
        await AppManager.openDatabase();

        expect(tryRecoveryKey).toHaveBeenLastCalledWith(key);
        expect(initDb).toHaveBeenCalledTimes(2);
    });

    it('exits on "Quit" and never continues without a database', async () => {
        initDb.mockRejectedValue(unreadable());
        showMessageBox.mockResolvedValue({ response: QUIT });

        const AppManager = await loadAppManager();
        const continued = vi.fn();
        void AppManager.openDatabase().then(continued);
        await vi.waitFor(() => expect(exit).toHaveBeenCalledWith(1));
        await new Promise((resolve) => setTimeout(resolve, 20));

        expect(continued).not.toHaveBeenCalled();
        expect(initDb).toHaveBeenCalledOnce();
        expect(finishInterruptedLockChange).not.toHaveBeenCalled();
    });

    it('passes on an error that is not about the lock', async () => {
        initDb.mockRejectedValue(new Error('migration failed'));

        const AppManager = await loadAppManager();

        await expect(AppManager.openDatabase()).rejects.toThrow('migration failed');
        expect(showMessageBox).not.toHaveBeenCalled();
    });
});
