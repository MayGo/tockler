/** What an App-lane bar carries, by its width alone: the same rule at every zoom and window width. */
export type AppLabel = 'icon-and-name' | 'icon' | 'name' | 'none';

export const LABEL_PADDING = 6;
// Inter at the label's 12px, medium weight, averages about this many pixels per character.
export const CHARACTER_WIDTH = 6.9;
/** The tile an app's icon sits on, so the icon reads on any bar colour. */
export const ICON_TILE = 18;
export const ICON_GAP = 5;
/** From this width a bar may carry its app's name beside the icon. */
const NAME_MIN_WIDTH = 48;
/** Under this width a bar carries nothing: there is no room for the tile with air around it. */
const ICON_MIN_WIDTH = 24;

export const textWidth = (text: string) => text.length * CHARACTER_WIDTH;

/**
 * What a bar of `width` pixels shows for its app. A name is shown whole or not at all, never cut: a bar too short
 * for icon and name shows the icon, and an app without a saved icon shows its name where that fits.
 */
export const appLabelFor = ({ width, name, hasIcon }: { width: number; name: string; hasIcon: boolean }): AppLabel => {
    if (width < ICON_MIN_WIDTH) {
        return 'none';
    }
    const nameFits = (taken: number) => name.length > 0 && taken + textWidth(name) + LABEL_PADDING <= width;
    if (!hasIcon) {
        return nameFits(LABEL_PADDING) ? 'name' : 'none';
    }
    return width >= NAME_MIN_WIDTH && nameFits(LABEL_PADDING + ICON_TILE + ICON_GAP) ? 'icon-and-name' : 'icon';
};

/**
 * Where the icon's tile starts in a bar that begins at `left`: at the label's inset, or centred when the bar is
 * too short for that.
 */
export const iconTileLeft = (left: number, width: number) => left + Math.min(LABEL_PADDING, (width - ICON_TILE) / 2);
