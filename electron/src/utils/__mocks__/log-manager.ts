import { vi } from 'vitest';

export const logManager = {
    getLogger: () => ({
        debug: vi.fn(),
        warn: console.warn,
        error: vi.fn(),
        info: vi.fn(),
    }),
};

export const isSentryEnabled = false;

export const setCrashReportsEnabled = vi.fn();
