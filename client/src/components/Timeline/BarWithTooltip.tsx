import { Box, Text } from '@chakra-ui/react';
import { ReactNode, useCallback, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bar } from 'victory';
import { TrackItemType } from '../../enum/TrackItemType';
import { useAppIcon } from '../../services/appIcons';
import { AppIcon } from '../AppIcon';

export interface BarTooltipContent {
    title: string;
    subtitle?: string;
    /** A line with a colour gets a square of it in front: the key for a series. */
    lines?: (string | { text: string; color: string })[];
    color?: string;
    /** The recorded app, when the bar is one: its icon is shown beside the name. */
    app?: string;
}

interface Anchor {
    x: number;
    top: number;
    bottom: number;
    /** The bar's own left and right edges. */
    left: number;
    right: number;
    /** The chart the bar is in, time axis included. */
    chartTop: number;
    chartBottom: number;
    chartLeft: number;
    chartRight: number;
}

/**
 * Where the card goes. `under-chart` keeps all of a chart with several lanes readable. `beside` puts it next to
 * the bar inside the plot, for a chart with a heading above it and more content right under it. `above` puts it
 * over the bar, clear of the bars on either side, for a chart of many thin bars.
 */
export type TooltipPlacement = 'under-chart' | 'beside' | 'above';

interface HoveredBar {
    anchor: Anchor;
    content: BarTooltipContent;
}

const TOOLTIP_GAP = 10;

const TOOLTIP_HALF_WIDTH = 150;
// The tallest card: a name, two lines of title and two more lines.
const TOOLTIP_HEIGHT = 112;
// The card clears the chart's own padding under the time axis.
const GAP_UNDER_CHART = 12;

const position = (anchor: Anchor, placement: TooltipPlacement) => {
    if (placement === 'above') {
        const centre = (anchor.left + anchor.right) / 2;
        const left = Math.min(Math.max(centre, TOOLTIP_HALF_WIDTH / 2 + 8), window.innerWidth - TOOLTIP_HALF_WIDTH - 8);
        // Under the bar's foot instead, when the window ends before the card would.
        return anchor.top - TOOLTIP_GAP - TOOLTIP_HEIGHT >= 0
            ? { left, top: anchor.top - TOOLTIP_GAP, transform: 'translate(-50%, -100%)' }
            : { left, top: anchor.bottom + TOOLTIP_GAP, transform: 'translate(-50%, 0)' };
    }
    if (placement === 'beside') {
        // To the right of the bar, or to its left when the chart ends before the card would.
        const fitsRight =
            anchor.right + TOOLTIP_GAP + TOOLTIP_HALF_WIDTH * 2 <= Math.min(anchor.chartRight, window.innerWidth);
        const top = Math.max(anchor.chartTop + 4, Math.min(anchor.top, anchor.chartBottom - TOOLTIP_HEIGHT));
        return fitsRight
            ? { left: anchor.right + TOOLTIP_GAP, top, transform: 'none' }
            : { left: anchor.left - TOOLTIP_GAP, top, transform: 'translate(-100%, 0)' };
    }
    // Keep the card inside the window when the pointer is near either edge.
    const left = Math.min(Math.max(anchor.x, TOOLTIP_HALF_WIDTH + 8), window.innerWidth - TOOLTIP_HALF_WIDTH - 8);
    // Under the whole chart: the three lanes, the time axis and the controls above stay readable while a bar is
    // looked at. Only at the foot of the window, where there is no room, the card goes over the bar.
    const underChart = anchor.chartBottom + GAP_UNDER_CHART;
    return underChart + TOOLTIP_HEIGHT <= window.innerHeight
        ? { left, top: underChart, transform: 'translate(-50%, 0)' }
        : { left, top: anchor.top - 8, transform: 'translate(-50%, -100%)' };
};

