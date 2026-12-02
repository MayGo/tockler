import { describe, expect, it } from 'vitest';
import {
    APP_COLORS,
    gapTo,
    hasInterfaceHue,
    hexToLab,
    nextSetColor,
    pickDistinctColor,
    TOO_CLOSE,
} from '../drizzle/worker/queries/distinct-color';

describe('nextSetColor', () => {
    it('starts with the first colour of the set', () => {
        expect(nextSetColor([])).toBe(APP_COLORS[0]);
    });

    it('hands out ten colours that are clearly apart, in the order of the set', () => {
        const inUse: string[] = [];
        for (let index = 0; index < 10; index++) {
            const next = nextSetColor(inUse);
            expect(next).toBe(APP_COLORS[index]);
            expect(gapTo(next ?? '', inUse)).toBeGreaterThan(TOO_CLOSE);
            inUse.push(next ?? '');
        }
    });

    it('skips a colour the user already gave to another app', () => {
        expect(nextSetColor(['#23a2a9'])).toBe(APP_COLORS[1]);
    });

    it('is null when every colour of the set is close to one in use', () => {
        expect(nextSetColor(APP_COLORS)).toBeNull();
    });
});

describe('pickDistinctColor', () => {
    it('falls back to the first candidate with nothing in use', () => {
        expect(pickDistinctColor([], ['#101010', '#f0f0f0'])).toBe('#101010');
    });

    it('picks the candidate furthest from the colours in use', () => {
        expect(pickDistinctColor(['#0000ff'], ['#1010f0', '#ffff00'])).toBe('#ffff00');
    });

    it('ignores colours it cannot read', () => {
        expect(pickDistinctColor(['', 'red', '#12'], ['#3c8dd9', '#e0a93f'])).toBe('#3c8dd9');
    });
});

describe('hasInterfaceHue', () => {
    it('is true from blue round to violet', () => {
        expect(hasInterfaceHue('#3c8dd9')).toBe(true);
        expect(hasInterfaceHue('#5464d6')).toBe(true);
        expect(hasInterfaceHue('#6a47e6')).toBe(true);
    });

    it('is false for other hues, for greys and for anything it cannot read', () => {
        expect(hasInterfaceHue('#22a1a8')).toBe(false);
        expect(hasInterfaceHue('#b9488f')).toBe(false);
        expect(hasInterfaceHue('#8a8f98')).toBe(false);
        expect(hasInterfaceHue('blue')).toBe(false);
    });

    // An app bar in the interface's hues reads as a selected or pressed control.
    it('is false for every default app colour', () => {
        expect(APP_COLORS.filter(hasInterfaceHue)).toEqual([]);
    });
});

describe('hexToLab', () => {
    it('reads white and black', () => {
        expect(hexToLab('#ffffff')?.[0]).toBeCloseTo(100, 0);
        expect(hexToLab('#000000')?.[0]).toBeCloseTo(0, 0);
    });

    it('returns null for other notations', () => {
        expect(hexToLab('rgb(1, 2, 3)')).toBeNull();
    });
});
