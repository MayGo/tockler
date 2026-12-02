import { describe, expect, it } from 'vitest';
import { colorName, contrastRatio, readableOn, themedColor, visibleOnDark } from './color.util';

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

describe('colorName', () => {
    it('names the default task and category colours', () => {
        expect(['#b9488f', '#7d3f8c', '#e0708a', '#f0a3c4', '#b5622a', '#1f7a8c'].map(colorName)).toEqual([
            'magenta',
            'purple',
            'pink',
            'light pink',
            'brown',
            'teal',
        ]);
        expect(['#2f9e78', '#e2734b', '#c9a13b', '#7aa33a', '#8a8f98'].map(colorName)).toEqual([
            'green',
            'orange',
            'amber',
            'lime',
            'grey',
        ]);
    });

    it('names black, white and what it cannot read', () => {
        expect(colorName('#000000')).toBe('black');
        expect(colorName('#ffffff')).toBe('white');
        expect(colorName('rgb(1, 2, 3)')).toBe('rgb(1, 2, 3)');
        expect(colorName(undefined)).toBe('');
    });
});
