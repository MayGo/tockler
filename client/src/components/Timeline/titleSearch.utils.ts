import { DateTime } from 'luxon';
import { containsAllWords } from '../TrackItemTable/TrackItemTable.utils';
import { CallbackArgs, NumberOrCallback, StringOrCallback } from 'victory';
import { ITrackItem } from '../../@types/ITrackItem';
import { themedColor } from '../../color.util';
import { displayColor } from '../../constants';
import { isMixedBlock } from './timeline.utils';

export const normalizeKeyword = (keyword: string) => keyword.trim().toLowerCase();

/** Every word of `keyword` must be in the title, in any order. `keyword` must already be normalized. */
export const matchesTitleKeyword = (item: Pick<ITrackItem, 'title'>, keyword: string) =>
    keyword.length > 0 && containsAllWords(item.title ?? '', keyword);

/**
 * Total time covered by `items` inside `range`, in ms.
 * Overlapping items (e.g. an app item and a task log at the same time) are counted once.
 */
export const getMergedDurationMs = (items: ITrackItem[], range: DateTime[]) => {
    const rangeBegin = range[0].toMillis();
    const rangeEnd = range[1].toMillis();

    const intervals = items
        .map((item) => [Math.max(item.beginDate, rangeBegin), Math.min(item.endDate, rangeEnd)] as const)
        .filter(([begin, end]) => end > begin)
        .sort((a, b) => a[0] - b[0]);

    let total = 0;
    let currentBegin: number | undefined;
    let currentEnd = 0;

    for (const [begin, end] of intervals) {
        if (currentBegin === undefined || begin > currentEnd) {
            if (currentBegin !== undefined) {
                total += currentEnd - currentBegin;
            }
            currentBegin = begin;
            currentEnd = end;
        } else {
            currentEnd = Math.max(currentEnd, end);
        }
    }

    if (currentBegin !== undefined) {
        total += currentEnd - currentBegin;
    }

    return total;
};

const HIGHLIGHT_STROKE = { light: '#d97706', dark: '#fbbf24' };

/** How much of its main app's colour a block of several apps keeps. */
export const MIXED_BLOCK_OPACITY = 0.5;

/** Id of the SVG pattern that draws idle time as stripes. The timeline defines it once for the page. */
export const IDLE_PATTERN_ID = 'tockler-idle-stripes';

type StatusDatum = { taskName?: string; app?: string; color?: string } | undefined;

const isStatus = (datum: StatusDatum, state: string) => datum?.taskName === 'StatusTrackItem' && datum.app === state;
const isOffline = (datum: StatusDatum) => isStatus(datum, 'OFFLINE');

/** Online is a solid bar, idle is striped and offline is an outline. */
const statusFill = (datum: StatusDatum) => {
    if (isStatus(datum, 'IDLE')) {
        return `url(#${IDLE_PATTERN_ID})`;
    }
    if (isOffline(datum)) {
        return 'transparent';
    }
    return displayColor(datum?.color);
};

const statusEdge = (datum: StatusDatum, fallback: string) => displayColor(datum?.color) || fallback;

/**
 * The colour moved part of the way to black, 40% unless told otherwise: an edge that separates a light bar from a
 * light background.
 */
const darken = (color: string, kept = 0.6) => {
    const hex = /^#([0-9a-f]{6})$/i.exec(color)?.[1];
    if (!hex) {
        return color;
    }
    const channel = (index: number) =>
        Math.round(parseInt(hex.slice(index, index + 2), 16) * kept)
            .toString(16)
            .padStart(2, '0');
    return `#${channel(0)}${channel(2)}${channel(4)}`;
};

const mixedEdge = (color: string | undefined, isDark: boolean) => {
    const shown = themedColor(displayColor(color) ?? '', isDark);
    // A little darker than the colour on the light theme: enough to hold the block's edge, not a frame round it.
    return isDark ? shown : darken(shown, 0.82);
};

interface BarStyleBase {
    isDark: boolean;
    stroke: string;
    strokeWidth: number;
}

/**
 * Victory bar `data` style for the timeline while a title filter is active: bars that do not match fade but keep
 * their colour, matching bars get a thick outline, which also keeps very short items visible. The Status lane has
 * no titles and is left as it is.
 */
export const titleHighlightBarStyle = (keyword: string, { isDark, stroke, strokeWidth }: BarStyleBase) => {
    const theme = isDark ? 'dark' : 'light';
    const isStatusItem = ({ datum }: CallbackArgs) => datum?.taskName === 'StatusTrackItem';
    const isMatch = (args: CallbackArgs) =>
        !!keyword && !isStatusItem(args) && matchesTitleKeyword(args.datum ?? {}, keyword);
    const isFaded = (args: CallbackArgs) => !!keyword && !isStatusItem(args) && !isMatch(args);

    return {
        // On the dark theme a colour too deep to be made out against the chart is lifted until it can be.
        fill: ((args) => themedColor(statusFill(args.datum), isDark)) satisfies StringOrCallback,
        // A block of several apps is a pale tint of its main app: only a stretch of one app is drawn solid.
        fillOpacity: ((args) =>
            isFaded(args) ? 0.3 : isMixedBlock(args.datum) ? MIXED_BLOCK_OPACITY : 1) satisfies NumberOrCallback,
        stroke: ((args) =>
            isMatch(args)
                ? HIGHLIGHT_STROKE[theme]
                : isStatusItem(args)
                  ? theme === 'dark'
                      ? statusEdge(args.datum, stroke)
                      : darken(statusEdge(args.datum, stroke))
                  : isMixedBlock(args.datum)
                    ? // The block's own colour as its edge: the pale fill alone is faint against the chart.
                      mixedEdge(args.datum?.color, theme === 'dark')
                    : stroke) satisfies StringOrCallback,
        strokeWidth: ((args) =>
            isMatch(args)
                ? 2
                : isOffline(args.datum)
                  ? 1.5
                  : isStatusItem(args) || isMixedBlock(args.datum)
                    ? 1
                    : strokeWidth) satisfies NumberOrCallback,
    };
};

/** Draw matching items last so their outlines aren't covered by neighbouring bars. */
export const matchesLast = <T extends Pick<ITrackItem, 'title'>>(items: T[], keyword: string) =>
    keyword
        ? [
              ...items.filter((item) => !matchesTitleKeyword(item, keyword)),
              ...items.filter((item) => matchesTitleKeyword(item, keyword)),
          ]
        : items;
