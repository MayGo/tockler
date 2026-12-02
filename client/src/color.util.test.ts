import { describe, expect, it } from 'vitest';
import { contrastRatio, readableOn, themedColor, visibleOnDark } from './color.util';

describe('visibleOnDark', () => {
    it('leaves a colour alone that already stands out from the dark surfaces', () => {
        expect(visibleOnDark('#e0a93f')).toBe('#e0a93f');
        expect(visibleOnDark('#22a1a8')).toBe('#22a1a8');
    });

    it('lifts a navy just far enough to be made out, keeping it blue', () => {
        const liftedNavy = visibleOnDark('#1f2a52');
        expect(liftedNavy).not.toBe('#1f2a52');
        const contrast = contrastRatio(liftedNavy, '#22222C') ?? 0;
        expect(contrast).toBeGreaterThanOrEqual(3);
        expect(contrast).toBeLessThan(3.2);
        const [red, green, blue] = [1, 3, 5].map((start) => parseInt(liftedNavy.slice(start, start + 2), 16));
        expect(blue).toBeGreaterThan(red ?? 0);
        expect(blue).toBeGreaterThan(green ?? 0);
    });

    it('gives the same answer each time', () => {
        expect(visibleOnDark('#000000')).toBe(visibleOnDark('#000000'));
    });

    it('leaves other notations as they are', () => {
        expect(visibleOnDark('transparent')).toBe('transparent');
        expect(visibleOnDark('var(--chakra-colors-series-tasks)')).toBe('var(--chakra-colors-series-tasks)');
    });
});

describe('themedColor', () => {
    it('only changes colours on the dark theme', () => {
        expect(themedColor('#1f2a52', false)).toBe('#1f2a52');
        expect(themedColor('#1f2a52', true)).toBe(visibleOnDark('#1f2a52'));
    });
});

describe('readableOn', () => {
    it('is white on a deep colour and near-black on a pale one', () => {
        expect(readableOn('#8a5a3c')).toBe('#FFFFFF');
        expect(readableOn('#f3b99a')).toBe('#16161D');
    });

    it('is near-black when the fill cannot be read', () => {
        expect(readableOn(undefined)).toBe('#16161D');
        expect(readableOn('red')).toBe('#16161D');
    });
});
