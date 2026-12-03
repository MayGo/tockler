import { describe, expect, it, vi } from 'vitest';
import { findDebugSwitch } from '../app/launch-guard';

vi.mock('electron');

describe('findDebugSwitch', () => {
    const launchedWith =
        (...switches: string[]) =>
        (name: string) =>
            switches.includes(name);

    it('finds nothing in a normal launch', () => {
        expect(findDebugSwitch(launchedWith('hidden', 'user-data-dir'))).toBeUndefined();
    });

    it('finds each switch that opens a debugging port', () => {
        expect(findDebugSwitch(launchedWith('remote-debugging-port'))).toBe('remote-debugging-port');
        expect(findDebugSwitch(launchedWith('hidden', 'remote-debugging-pipe'))).toBe('remote-debugging-pipe');
    });
});
