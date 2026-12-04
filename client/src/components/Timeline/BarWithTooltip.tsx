import { Box, Text } from '@chakra-ui/react';
import { ReactNode, useCallback, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bar } from 'victory';
import { readableOn, themedColor } from '../../color.util';
import { TrackItemType } from '../../enum/TrackItemType';
import { useAppIcon } from '../../services/appIcons';
import { AppIcon } from '../AppIcon';
import { ColorSwatch } from '../ColorSwatch';
import { useColorMode } from '../ui/color-mode';
import { appLabelFor, CHARACTER_WIDTH, ICON_GAP, ICON_TILE, iconTileLeft, LABEL_PADDING, textWidth } from './appLabel';

export interface BarTooltipContent {
    title: string;
    subtitle?: string;
    /** A line with a colour gets a square of it in front: the key for a series. */
    lines?: (string | { text: string; color: string })[];
    color?: string;
    /** The recorded app, when the bar is one: its icon is shown beside the name. */
    app?: string;
    /** Where the bar stands on its chart's own axis, for a chart that marks the pointed-at column. */
    at?: number;
    /** Lines under a rule at the foot of the card: what the bar the item belongs to stands for. */
    footer?: string[];
}

/** Where the pointer is along a bar, from 0 at its start to 1 at its end. Nothing for keyboard focus. */
export type PointerAlong = number | undefined;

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

interface HoveredBar {
    anchor: Anchor;
    content: BarTooltipContent;
    /** The bar was reached with the keyboard: its card also says which keys go on from here. */
    viaKeyboard?: boolean;
}

const TOOLTIP_HALF_WIDTH = 150;
// The tallest card: a name, two lines of title and two more lines.
const TOOLTIP_HEIGHT = 112;
// The card clears the chart's own padding under the time axis.
const GAP_UNDER_CHART = 12;

const position = (anchor: Anchor) => {
    // Keep the card inside the window when the pointer is near either edge.
    const left = Math.min(Math.max(anchor.x, TOOLTIP_HALF_WIDTH + 8), window.innerWidth - TOOLTIP_HALF_WIDTH - 8);
    // Under the whole chart: the three lanes, the time axis and the controls above stay readable while a bar is
    // looked at. Only at the foot of the window, where there is no room, the card goes over the bar.
    const underChart = anchor.chartBottom + GAP_UNDER_CHART;
    return underChart + TOOLTIP_HEIGHT <= window.innerHeight
        ? { left, top: underChart, transform: 'translate(-50%, 0)' }
        : { left, top: anchor.top - 8, transform: 'translate(-50%, -100%)' };
};

const BarTooltip = ({ anchor, content, viaKeyboard }: HoveredBar) => {
    const { left, top, transform } = position(anchor);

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
                {content.color && <ColorSwatch color={content.color} size={8} />}
                {content.app && <AppIcon app={content.app} color={content.color} />}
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
            {content.footer && content.footer.length > 0 && (
                <Box mt={1.5} pt={1.5} borderTopWidth="1px" borderColor="border">
                    {content.footer.map((line, index) => (
                        <Text key={line} mt={index > 0 ? 0.5 : 0} color="fg.muted" lineClamp={1}>
                            {line}
                        </Text>
                    ))}
                </Box>
            )}
            {viaKeyboard && (
                <Text mt={1.5} pt={1.5} borderTopWidth="1px" borderColor="border" color="fg.muted">
                    Arrow keys move between bars. Enter opens this one.
                </Text>
            )}
        </Box>,
        document.body,
    );
};

/**
 * The card for the bar under the pointer or keyboard focus. The chart owns this state, not the bars: live view
 * redraws the bars every few seconds, and a card kept by a bar would vanish with it.
 */
export const useBarTooltip = () => {
    const [hovered, setHovered] = useState<HoveredBar | null>(null);
    const onHoverChange = useCallback((next: HoveredBar | null) => setHovered(next), []);

    return { onHoverChange, tooltip: hovered ? <BarTooltip {...hovered} /> : null };
};

export const HOVERABLE_BAR_CLASS = 'tockler-bar';

/**
 * The bar under the pointer, for a chart that writes its values in its own heading and floats no card: nothing
 * then covers the bars beside it.
 */
export const useHoveredBar = () => {
    const [hovered, setHovered] = useState<HoveredBar | null>(null);
    const onHoverChange = useCallback((next: HoveredBar | null) => setHovered(next), []);
    return { onHoverChange, content: hovered?.content ?? null };
};

