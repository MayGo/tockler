export type Rgb = [number, number, number];

/** A fill runs from the first colour at the top to the second at the bottom. */
type Fill = readonly [top: string, bottom: string];

interface Theme {
    paper: string;
    fills: readonly [Fill, Fill, Fill];
}

export const INK = '#FFFFFF';

export const THEMES = {
    violet: {
        paper: '#190C45',
        fills: [
            ['#FFC27A', '#F0489B'],
            ['#D9C8FF', '#8257F0'],
            ['#9BFFE2', '#0E9E92'],
        ],
    },
    plum: {
        paper: '#220637',
        fills: [
            ['#F0B8FF', '#9A35E8'],
            ['#FFC0DE', '#F03F8C'],
            ['#FFE3A0', '#F59A1B'],
        ],
    },
    teal: {
        paper: '#04282B',
        fills: [
            ['#9BFFEA', '#0E9E92'],
            ['#FFC8A8', '#FF6038'],
            ['#A9D0FF', '#3A6BF0'],
        ],
    },
    sky: {
        paper: '#0A1540',
        fills: [
            ['#B3D0FF', '#3B68F5'],
            ['#FFD79A', '#FF7A2E'],
            ['#9BFFE2', '#0E9E92'],
        ],
    },
    brick: {
        paper: '#33080D',
        fills: [
            ['#FFC2A8', '#F23D30'],
            ['#FFEDA8', '#F7A416'],
            ['#F5B0DA', '#B92C7C'],
        ],
    },
    moss: {
        paper: '#12240A',
        fills: [
            ['#E2FF9E', '#62B517'],
            ['#FFC2A8', '#FF5A3C'],
            ['#A9D0FF', '#3A6BF0'],
        ],
    },
    gold: {
        paper: '#2C1A05',
        fills: [
            ['#FFF0A8', '#F09A10'],
            ['#FFB9B0', '#EE3D55'],
            ['#D9C8FF', '#8257F0'],
        ],
    },
    rose: {
        paper: '#36071C',
        fills: [
            ['#FFBCD0', '#F0306E'],
            ['#CFC0FF', '#7650F5'],
            ['#FFDCA8', '#FF8A35'],
        ],
    },
} satisfies Record<string, Theme>;

export type ThemeName = keyof typeof THEMES;

/** Which colour of its theme a shape takes. `dim` is the first one, pulled towards the page. */
export type Tone = 0 | 1 | 2 | 'dim';

export const toRgb = (hex: string): Rgb => [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
];

export const mixRgb = (from: Rgb, to: Rgb, t: number): Rgb => [
    from[0] + (to[0] - from[0]) * t,
    from[1] + (to[1] - from[1]) * t,
    from[2] + (to[2] - from[2]) * t,
];

const DIM = 0.45;

export function fillOf(theme: ThemeName, tone: Tone): { top: Rgb; bottom: Rgb } {
    const { paper: page, fills } = THEMES[theme];
    const [top, bottom] = fills[tone === 'dim' ? 0 : tone];
    if (tone !== 'dim') {
        return { top: toRgb(top), bottom: toRgb(bottom) };
    }
    const paper = toRgb(page);
    return { top: mixRgb(toRgb(top), paper, DIM), bottom: mixRgb(toRgb(bottom), paper, DIM) };
}
