import { app } from 'electron';

/**
 * Switches that open a debugging port into the app. Through one, any program on the machine can run code
 * in Tockler's windows and read everything Tockler can read, including a locked database.
 * Node's own `--inspect` family is turned off by a fuse at packaging time (see electron-builder.yml).
 */
export const DEBUG_SWITCHES = ['remote-debugging-port', 'remote-debugging-pipe', 'remote-debugging-address'];

export const findDebugSwitch = (hasSwitch: (name: string) => boolean) => DEBUG_SWITCHES.find(hasSwitch);

/**
 * A release build started with a debugging switch quits before it opens the database.
 * Builds run from source keep the switches: that is how the app is developed and tested.
 * Imported first by index.ts, so it runs before any other module of the app.
 */
if (app.isPackaged) {
    const debugSwitch = findDebugSwitch((name) => app.commandLine.hasSwitch(name));
    if (debugSwitch) {
        console.error(`Tockler does not start with --${debugSwitch}.`);
        app.exit(1);
    }
}
