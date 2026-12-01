/**
 * Default colours for newly seen apps, in the order they are handed out. A random colour often lands next to one
 * already in use, and then two apps look the same in the timeline. Violet, magenta and pink are left out: new
 * tasks start in those. The first ten differ in hue or clearly in lightness, so no two of them pass for each
 * other as small swatches (gold next to tan did), and none is the green that means online in the lane above the
 * apps. The closer shades come last, for people with more apps than that. None is very dark or very pale, so
 * each shows on the light and on the dark theme.
 */
export const APP_COLORS = [
    '#3c8dd9',
    '#e0a93f',
    '#ef6f53',
    '#22a1a8',
    '#8a8f98',
    '#7fc4de',
    '#8a5a3c',
    '#44578a',
    '#b9c44a',
    '#f3b99a',
    '#4fb286',
    '#3d8a78',
    '#b5503c',
    '#6b7a3f',
    '#cdb27c',
    '#c98a6b',
];

type Lab = [number, number, number];

const HEX_COLOR = /^#?([0-9a-f]{6})$/i;

/** CIE L*a*b* of a "#rrggbb" colour, or null for anything else. */
export function hexToLab(hex: string): Lab | null {
    const digits = HEX_COLOR.exec(hex.trim())?.[1];
    if (!digits) {
        return null;
    }
    const channel = (offset: number) => {
        const value = parseInt(digits.slice(offset, offset + 2), 16) / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    };
    const [red, green, blue] = [channel(0), channel(2), channel(4)];
    const curve = (value: number) => (value > 0.008856 ? Math.cbrt(value) : 7.787 * value + 16 / 116);
    const x = curve((red * 0.4124 + green * 0.3576 + blue * 0.1805) / 0.95047);
    const y = curve(red * 0.2126 + green * 0.7152 + blue * 0.0722);
    const z = curve((red * 0.0193 + green * 0.1192 + blue * 0.9505) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

const distance = (first: Lab, second: Lab) =>
    Math.hypot(first[0] - second[0], first[1] - second[1], first[2] - second[2]);

/**
 * The candidate furthest from every colour in use. With nothing in use it is the first candidate, so a fresh
 * install always starts the same way. Colours that are not "#rrggbb" are ignored.
 */
export function pickDistinctColor(inUse: readonly string[], candidates: readonly string[] = APP_COLORS): string {
    const taken = inUse.map(hexToLab).filter((lab): lab is Lab => lab !== null);
    let best = candidates[0] ?? APP_COLORS[0];
    let bestGap = -1;
    for (const candidate of candidates) {
        const lab = hexToLab(candidate);
        if (!lab) {
            continue;
        }
        const gap = taken.length === 0 ? 0 : Math.min(...taken.map((other) => distance(lab, other)));
        if (gap > bestGap) {
            best = candidate;
            bestGap = gap;
        }
    }
    return best;
}

/** Two colours closer than this are hard to tell apart as small swatches. */
export const TOO_CLOSE = 18;

/** The first colour of the set that is not close to one in use, or null when the set is used up. */
export function nextSetColor(inUse: readonly string[], set: readonly string[] = APP_COLORS): string | null {
    return set.find((color) => gapTo(color, inUse) > TOO_CLOSE) ?? null;
}

/** The smallest gap between `color` and the colours in use; Infinity when there are none. */
export function gapTo(color: string, inUse: readonly string[]): number {
    const lab = hexToLab(color);
    const taken = inUse.map(hexToLab).filter((other): other is Lab => other !== null);
    return lab && taken.length > 0 ? Math.min(...taken.map((other) => distance(lab, other))) : Infinity;
}
