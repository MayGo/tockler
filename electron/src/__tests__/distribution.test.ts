import { afterEach, describe, expect, it } from 'vitest';
import { getDistribution } from '../app/distribution';

const setFlag = (name: 'mas' | 'windowsStore', value: boolean | undefined) => {
    Object.defineProperty(process, name, { value, configurable: true });
};

describe('getDistribution', () => {
    afterEach(() => {
        setFlag('mas', undefined);
        setFlag('windowsStore', undefined);
    });

    it('is direct for a downloaded copy, where Electron sets neither flag', () => {
        expect(getDistribution()).toBe('direct');
    });

    it('recognises a Microsoft Store package', () => {
        setFlag('windowsStore', true);
        expect(getDistribution()).toBe('microsoft-store');
    });

    it('recognises an App Store build', () => {
        setFlag('mas', true);
        expect(getDistribution()).toBe('mac-app-store');
    });
});
