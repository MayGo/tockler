const HEX_COLOR = /^#([0-9a-f]{6})$/i;

type Rgb = [number, number, number];

const parseHex = (color: string | undefined): Rgb | null => {
    const digits = HEX_COLOR.exec((color ?? '').trim())?.[1];
    if (!digits) {
        return null;
    }
    return [parseInt(digits.slice(0, 2), 16), parseInt(digits.slice(2, 4), 16), parseInt(digits.slice(4, 6), 16)];
};

const toHex = (rgb: Rgb) => `#${rgb.map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')}`;

const linear = (value: number) => {
    const share = value / 255;
    return share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
};

const luminanceOf = ([red, green, blue]: Rgb) => 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);

const ratio = (first: number, second: number) => (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);

/** The WCAG contrast ratio of two "#rrggbb" colours, or null when either is in another notation. */
export const contrastRatio = (first: string, second: string): number | null => {
    const [one, two] = [parseHex(first), parseHex(second)];
    return one && two ? ratio(luminanceOf(one), luminanceOf(two)) : null;
};

const DARK_TEXT = '#16161D';
const LIGHT_TEXT = '#FFFFFF';

/** Near-black or white, whichever reads better on `fill`. Near-black for a fill that is not "#rrggbb". */
export const readableOn = (fill: string | undefined): string => {
    const rgb = parseHex(fill);
    if (!rgb) {
        return DARK_TEXT;
    }
    const fillLuminance = luminanceOf(rgb);
    const darkLuminance = luminanceOf(parseHex(DARK_TEXT) ?? [0, 0, 0]);
    return ratio(fillLuminance, darkLuminance) >= ratio(fillLuminance, 1) ? DARK_TEXT : LIGHT_TEXT;
};

/** The lightest surface of the dark theme a bar or a swatch is drawn on. */
const DARK_SURFACE = '#22222C';
/** What a shape needs against its surface to be made out, by WCAG's rule for graphics. */
const SHAPE_CONTRAST = 3;

const lifted = new Map<string, string>();

/**
 * The colour to draw an item's colour in on the dark theme. A colour that already stands out from the dark
 * surfaces is returned as it is. A navy or a deep plum, picked on the light theme, would sink into them: it is
 * mixed with just enough white to reach 3:1, which keeps its hue. Anything that is not "#rrggbb" is left alone.
 */
export const visibleOnDark = (color: string): string => {
    const rgb = parseHex(color);
    const surface = parseHex(DARK_SURFACE);
    if (!rgb || !surface) {
        return color;
    }
    const cached = lifted.get(color);
    if (cached) {
        return cached;
    }
    const surfaceLuminance = luminanceOf(surface);
    const mix = (share: number): Rgb => [
        rgb[0] + (255 - rgb[0]) * share,
        rgb[1] + (255 - rgb[1]) * share,
        rgb[2] + (255 - rgb[2]) * share,
    ];
    let result = color;
    if (ratio(luminanceOf(rgb), surfaceLuminance) < SHAPE_CONTRAST) {
        // The smallest share of white that reaches the ratio, to a hundredth.
        let low = 0;
        let high = 1;
        while (high - low > 0.01) {
            const middle = (low + high) / 2;
            if (ratio(luminanceOf(mix(middle)), surfaceLuminance) >= SHAPE_CONTRAST) {
                high = middle;
            } else {
                low = middle;
            }
        }
        result = toHex(mix(high));
    }
    lifted.set(color, result);
    return result;
};

/** An item's colour as drawn on the current theme. */
export const themedColor = (color: string, isDark: boolean): string => (isDark ? visibleOnDark(color) : color);
