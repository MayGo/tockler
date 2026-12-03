// node smoke-test-package.mjs <path to the packaged Tockler binary> [--start-only]
//
// Starts a packaged Tockler with a throwaway data folder and checks that it records, that the fuses of
// electron-builder.yml are set, and that the ways to run other code as Tockler are closed.
// Run it from electron/: the fuse reader comes from its node_modules.
import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { setTimeout as sleep } from 'node:timers/promises';

const binary = resolve(process.argv[2] ?? '');
if (!process.argv[2] || !existsSync(binary)) {
    console.error(`No such binary: ${binary}`);
    process.exit(1);
}

const isMac = process.platform === 'darwin';
const isWindows = process.platform === 'win32';
const asarPath = isMac
    ? join(dirname(binary), '..', 'Resources', 'app.asar')
    : join(dirname(binary), 'resources', 'app.asar');
const workDir = mkdtempSync(join(tmpdir(), 'tockler-smoke-'));

let failures = 0;
const check = (name, passed, detail = '') => {
    console.log(`${passed ? 'ok  ' : 'FAIL'} ${name}${passed || !detail ? '' : `\n     ${detail}`}`);
    if (!passed) failures += 1;
};

function start(name, { args = [], env = {} } = {}) {
    const dataDir = join(workDir, name);
    mkdirSync(dataDir);
    writeFileSync(
        join(dataDir, 'config.json'),
        '{"openAtLogin":false,"isAutoUpdateEnabled":false,"isCrashReportingEnabled":false}',
    );
    const child = spawn(binary, [...args, `--user-data-dir=${dataDir}`], { env: { ...process.env, ...env } });
    let output = '';
    child.stdout.on('data', (data) => (output += data));
    child.stderr.on('data', (data) => (output += data));
    const exited = new Promise((done) => {
        child.on('error', (error) => done(`did not start: ${error.message}`));
        child.on('exit', (code, signal) => done(code ?? signal));
    });
    const database = join(dataDir, 'tracker.db');
    return {
        database,
        output: () => output.slice(-3000),
        /** The exit code, or 'running' when the app is still there after the time given. */
        wait: (ms) => Promise.race([exited, sleep(ms, 'running', { ref: false })]),
        async stop() {
            if (child.exitCode !== null || child.signalCode !== null) return;
            if (isWindows) {
                spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F']);
            } else {
                child.kill('SIGKILL');
            }
            await exited;
        },
    };
}

/** The table names of a database, also while the app has it open. */
function tables(path) {
    try {
        const database = new DatabaseSync(path, { readOnly: true });
        const rows = database.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all();
        database.close();
        return rows.map(({ name }) => name);
    } catch {
        return [];
    }
}

async function waitForTables(app, ms) {
    const end = Date.now() + ms;
    while (Date.now() < end && (await app.wait(1000)) === 'running') {
        if (tables(app.database).includes('TrackItems')) return true;
    }
    return false;
}

async function checkStart() {
    const app = start('start');
    const opened = await waitForTables(app, 60_000);
    check('starts and creates its database', opened, app.output());
    const state = await app.wait(10_000);
    check('keeps running', state === 'running', `exit: ${state}\n${app.output()}`);
    await app.stop();
}

async function checkFuses() {
    const require = createRequire(join(process.cwd(), 'package.json'));
    const { FuseV1Options, getCurrentFuseWire } = require('@electron/fuses');
    const wire = await getCurrentFuseWire(isMac ? resolve(dirname(binary), '..', '..') : binary);
    const DISABLED = '0'.charCodeAt(0);
    const ENABLED = '1'.charCodeAt(0);
    const expected = {
        RunAsNode: DISABLED,
        EnableNodeOptionsEnvironmentVariable: DISABLED,
        EnableNodeCliInspectArguments: DISABLED,
        EnableEmbeddedAsarIntegrityValidation: ENABLED,
        OnlyLoadAppFromAsar: ENABLED,
    };
    for (const [name, state] of Object.entries(expected)) {
        check(`fuse ${name}`, wire[FuseV1Options[name]] === state, `state: ${wire[FuseV1Options[name]]}`);
    }
}

async function checkDebugPort() {
    const app = start('debug-port', { args: ['--remote-debugging-port=9871'] });
    const state = await app.wait(30_000);
    check('refuses --remote-debugging-port', state === 1, `exit: ${state}\n${app.output()}`);
    check('does not open the database with it', !existsSync(app.database));
    await app.stop();
}

async function checkInjection() {
    const proof = join(workDir, 'injected.txt');
    const script = join(workDir, 'inject.cjs');
    writeFileSync(script, `require('fs').writeFileSync(${JSON.stringify(proof)}, 'ran')`);

    // Both runs have to last until the app is up: a script that had not run yet would look like a refused one.
    const asNode = start('run-as-node', { args: [script], env: { ELECTRON_RUN_AS_NODE: '1' } });
    const asNodeUp = await waitForTables(asNode, 60_000);
    check('ignores ELECTRON_RUN_AS_NODE', asNodeUp && !existsSync(proof), asNode.output());
    await asNode.stop();

    const options = start('node-options', { env: { NODE_OPTIONS: `--require "${script.replaceAll('\\', '/')}"` } });
    const optionsUp = await waitForTables(options, 60_000);
    check('ignores NODE_OPTIONS', optionsUp && !existsSync(proof), options.output());
    await options.stop();
}

/** Changes one letter of a text in the app's code, which is harmless unless the archive is checked. */
async function checkTampering() {
    const original = join(workDir, 'app.asar.original');
    copyFileSync(asarPath, original);
    const archive = readFileSync(asarPath);
    const offset = archive.indexOf('Tockler does not start with');
    if (offset === -1) {
        check('finds the text to change in app.asar', false);
        return;
    }
    archive[offset] = 't'.charCodeAt(0);
    writeFileSync(asarPath, archive);
    try {
        const app = start('tampered');
        // Windows shows the error in a box and waits, so what counts is that the app's code never ran.
        const opened = await waitForTables(app, 25_000);
        check('does not run a changed app.asar', !opened && !existsSync(app.database), app.output());
        await app.stop();
    } finally {
        copyFileSync(original, asarPath);
    }
}

console.log(`Testing ${binary}`);
await checkStart();
// For an AppImage, which is a file around the app, and for a second installer with the same app inside.
if (!process.argv.includes('--start-only')) {
    await checkFuses();
    await checkDebugPort();
    await checkInjection();
    // Electron checks the archive on macOS and Windows only.
    if (isMac || isWindows) {
        await checkTampering();
    }
}
console.log(failures === 0 ? 'All checks passed' : `${failures} failed`);
process.exit(failures === 0 ? 0 : 1);
