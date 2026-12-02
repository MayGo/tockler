import { describe, expect, it } from 'vitest';
import { appLabelFor, iconTileLeft } from './appLabel';

describe('appLabelFor', () => {
    const withIcon = (width: number, name = 'Slack') => appLabelFor({ width, name, hasIcon: true });
    const withoutIcon = (width: number, name = 'Slack') => appLabelFor({ width, name, hasIcon: false });

    it('shows nothing under 24 pixels', () => {
        expect(withIcon(23.9)).toBe('none');
        expect(withoutIcon(23.9, 'X')).toBe('none');
    });

    it('shows the icon alone from 24 pixels to under 48', () => {
        expect(withIcon(24)).toBe('icon');
        expect(withIcon(47.9, 'X')).toBe('icon');
    });

    it('shows icon and name from 48 pixels, when the whole name fits', () => {
        expect(withIcon(48, 'X')).toBe('icon-and-name');
        // "Slack" needs 6 + 18 + 5 + 5 × 6.9 + 6 = 69.5 pixels.
        expect(withIcon(69.4)).toBe('icon');
        expect(withIcon(69.5)).toBe('icon-and-name');
    });

    it('never cuts a name: a bar too short for it shows the icon', () => {
        expect(withIcon(120, 'Visual Studio Code')).toBe('icon');
        expect(withIcon(160, 'Visual Studio Code')).toBe('icon-and-name');
    });

    it('shows the whole name of an app without an icon, or nothing', () => {
        // "Slack" needs 6 + 5 × 6.9 + 6 = 46.5 pixels.
        expect(withoutIcon(46.4)).toBe('none');
        expect(withoutIcon(46.5)).toBe('name');
        expect(withoutIcon(400, '')).toBe('none');
    });
});

describe('iconTileLeft', () => {
    it('centres the tile in a short bar and insets it in a long one', () => {
        expect(iconTileLeft(100, 20)).toBe(101);
        expect(iconTileLeft(100, 30)).toBe(106);
        expect(iconTileLeft(100, 300)).toBe(106);
    });
});
