// node lock-test.mjs [--expect-unavailable]
//
// Locks and unlocks the database of the unpackaged build with the real secret store of this computer:
// the keychain, DPAPI or the Linux keyring. Run it from electron/, after `pnpm build` and `pnpm prepare_client`.
// A packaged build cannot be driven from outside, so this starts lock-test-main.cjs as the app.
import { spawnSync } from 'node:child_process';
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const expectUnavailable = process.argv.includes('--expect-unavailable');
const electronDir = process.cwd();
const electron = createRequire(join(electronDir, 'package.json'))('electron');
const workDir = mkdtempSync(join(tmpdir(), 'tockler-lock-'));
const appDir = join(workDir, 'app');
const dataDir = join(workDir, 'data');

mkdirSync(appDir);
mkdirSync(dataDir);
cpSync(join(electronDir, 'dist-electron'), join(appDir, 'dist-electron'), { recursive: true });
// Junctions: Windows lets only administrators make symbolic links.
symlinkSync(join(electronDir, 'node_modules'), join(appDir, 'node_modules'), 'junction');
symlinkSync(join(electronDir, 'shared'), join(appDir, 'shared'), 'junction');
copyFileSync(resolve(import.meta.dirname, 'lock-test-main.cjs'), join(appDir, 'main.cjs'));
// Its own name, so it has its own log folder and its own keychain item.
writeFileSync(
    join(appDir, 'package.json'),
    JSON.stringify({ name: 'tockler-lock-test', productName: 'TocklerLockTest', version: '0.0.0', main: 'main.cjs' }),
);
writeFileSync(
    join(dataDir, 'config.json'),
    '{"openAtLogin":false,"isAutoUpdateEnabled":false,"isCrashReportingEnabled":false}',
);

const fail = (message) => {
    console.error(`FAIL ${message}`);
    process.exit(1);
};

const isPlain = () =>
    readFileSync(join(dataDir, 'tracker.db')).subarray(0, 15).toString('latin1') === 'SQLite format 3';

function run(step) {
    const resultPath = join(workDir, `${step}.json`);
    const args = [appDir, `--user-data-dir=${dataDir}`];
    if (process.platform === 'linux') {
        args.push(`--password-store=${expectUnavailable ? 'basic' : 'gnome-libsecret'}`);
    }
    const { status, stdout, stderr } = spawnSync(electron, args, {
        env: { ...process.env, ELECTRON_IS_DEV: '0', LOCK_TEST_STEP: step, LOCK_TEST_RESULT: resultPath },
        timeout: 120_000,
        encoding: 'utf8',
    });
    let result;
    try {
        result = JSON.parse(readFileSync(resultPath, 'utf8'));
    } catch {
        fail(`${step}: no result (exit ${status})\n${`${stdout}${stderr}`.slice(-3000)}`);
    }
    console.log(step, JSON.stringify({ ...result, categories: result.categories?.length }));
    if (result.error) {
        fail(`${step}: ${result.error}`);
    }
    return result;
}

if (expectUnavailable) {
    const { before, after } = run('lock-refused');
    if (!before.unavailableReason) fail('the lock is offered without a secret store');
    if (after.locked || !isPlain()) fail('the database was locked without a secret store');
    console.log('ok   the lock is refused without a secret store');
    process.exit(0);
}

const locked = run('lock');
if (!locked.after.locked) fail('the app says the database is not locked');
if (isPlain()) fail('the file is still a plain SQLite file');
console.log('ok   locked, and the file is not readable as SQLite');

const reopened = run('unlock');
if (!reopened.before.locked) fail('the database is not locked after a restart');
if (!locked.categories.length || JSON.stringify(reopened.categories) !== JSON.stringify(locked.categories)) {
    fail('the records differ after a restart');
}
if (reopened.after.locked || !isPlain()) fail('the database is still locked');
console.log('ok   opened after a restart with the stored key, then unlocked');
