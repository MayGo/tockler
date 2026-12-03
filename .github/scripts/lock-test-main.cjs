// Started by lock-test.mjs in place of dist-electron/index.js. Loads the app and works the lock from a hidden
// window, through the same preload script and IPC checks as the Settings page.
const { app, BrowserWindow } = require('electron');
const { writeFileSync } = require('node:fs');
const { join } = require('node:path');

const { LOCK_TEST_STEP: step, LOCK_TEST_RESULT: resultPath } = process.env;

const finish = (result) => {
    writeFileSync(resultPath, JSON.stringify(result));
    app.exit(0);
};

require('./dist-electron/index.js');

async function drive() {
    // The page scheme is served once the app has set itself up.
    await new Promise((done) => setTimeout(done, 8000));
    const window = new BrowserWindow({
        show: false,
        webPreferences: { preload: join(__dirname, 'dist-electron', 'preloadStuff.js'), sandbox: true },
    });
    await window.loadURL('app://tockler/index.html');
    const invoke = (action, payload) =>
        window.webContents.executeJavaScript(
            `window.electronBridge.invokeIpc(${JSON.stringify(action)}, ${JSON.stringify(payload ?? {})})`,
        );

    const before = await invoke('getDatabaseLock');
    if (step === 'lock') {
        await invoke('createCategory', { name: 'Lock test', color: '#123456' });
    }
    // Read before the change, so in the `unlock` step these come out of the locked file.
    const categories = await invoke('getCategories');
    const changed = await invoke('setDatabaseLock', { locked: step !== 'unlock' });
    if (changed.error && step !== 'lock-refused') {
        throw new Error(changed.error);
    }
    const after = await invoke('getDatabaseLock');
    return { before, after, categories };
}

app.whenReady()
    .then(drive)
    .then(finish, (error) => finish({ error: String(error?.stack ?? error) }));