const BarTooltip = ({ anchor, content, placement }: HoveredBar & { placement: TooltipPlacement }) => {
    const { left, top, transform } = position(anchor, placement);

    return createPortal(
        <Box
            role="tooltip"
            position="fixed"
            left={`${left}px`}
            top={`${top}px`}
            transform={transform}
            maxW={`${TOOLTIP_HALF_WIDTH * 2}px`}
            minW="160px"
            bg="bg.panel"
            borderWidth="1px"
            borderColor="border"
            borderRadius="md"
            boxShadow="lg"
            px={3}
            py={2}
            zIndex={1500}
            pointerEvents="none"
            textStyle="xs"
        >
            <Box display="flex" alignItems="center" gap={2}>
                {content.color && (
                    <Box w="8px" h="8px" borderRadius="2px" bg={content.color} flexShrink={0} aria-hidden />
                )}
                {content.app && <AppIcon app={content.app} />}
                <Text fontWeight="semibold" textStyle="sm" lineClamp={1}>
                    {content.title}
                </Text>
            </Box>
            {content.subtitle && (
                <Text mt={0.5} lineClamp={2} wordBreak="break-word">
                    {content.subtitle}
                </Text>
            )}
            {content.lines?.map((line) =>
                typeof line === 'string' ? (
                    <Text key={line} mt={0.5} color="fg.muted" lineClamp={1}>
                        {line}
                    </Text>
                ) : (
                    <Box key={line.text} mt={0.5} display="flex" alignItems="center" gap={2}>
                        <Box w="8px" h="8px" borderRadius="2px" bg={line.color} flexShrink={0} aria-hidden />
                        <Text lineClamp={1}>{line.text}</Text>
                    </Box>
                ),
            )}
        </Box>,
        document.body,
    );
};

/**
 * The card for the bar under the pointer or keyboard focus. The chart owns this state, not the bars: live view
 * redraws the bars every few seconds, and a card kept by a bar would vanish with it.
 */
export const useBarTooltip = (placement: TooltipPlacement = 'under-chart') => {
    const [hovered, setHovered] = useState<HoveredBar | null>(null);
    const onHoverChange = useCallback((next: HoveredBar | null) => setHovered(next), []);

    return { onHoverChange, tooltip: hovered ? <BarTooltip {...hovered} placement={placement} /> : null };
};

const DARK_TEXT = '#16161D';
const LIGHT_TEXT = '#FFFFFF';

