interface BrushHandleProps {
    smaller?: boolean;
    /** Handles centred left of this x, or right of `hideAfterX`, are not drawn: that edge is outside the view. */
    hideBeforeX?: number;
    hideAfterX?: number;
    /** Set by Victory: the handle's hit area, centred on the brush edge. */
    x?: number;
    width?: number;
}

const VISIBLE_WIDTH = 8;

/** Drawn handle, centred in the hit area Victory reserves for it (its `handleWidth`). */
export const BrushHandle = ({ smaller = false, x = 0, width = 0, hideBeforeX, hideAfterX }: BrushHandleProps) => {
    const height = smaller ? 20 : 25;
    const centre = x + width / 2;

    if ((hideBeforeX !== undefined && centre < hideBeforeX) || (hideAfterX !== undefined && centre > hideAfterX)) {
        return null;
    }

    return (
        <rect
            x={centre - VISIBLE_WIDTH / 2}
            y={smaller ? 1 : 2}
            width={VISIBLE_WIDTH}
            height={height}
            rx={2}
            ry={2}
            // The panel's own surface with the accent as outline: white would be the brightest thing on a dark page.
            fill="var(--chakra-colors-bg-panel)"
            stroke="var(--chakra-colors-brand-focus-ring)"
            strokeWidth={1.5}
            style={{ cursor: 'ew-resize' }}
        />
    );
};
