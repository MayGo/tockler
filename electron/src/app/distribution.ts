/** Where this copy of Tockler was installed from. A store installs, updates and starts its own copies. */
export type Distribution = 'direct' | 'mac-app-store' | 'microsoft-store';

export const getDistribution = (): Distribution => {
    if (process.mas) {
        return 'mac-app-store';
    }
    if (process.windowsStore) {
        return 'microsoft-store';
    }
    return 'direct';
};

export const STORE_NAMES = {
    'mac-app-store': 'The App Store',
    'microsoft-store': 'The Microsoft Store',
} as const satisfies Record<Exclude<Distribution, 'direct'>, string>;
