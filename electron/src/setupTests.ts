// setup Vitest
import { vi } from 'vitest';

// electron-store refuses to start outside Electron, and tests must not touch the real config file.
vi.mock('electron-store', () => ({
    default: class InMemoryStore {
        private readonly values = new Map<string, unknown>();

        get(key: string) {
            return this.values.get(key);
        }

        set(key: string, value: unknown) {
            this.values.set(key, value);
        }

        has(key: string) {
            return this.values.has(key);
        }
    },
}));

// setup global interfaces
declare global {
    interface Global {}
}

// extend Vitest with custom matchers if needed
// Example: expect.extend({ ... });