const luminance = (hex: string) => {
    const channel = (index: number) => {
        const value = parseInt(hex.slice(index, index + 2), 16) / 255;
        return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
};

/** Black or white, whichever has the higher contrast ratio against the bar's fill. */
const readableOn = (fill: string | undefined) => {
    const hex = /^#([0-9a-f]{6})$/i.exec(fill ?? '')?.[1];
    if (!hex) {
        return DARK_TEXT;
    }
    const fillLuminance = luminance(hex);
    const contrastWithDark = (fillLuminance + 0.05) / (luminance(DARK_TEXT.slice(1)) + 0.05);
    const contrastWithLight = 1.05 / (fillLuminance + 0.05);
    return contrastWithDark >= contrastWithLight ? DARK_TEXT : LIGHT_TEXT;
};

const LABEL_FONT_SIZE = 12;
const LABEL_PADDING = 6;
// Inter at 11px averages about this many pixels per character.
const CHARACTER_WIDTH = 6.9;
const APP_NAME_SHOWN = 8;
const MIX_STRIP_HEIGHT = 5;
const TASK_NAME_SHOWN = 4;
// A bar too short for its name still says what it is: a task by its initial, an app by its icon.
const INITIAL_MIN_WIDTH = 14;
const ICON_MIN_WIDTH = 24;
const ICON_TILE = 18;
const ICON_SIZE = 14;

interface PropsI {
    datum?: any;
    index?: number;
    onClickBarItem?: (datum: any, clientX: number) => void;
    getTooltipLabel: (datum: any) => BarTooltipContent;
    onHoverChange: (hovered: HoveredBar | null) => void;
    /**
     * Text drawn inside the bar when it fits. Several texts are tried in order and the first that fits whole is
     * used; when none does, the last one is cut short.
     */
    getBarLabel?: (datum: any) => string | string[] | undefined;
    /**
     * What a bar that stands for several items is made of, as shares of its length. Drawn as a thin strip along
     * the bar's lower edge, so the bar does not pass for a single item.
     */
    getMix?: (datum: any) => { color?: string; share: number }[] | undefined;
    /** The height of the bars, for placing the strip. */
    laneHeight?: number;
    /**
     * The stretch of time the label may use: several neighbouring bars of one app share one label. `null` means
     * another bar of the run draws it; without an answer the label uses the bar's own extent.
     */
    getLabelSpan?: (datum: any) => [number, number] | null | undefined;
    /** Read by screen readers when the bar has keyboard focus. Bars without it are not focusable. */
    getAriaLabel?: (datum: any) => string;
    /** Bars greyed out by a search; their labels take the page's text colour. */
    isDimmed?: (datum: any) => boolean;
    /** The bar Tab lands on; the arrow keys reach the others. */
    isTabStop?: (datum: any) => boolean;
    /**
     * A chart draws its bars in one pass and their labels in a second one, so a label that runs across several
     * bars of one app is not cut by the next bar. Without it a bar draws both.
     */
    draws?: 'bar' | 'label';
    x?: number;
    y?: number;
    scale?: any;
    style?: any;
}

/** Moves focus to the nearest bar in the given direction: along the lane, or to the lane above or below. */
const focusNeighbour = (current: SVGElement, key: string) => {
    const svg = current.ownerSVGElement;
    if (!svg) {
        return;
    }
    const bounds = svg.getBoundingClientRect();
    const here = current.getBoundingClientRect();
    const centre = (rect: DOMRect) => (Math.max(rect.left, bounds.left) + Math.min(rect.right, bounds.right)) / 2;
    const bars = [...svg.querySelectorAll<SVGElement>('path[role="button"]')]
        .filter((bar) => bar !== current)
        .map((bar) => ({ bar, rect: bar.getBoundingClientRect() }))
        // Bars outside the visible range are still in the document; skip them.
        .filter(({ rect }) => rect.right > bounds.left && rect.left < bounds.right);
    const sameLane = bars.filter(({ rect }) => Math.abs(rect.top - here.top) < 2);
    // Up and down go to the neighbouring lane, to the bar closest to where focus is now.
    const closestInNextLane = (candidates: typeof bars) => {
        const nearestTop = candidates
            .map(({ rect }) => rect.top)
            .sort((a, b) => Math.abs(a - here.top) - Math.abs(b - here.top))[0];
        return candidates
            .filter(({ rect }) => Math.abs(rect.top - nearestTop) < 2)
            .sort((a, b) => Math.abs(centre(a.rect) - centre(here)) - Math.abs(centre(b.rect) - centre(here)))[0];
    };

    const target =
        key === 'ArrowRight'
            ? sameLane.filter(({ rect }) => rect.left >= here.left).sort((a, b) => a.rect.left - b.rect.left)[0]
            : key === 'ArrowLeft'
              ? sameLane.filter(({ rect }) => rect.left <= here.left).sort((a, b) => b.rect.left - a.rect.left)[0]
              : key === 'ArrowUp'
                ? closestInNextLane(bars.filter(({ rect }) => rect.bottom < here.top + 2))
                : closestInNextLane(bars.filter(({ rect }) => rect.top > here.bottom - 2));
    target?.bar.focus();
};

export const BarWithTooltip = ({
    datum = {},
    index = 0,
    onClickBarItem,
    getTooltipLabel,
    onHoverChange,
    getBarLabel,
    getLabelSpan,
    getAriaLabel,
    isTabStop: isTabStopFn,
    isDimmed,
    draws,
    getMix,
    laneHeight = 0,
    x = 0,
    y = 0,
    ...rest
}: PropsI) => {
    const show = (element: Element, clientX?: number) => {
        const rect = element.getBoundingClientRect();
        const visibleLeft = Math.max(rect.left, 0);
        const visibleRight = Math.min(rect.right, window.innerWidth);
        const chart = element.closest('svg')?.getBoundingClientRect();
        onHoverChange({
            anchor: {
                x: clientX ?? (visibleLeft + visibleRight) / 2,
                top: rect.top,
                bottom: rect.bottom,
                left: visibleLeft,
                right: visibleRight,
                chartTop: chart?.top ?? rect.top,
                chartBottom: chart?.bottom ?? rect.bottom,
                chartLeft: chart?.left ?? 0,
                chartRight: chart?.right ?? window.innerWidth,
            },
            content: getTooltipLabel(datum),
        });
    };

    const open = (element: Element, clientX?: number) => {
        if (onClickBarItem) {
            const rect = element.getBoundingClientRect();
            onHoverChange(null);
            onClickBarItem(datum, clientX ?? (rect.left + rect.right) / 2);
        }
    };

    const events = {
        // The card follows the pointer along the bar and sits just above it.
        onMouseEnter: (event: React.MouseEvent<SVGElement>) => show(event.currentTarget, event.clientX),
        onMouseMove: (event: React.MouseEvent<SVGElement>) => show(event.currentTarget, event.clientX),
        onMouseLeave: () => onHoverChange(null),
        onClick: (event: React.MouseEvent<SVGElement>) => open(event.currentTarget, event.clientX),
        onFocus: (event: React.FocusEvent<SVGElement>) => show(event.currentTarget),
        onBlur: () => onHoverChange(null),
        onKeyDown: (event: React.KeyboardEvent<SVGElement>) => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                open(event.currentTarget);
            } else if (event.key.startsWith('Arrow')) {
                event.preventDefault();
                focusNeighbour(event.currentTarget, event.key);
            }
        },
    };

    const isTabStop = isTabStopFn ? isTabStopFn(datum) : index === 0;

    const keyboardProps = getAriaLabel
        ? {
              role: 'button',
              ariaLabel: getAriaLabel(datum),
              // One tab stop for the whole chart; the arrow keys move between bars.
              tabIndex: isTabStop ? 0 : -1,
          }
        : {};

    // Asked for by every bar that could show one, so the hook runs the same way on each render.
    const appIcon = useAppIcon(
        draws !== 'bar' && getBarLabel && datum.taskName === TrackItemType.AppTrackItem ? datum.app : undefined,
    );

    let label: ReactNode = null;
    const labelTexts = getBarLabel?.(datum);
    const candidates = labelTexts === undefined ? [] : Array.isArray(labelTexts) ? labelTexts : [labelTexts];
    const lastCandidate = candidates[candidates.length - 1];
    const span = getLabelSpan?.(datum);

    // The strip of what a grouped bar is made of, along its lower edge.
    let mixStrip: ReactNode = null;
    const mix = draws === 'bar' ? undefined : getMix?.(datum);
    if (mix && mix.length > 1 && rest.scale?.y && laneHeight > 0) {
        const [plotLeft, plotRight] = rest.scale.y.range();
        const barLeft = Math.max(rest.scale.y(datum.beginDate), plotLeft);
        const barRight = Math.min(rest.scale.y(datum.endDate), plotRight);
        const barWidth = Math.max(barRight - barLeft, 0);
        // Where each part starts: the shares before it, added up.
        const starts = mix.map((_, index) => mix.slice(0, index).reduce((sum, part) => sum + part.share, 0));
        mixStrip = (
            <g pointerEvents="none" aria-hidden>
                {/* A hairline in the page's surface colour sets the strip off from the block above it. */}
                <rect
                    x={barLeft}
                    y={y + laneHeight / 2 - MIX_STRIP_HEIGHT - 1}
                    width={barWidth}
                    height={1}
                    fill="var(--chakra-colors-bg-subtle)"
                />
                {mix.map((part, index) => (
                    <rect
                        key={index}
                        x={barLeft + barWidth * (starts[index] ?? 0)}
                        y={y + laneHeight / 2 - MIX_STRIP_HEIGHT}
                        width={Math.max(barWidth * part.share, 0)}
                        height={MIX_STRIP_HEIGHT}
                        fill={part.color ?? 'var(--chakra-colors-border-emphasized)'}
                    />
                ))}
            </g>
        );
    }

    if (lastCandidate && rest.scale?.y && span !== null) {
        const [spanBegin, spanEnd] = span ?? [datum.beginDate, datum.endDate];
        // These charts are horizontal: Victory's `y` scale runs along the time axis and `y` is the lane's centre.
        const [plotLeft, plotRight] = rest.scale.y.range();
        const left = Math.max(rest.scale.y(spanBegin), plotLeft);
        const right = Math.min(rest.scale.y(spanEnd), plotRight);
        const available = right - left - LABEL_PADDING * 2;
        const characters = Math.floor(available / CHARACTER_WIDTH);
        // A name is cut short only when enough of it stays to be read: "Google C…" says which app, "Goo…" does
        // not. A task has no icon and few bars, so its name shows as soon as a handful of letters fit.
        const isTask = datum.taskName === TrackItemType.LogTrackItem;
        const fitsCutShort = characters >= (isTask ? TASK_NAME_SHOWN : APP_NAME_SHOWN);
        const whole = candidates.find((candidate) => candidate.length <= characters);
        const width = right - left;
        const centre = (left + right) / 2;
        if (!whole && !fitsCutShort && isDimmed?.(datum)) {
            label = null;
        } else if (!whole && !fitsCutShort && isTask && width >= INITIAL_MIN_WIDTH) {
            label = (
                <text
                    x={centre}
                    y={y}
                    dy="0.35em"
                    textAnchor="middle"
                    style={{ fontSize: LABEL_FONT_SIZE, fontWeight: 600 }}
                    fill={readableOn(datum.color)}
                    pointerEvents="none"
                    aria-hidden
                >
                    {lastCandidate.trim().charAt(0).toUpperCase()}
                </text>
            );
        } else if (!whole && !fitsCutShort && appIcon && width >= ICON_MIN_WIDTH) {
            // A grouped bar has a strip along its foot; the icon sits in the part above it.
            const iconCentreY = mix && mix.length > 1 ? y - MIX_STRIP_HEIGHT / 2 : y;
            label = (
                <g pointerEvents="none" aria-hidden>
                    <rect
                        x={centre - ICON_TILE / 2}
                        y={iconCentreY - ICON_TILE / 2}
                        width={ICON_TILE}
                        height={ICON_TILE}
                        rx={4}
                        fill="var(--chakra-colors-bg-panel)"
                        fillOpacity={0.92}
                    />
                    <image
                        href={appIcon}
                        x={centre - ICON_SIZE / 2}
                        y={iconCentreY - ICON_SIZE / 2}
                        width={ICON_SIZE}
                        height={ICON_SIZE}
                    />
                </g>
            );
        } else if (whole || fitsCutShort) {
            const shown = whole ?? `${lastCandidate.slice(0, characters - 1)}…`;
            // A label over several bars of one app gets a patch of their colour under it, so the lines between
            // those bars do not show through the gaps of the text.
            const backing =
                span && !isDimmed?.(datum) ? (
                    <rect
                        x={left + LABEL_PADDING - 2}
                        y={y - 8}
                        width={shown.length * CHARACTER_WIDTH + 4}
                        height={16}
                        fill={datum.color}
                        pointerEvents="none"
                        aria-hidden
                    />
                ) : null;
            label = (
                <>
                    {backing}
                    <text
                        x={left + LABEL_PADDING}
                        y={y}
                        dy="0.35em"
                        // As a style: the page's font size would win over the SVG attribute.
                        style={{
                            fontSize: LABEL_FONT_SIZE,
                            fontWeight: 500,
                            // A halo in the bar's colour: lines between neighbouring bars pass behind the text.
                            ...(isDimmed?.(datum)
                                ? {}
                                : {
                                      paintOrder: 'stroke',
                                      stroke: datum.color,
                                      strokeWidth: 3,
                                      strokeLinejoin: 'round',
                                  }),
                        }}
                        fill={isDimmed?.(datum) ? 'var(--chakra-colors-fg)' : readableOn(datum.color)}
                        fillOpacity={isDimmed?.(datum) ? 0.55 : 1}
                        pointerEvents="none"
                        aria-hidden
                    >
                        {shown}
                    </text>
                </>
            );
        }
    }

    if (draws === 'label') {
        return (
            <>
                {mixStrip}
                {label}
            </>
        );
    }
    return (
        <>
            <Bar datum={datum} index={index} x={x} y={y} {...rest} {...keyboardProps} events={events} />
            {draws === 'bar' ? null : mixStrip}
            {draws === 'bar' ? null : label}
        </>
    );
};
