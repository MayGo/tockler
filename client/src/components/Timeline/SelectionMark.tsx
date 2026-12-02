import { CSSProperties } from 'react';
import { CLIPPED_MARK, CLIPPED_MARK_ROOM } from './clippedEnds';

/** The outline of whatever is selected in the chart, in the focus colour of each theme. */
const SELECTED_STROKE = { light: '#5536C0', dark: '#B6A4FF' };

const GAP = 2;
const LINE = 2;

interface SelectionRingProps {
    x: number;
    y: number;
    width: number;
    height: number;
    /** The corner radius of the bar inside, so the outline follows its shape. */
    corner?: number;
    isDark: boolean;
}

/**
 * The one mark for a selected bar: a solid outline, set off from the bar by a gap in the colour of the chart's
 * surface. The gap is what makes the outline read on a pale bar and on a dark one, and next to a neighbour.
 */
export const SelectionRing = ({ x, y, width, height, corner = 0, isDark }: SelectionRingProps) => (
    <g pointerEvents="none" aria-hidden data-selection-mark>
        <rect
            x={x - GAP / 2}
            y={y - GAP / 2}
            width={width + GAP}
            height={height + GAP}
            rx={corner + GAP / 2}
            fill="none"
            stroke="var(--chakra-colors-bg-subtle)"
            strokeWidth={GAP}
        />
        <rect
            x={x - GAP - LINE / 2}
            y={y - GAP - LINE / 2}
            width={width + GAP * 2 + LINE}
            height={height + GAP * 2 + LINE}
            rx={corner + GAP + LINE / 2}
            fill="none"
            stroke={SELECTED_STROKE[isDark ? 'dark' : 'light']}
            strokeWidth={LINE}
        />
    </g>
);

interface LaneMarkProps {
    /** Set by Victory: time runs along its `y`. */
    scale?: { y?: ((value: number) => number) & { range: () => number[] } };
    from: number;
    to: number;
    /**
     * The lane's centre and the height of its bars, in the chart's own units. Not `height`: Victory gives every
     * chart child the chart's own under that name, and the mark then ran from under the Task lane past the axis.
     */
    laneCentre: number;
    laneHeight: number;
    isDark: boolean;
}

/** The selection mark round a stretch of a lane, cut to the plot like the bars are. */
export const LaneMark = ({ scale, from, to, laneCentre, laneHeight, isDark }: LaneMarkProps) => {
    const toPixels = scale?.y;
    if (!toPixels) {
        return null;
    }
    const [plotLeft = 0, plotRight = 0] = toPixels.range();
    const left = Math.max(toPixels(from), plotLeft);
    const right = Math.min(toPixels(to), plotRight);
    if (!Number.isFinite(left) || !Number.isFinite(right) || right < left) {
        return null;
    }
    return (
        <SelectionRing
            x={left}
            y={laneCentre - laneHeight / 2}
            width={Math.max(right - left, 1)}
            height={laneHeight}
            isDark={isDark}
        />
    );
};

const CHEVRON_TILE = { width: CLIPPED_MARK.width, height: 18 };
const TASK_CORNER = 4;

/** A chevron on a small tile, pointing off the edge of the plot. Its words show when the pointer rests on it. */
const ClippedEnd = ({
    x,
    centreY,
    points,
    note,
}: {
    x: number;
    centreY: number;
    points: 'left' | 'right';
    note: string;
}) => {
    const centreX = x + CHEVRON_TILE.width / 2;
    const tip = points === 'left' ? -2 : 2;
    return (
        // Hidden from screen readers: the bar's own name carries the same words.
        <g aria-hidden>
            <title>{note}</title>
            <rect
                x={x}
                y={centreY - CHEVRON_TILE.height / 2}
                width={CHEVRON_TILE.width}
                height={CHEVRON_TILE.height}
                rx={4}
                fill="var(--chakra-colors-bg-panel)"
                fillOpacity={0.92}
            />
            <path
                d={`M ${centreX - tip} ${centreY - 4} L ${centreX + tip} ${centreY} L ${centreX - tip} ${centreY + 4}`}
                fill="none"
                stroke="var(--chakra-colors-fg)"
                strokeWidth={1.75}
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </g>
    );
};

interface DraftBrushProps {
    /** False for a selected item that cannot be resized: it has no draft, and its lane draws its mark. */
    shown: boolean;
    isDark: boolean;
    /** The words for an end of the task that lies outside the visible range, e.g. "Starts at 14:35". */
    startNote?: string;
    endNote?: string;
    /** Set by Victory: the part of the task inside the plot. */
    x?: number;
    y?: number;
    width?: number;
    height?: number;
    style?: CSSProperties;
}

/**
 * The draft of the task being edited, drawn by the brush so it follows a drag as it happens: the bar that will be
 * saved, the selection mark round it, and a chevron at each end that the visible range cuts off.
 */
export const DraftBrush = ({
    shown,
    isDark,
    startNote,
    endNote,
    x = 0,
    y = 0,
    width = 0,
    height = 0,
    style,
}: DraftBrushProps) => {
    if (!shown) {
        return null;
    }
    const corner = Math.min(TASK_CORNER, width / 4);
    const centreY = y + height / 2;
    // Each chevron needs its tile and some bar on both sides of it; a shorter stretch keeps the plain mark.
    const notes = [startNote, endNote].filter(Boolean).length;
    const hasRoom = width >= notes * (CLIPPED_MARK_ROOM + CLIPPED_MARK.inset);
    return (
        <>
            <rect x={x} y={y} width={width} height={height} rx={corner} style={style} />
            <SelectionRing x={x} y={y} width={width} height={height} corner={corner} isDark={isDark} />
            {hasRoom && startNote && (
                <ClippedEnd x={x + CLIPPED_MARK.inset} centreY={centreY} points="left" note={startNote} />
            )}
            {hasRoom && endNote && (
                <ClippedEnd x={x + width - CLIPPED_MARK_ROOM} centreY={centreY} points="right" note={endNote} />
            )}
        </>
    );
};