const LABEL_FONT_SIZE = 12;
// A task's name is cut short only while six letters of it and the ellipsis still fit: "Bi…" names nothing, and
// neither did one letter or two without the ellipsis. A shorter bar has its colour, its tooltip and the Tasks list.
const TASK_NAME_SHOWN = 7;
// The strip along the foot of a block of several apps.
const STRIP_HEIGHT = 4;
// The strip's part for the apps it does not name.
const NEUTRAL_BAND = '#8a8f98';
const ICON_SIZE = 14;

interface PropsI {
    datum?: any;
    index?: number;
    onClickBarItem?: (datum: any, clientX: number) => void;
    /** The card for the bar; `along` says where the pointer is on it, for a bar that stands for several items. */
    getTooltipLabel: (datum: any, along?: PointerAlong) => BarTooltipContent;
    onHoverChange: (hovered: HoveredBar | null) => void;
    /**
     * Text drawn inside the bar when it fits. For a task, several texts are tried in order and the first that fits
     * whole is used; when none does, the last one is cut short. For an app it is the app's name, which is shown
     * whole beside the app's icon or not at all.
     */
    getBarLabel?: (datum: any) => string | string[] | undefined;
    /**
     * The stretch of time the label may use: several neighbouring bars of one app share one label. `null` means
     * another bar of the run draws it; without an answer the label uses the bar's own extent.
     */
    getLabelSpan?: (datum: any) => [number, number] | null | undefined;
    /** Pixels the label starts later by, for a bar whose start carries a mark the label would run under. */
    getLabelInset?: (datum: any) => number;
    /** Read by screen readers when the bar has keyboard focus. Bars without it are not focusable. */
    getAriaLabel?: (datum: any) => string;
    /**
     * The parts of the strip along the foot of a bar that stands for several apps: each app's share of the bar's
     * time, the main app first. One part or none means no strip.
     */
    getLayers?: (datum: any) => { color?: string; share: number }[];
    /** The height of the bars, for placing the strip. */
    laneHeight?: number;
    /** A bar that shows its app's icon and never the name: a block of several apps, which one name would misdescribe. */
    isIconOnly?: (datum: any) => boolean;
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
    getLabelInset,
    getAriaLabel,
    isTabStop: isTabStopFn,
    isDimmed,
    isIconOnly,
    getLayers,
    laneHeight = 0,
    draws,
    x = 0,
    y = 0,
    ...rest
}: PropsI) => {
    const isDark = useColorMode().colorMode === 'dark';
    const show = (element: Element, clientX?: number, viaKeyboard = false) => {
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
            content: getTooltipLabel(
                datum,
                clientX === undefined || rect.width <= 0
                    ? undefined
                    : Math.min(Math.max((clientX - rect.left) / rect.width, 0), 1),
            ),
            viaKeyboard,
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
        onFocus: (event: React.FocusEvent<SVGElement>) =>
            show(event.currentTarget, undefined, !!getAriaLabel && event.currentTarget.matches(':focus-visible')),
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

    // What a block of several apps is made of, as a thin strip along its foot. The block keeps its main app's
    // colour above the strip, so the lane still reads as one app after another.
    let bands: ReactNode = null;
    const layers = draws === 'bar' ? [] : (getLayers?.(datum) ?? []);
    if (layers.length > 1 && rest.scale?.y && laneHeight > 0) {
        const [plotLeft, plotRight] = rest.scale.y.range();
        const barLeft = Math.max(rest.scale.y(datum.beginDate), plotLeft);
        const barRight = Math.min(rest.scale.y(datum.endDate), plotRight);
        const barWidth = Math.max(barRight - barLeft, 0);
        const top = y + laneHeight / 2 - STRIP_HEIGHT;
        // Where each part starts: the shares before it, added up.
        const starts = layers.map((_, index) => layers.slice(0, index).reduce((sum, layer) => sum + layer.share, 0));
        bands = (
            <g pointerEvents="none" aria-hidden opacity={isDimmed?.(datum) ? 0.3 : 1} data-block-strip>
                {/* A hairline in the chart's surface colour sets the strip off from the block above it. */}
                <rect x={barLeft} y={top - 1} width={barWidth} height={1} fill="var(--chakra-colors-bg-subtle)" />
                {layers.map((layer, index) => (
                    <rect
                        key={index}
                        x={barLeft + barWidth * (starts[index] ?? 0)}
                        y={top}
                        width={Math.max(barWidth * layer.share, 0)}
                        height={STRIP_HEIGHT}
                        fill={themedColor(layer.color ?? NEUTRAL_BAND, isDark)}
                    />
                ))}
            </g>
        );
    }

    if (lastCandidate && rest.scale?.y && span !== null) {
        const [spanBegin, spanEnd] = span ?? [datum.beginDate, datum.endDate];
        // These charts are horizontal: Victory's `y` scale runs along the time axis and `y` is the lane's centre.
        const [plotLeft, plotRight] = rest.scale.y.range();
        const left = Math.max(rest.scale.y(spanBegin), plotLeft) + (getLabelInset?.(datum) ?? 0);
        const right = Math.min(rest.scale.y(spanEnd), plotRight);
        const width = right - left;
        const dimmed = !!isDimmed?.(datum);
        const labelY = y;

        const nameAt = (textX: number, shown: string) => (
            <>
                {/* A label over several bars of one app gets a patch of their colour under it, so the lines
                    between those bars do not show through the gaps of the text. */}
                {span && !dimmed ? (
                    <rect
                        x={textX - 2}
                        y={labelY - 8}
                        width={textWidth(shown) + 4}
                        height={16}
                        fill={datum.color}
                        pointerEvents="none"
                        aria-hidden
                    />
                ) : null}
                <text
                    x={textX}
                    y={labelY}
                    dy="0.35em"
                    // As a style: the page's font size would win over the SVG attribute.
                    style={{
                        fontSize: LABEL_FONT_SIZE,
                        fontWeight: 500,
                        // A halo in the bar's colour: lines between neighbouring bars pass behind the text.
                        ...(dimmed
                            ? {}
                            : {
                                  paintOrder: 'stroke',
                                  stroke: datum.color,
                                  strokeWidth: 3,
                                  strokeLinejoin: 'round',
                              }),
                    }}
                    // A faded bar is close to the page's colour, so its name takes the page's quiet ink at
                    // full strength: the bar steps back, the words stay readable.
                    fill={dimmed ? 'var(--chakra-colors-fg-muted)' : readableOn(themedColor(datum.color ?? '', isDark))}
                    pointerEvents="none"
                    aria-hidden
                >
                    {shown}
                </text>
            </>
        );

        if (datum.taskName === TrackItemType.LogTrackItem) {
            const characters = Math.floor((width - LABEL_PADDING * 2) / CHARACTER_WIDTH);
            // A task has no icon and few bars, so its name shows as soon as a handful of letters fit.
            const whole = candidates.find((candidate) => candidate.length <= characters);
            if (whole || characters >= TASK_NAME_SHOWN) {
                label = nameAt(left + LABEL_PADDING, whole ?? `${lastCandidate.slice(0, characters - 1)}…`);
            }
        } else {
            // One rule for every bar of the App lane, at any zoom: icon and whole name, the icon alone, or only
            // the bar's colour. A bar faded by the title filter keeps what it carried, fainter: nothing moves
            // when a filter is typed.
            const fits = appLabelFor({ width, name: lastCandidate, hasIcon: !!appIcon });
            const shows = !isIconOnly?.(datum) ? fits : fits === 'icon-and-name' || fits === 'icon' ? 'icon' : 'none';
            const tileLeft = iconTileLeft(left, width);
            const icon =
                appIcon && (shows === 'icon' || shows === 'icon-and-name') ? (
                    <g pointerEvents="none" aria-hidden opacity={dimmed ? 0.55 : 1}>
                        <rect
                            x={tileLeft}
                            y={labelY - ICON_TILE / 2}
                            width={ICON_TILE}
                            height={ICON_TILE}
                            rx={4}
                            fill="var(--chakra-colors-bg-panel)"
                            fillOpacity={0.92}
                        />
                        <image
                            href={appIcon}
                            x={tileLeft + (ICON_TILE - ICON_SIZE) / 2}
                            y={labelY - ICON_SIZE / 2}
                            width={ICON_SIZE}
                            height={ICON_SIZE}
                        />
                    </g>
                ) : null;
            if (shows === 'icon-and-name') {
                label = (
                    <>
                        {icon}
                        {nameAt(tileLeft + ICON_TILE + ICON_GAP, lastCandidate)}
                    </>
                );
            } else if (shows === 'icon') {
                label = icon;
            } else if (shows === 'name') {
                label = nameAt(left + LABEL_PADDING, lastCandidate);
            }
        }
    }

    if (draws === 'label') {
        return (
            <>
                {bands}
                {label}
            </>
        );
    }
    return (
        <>
            <Bar
                datum={datum}
                index={index}
                x={x}
                y={y}
                {...rest}
                {...keyboardProps}
                // For a chart to style the bar under the pointer.
                className={HOVERABLE_BAR_CLASS}
                events={events}
            />
            {draws === 'bar' ? null : bands}
            {draws === 'bar' ? null : label}
        </>
    );
};
