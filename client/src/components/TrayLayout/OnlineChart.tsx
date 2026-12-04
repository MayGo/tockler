import { Box, Button, ButtonGroup, HStack, Text, VisuallyHidden, VStack } from '@chakra-ui/react';
import { useColorModeValue } from '../ui/color-mode';
import { DateTime } from 'luxon';
import { ReactNode, useContext, useEffect, useId, useState } from 'react';
import { VictoryContainer, VictoryPie, VictoryStyleInterface } from 'victory';
import { ITrackItem } from '../../@types/ITrackItem';
import { RootContext } from '../../RootContext';
import { useChartThemeState } from '../../routes/ChartThemeProvider';
import { COLORS, displayColor } from '../../constants';
import { shortTime } from '../../time.util';
import { getOnlineTime } from '../PieCharts/MetricTiles.utils';
import { ShortTimeInterval } from '../TrayList/ShortTimeInterval';
import { ChartCircles } from './ChartCircles';
import { CLOCK_MODE, getOnlineTimesForChart, getQuarters, getTotalOnlineDuration } from './OnlineChart.util';
import { OnlineChartTooltipLabel } from './OnlineChartTooltipLabel';

const QUARTER_LABEL_HEIGHT = 16;
const STACK_GAP = 6;

const hourLabel = (date: DateTime) => date.toFormat('HH:mm');

// A label beside the dial may take two lines (the hour the dial starts and ends at); above and below it the
// height is fixed, because the overlays on the dial are placed from it.
const QuarterLabel = ({ beside = false, ...props }: { beside?: boolean; children?: ReactNode }) => (
    <Box minWidth="2.25rem" height={beside ? undefined : `${QUARTER_LABEL_HEIGHT}px`} aria-hidden>
        <Text textStyle="xs" color="fg.muted" textAlign="center" whiteSpace="pre-line" {...props} />
    </Box>
);

const MINUTES = 60 * 1000;

// Between the two hours at the seam of the 12-hour dial, so each stands on its own side of the ring's edge.
const SEAM_GAP = '\u2003\u2002';

/** How long the current stretch at the computer has lasted, and the one before it. */
function useSessions(items: ITrackItem[]) {
    const { workSettings } = useContext(RootContext);
    const { sessionLength, minBreakTime } = workSettings;
    const [currentSession, setCurrentSession] = useState<number>(0);
    const [lastSession, setLastSession] = useState<number | undefined>();

    useEffect(() => {
        const grouped = getTotalOnlineDuration(DateTime.now(), items, minBreakTime);
        setCurrentSession(grouped[0]);
        setLastSession(grouped.length > 1 ? grouped[1] : undefined);
    }, [items, minBreakTime]);

    const sessionLengthMs = sessionLength * MINUTES;

    return { currentSession, lastSession, sessionLengthMs, sessionIsOvertime: currentSession > sessionLengthMs };
}

// The newest online period reaches to within this of the current time while the computer is in use.
const LIVE_WITHIN_MS = 90 * 1000;

/** True while online time is still being added: the total may count up between refreshes. */
const isOnlineNow = (items: ITrackItem[]) =>
    items.some((item) => item.app === 'ONLINE' && Date.now() - item.endDate < LIVE_WITHIN_MS);

const SummaryFigure = ({ label, color, children }: { label: string; color: string; children: ReactNode }) => (
    <HStack gap={1.5} whiteSpace="nowrap">
        <Box w="8px" h="8px" borderRadius="2px" bg={color} flexShrink={0} aria-hidden />
        <Text color="fg.muted">{label}</Text>
        <Text fontWeight="semibold" fontVariantNumeric="tabular-nums">
            {children}
        </Text>
    </HStack>
);

/** A figure in a lower corner of the dial's area, under the curve of the ring. */
const CornerFigure = ({
    side,
    label,
    color,
    children,
}: {
    side: 'left' | 'right';
    label: string;
    /** Set when the figure is drawn on the dial, in the colour it has there. */
    color?: string;
    children: ReactNode;
}) => (
    <Box position="absolute" bottom={0} {...{ [side]: 0 }} textAlign={side} textStyle="xs" whiteSpace="nowrap">
        <HStack gap={1.5} color="fg.muted" justifyContent={side === 'right' ? 'flex-end' : undefined}>
            {color && <Box w="8px" h="8px" borderRadius="2px" bg={color} flexShrink={0} aria-hidden />}
            {label}
        </HStack>
        <Text fontVariantNumeric="tabular-nums" color="fg.muted">
            {children}
        </Text>
    </Box>
);

// How far from the tip the edges of the ring's first hour are whole again.
const EDGE_FADE = 14;

interface DialRing {
    width: number;
    innerWidth: number;
    /** The colour of the empty ring, as ChartCircles draws it. */
    trackColor: string;
}

/**
 * Where the 12-hour dial starts and ends. The ring overlaps itself there: its last hour ends in a round tip that
 * lies on the first hour and casts a shadow on it. The tip touches the hour itself, so no time is hidden after it.
 * The edges of the first hour fade out before the tip: beside it they were double lines, and the tip looked square.
 */
const DialSeam = ({
    angle,
    startColor,
    width,
    innerWidth,
    trackColor,
}: DialRing & {
    /** Clockwise from the top, in degrees. */
    angle: number;
    /** What the ring shows at its first minute. It goes on under the tip. */
    startColor: string;
}) => {
    const id = useId();
    const contactShadow = useColorModeValue('rgba(20, 18, 40, 0.2)', 'rgba(0, 0, 0, 0.4)');
    const castShadow = useColorModeValue('rgba(20, 18, 40, 0.2)', 'rgba(0, 0, 0, 0.5)');
    const outline = 'var(--chakra-colors-border-control)';
    // The outlines fade into the ring itself. Faded to the page's colour they looked like a highlight.
    const edgeColor = startColor === 'transparent' ? trackColor : startColor;
    const centre = width / 2;
    const ringWidth = (width - innerWidth) / 2;
    // The outlines are 1px wide: the outer one is inside the ring's edge, the inner one is outside it.
    const outerLine = width / 2 - 0.5;
    const tipRadius = ringWidth / 2;
    const tipOrbit = outerLine - tipRadius;
    const tipAngle = -Math.asin(tipRadius / tipOrbit);
    const at = (radius: number, radians: number) =>
        `${centre + radius * Math.sin(radians)} ${centre - radius * Math.cos(radians)}`;
    const arc = (radius: number, end: number) =>
        `M ${at(radius, tipAngle)} A ${radius} ${radius} 0 0 1 ${at(radius, end)}`;
    const tip = {
        cx: centre + tipOrbit * Math.sin(tipAngle),
        cy: centre - tipOrbit * Math.cos(tipAngle),
        r: tipRadius,
    };

    return (
        <g transform={`rotate(${angle} ${centre} ${centre})`}>
            <defs>
                <filter id={`${id}-contact`} x="-100%" y="-100%" width="300%" height="300%">
                    <feGaussianBlur stdDeviation={1.5} />
                </filter>
                <filter id={`${id}-cast`} x="-150%" y="-150%" width="400%" height="400%">
                    <feGaussianBlur stdDeviation={5} />
                </filter>
                <linearGradient
                    id={`${id}-edge`}
                    gradientUnits="userSpaceOnUse"
                    x1={centre}
                    x2={centre + EDGE_FADE}
                    y1={0}
                    y2={0}
                >
                    <stop offset={0} stopColor={edgeColor} />
                    <stop offset={1} stopColor={edgeColor} stopOpacity={0} />
                </linearGradient>
                {/* As strong as the ring's outlines where it leaves them, and faint at the end of the tip. */}
                <linearGradient
                    id={`${id}-tip`}
                    gradientUnits="userSpaceOnUse"
                    x1={tip.cx}
                    x2={tip.cx + tipRadius}
                    y1={0}
                    y2={0}
                >
                    <stop offset={0} stopColor={outline} />
                    <stop offset={1} stopColor={outline} stopOpacity={0.4} />
                </linearGradient>
                <mask id={`${id}-under`} maskUnits="userSpaceOnUse" x={0} y={0} width={width} height={width}>
                    <path d={arc(tipOrbit, Math.PI / 3)} fill="none" stroke="white" strokeWidth={ringWidth + 1} />
                    <circle {...tip} fill="black" />
                </mask>
            </defs>
            <g mask={`url(#${id}-under)`} fill="none">
                <path d={arc(tipOrbit, 0)} stroke={trackColor} strokeWidth={ringWidth - 1} />
                <path d={arc(tipOrbit, 0)} stroke={startColor} strokeWidth={ringWidth - 1} strokeOpacity={0.9} />
                <path d={arc(outerLine, Math.PI / 3)} stroke={`url(#${id}-edge)`} />
                <path d={arc(outerLine - ringWidth, Math.PI / 3)} stroke={`url(#${id}-edge)`} />
                <circle {...tip} cx={tip.cx + 3} fill={castShadow} filter={`url(#${id}-cast)`} />
                <circle {...tip} cx={tip.cx + 1} fill={contactShadow} filter={`url(#${id}-contact)`} />
            </g>
            <path
                d={`M ${at(outerLine, tipAngle)} A ${tipRadius} ${tipRadius} 0 0 1 ${at(outerLine - ringWidth, tipAngle)}`}
                fill="none"
                stroke={`url(#${id}-tip)`}
            />
        </g>
    );
};

// The short lines that tie each hour label to its place on the ring: from just outside the ring towards the label.
const TICK_GAP = 1;
const TICK_LENGTH = 4;

/** A thin line at the top, the right, the bottom and the left of the ring, where the four hour labels point. */
const HourTicks = ({ width }: { width: number }) => {
    const centre = width / 2;
    const from = centre + TICK_GAP;
    return (
        <g stroke="var(--chakra-colors-fg-subtle)" strokeWidth={1} strokeLinecap="round">
            {[0, 90, 180, 270].map((angle) => (
                <line
                    key={angle}
                    x1={centre}
                    x2={centre}
                    y1={centre - from}
                    y2={centre - from - TICK_LENGTH}
                    transform={`rotate(${angle} ${centre} ${centre})`}
                />
            ))}
        </g>
    );
};

/** The current time, as a hand across the ring. The ring's outlines run on under it. */
const NowHand = ({
    angle,
    color,
    width,
    innerWidth,
    trackColor,
}: DialRing & {
    /** Clockwise from the top, in degrees. */
    angle: number;
    color: string;
}) => {
    const centre = width / 2;
    const inner = centre - innerWidth / 2;

    return (
        <g transform={`rotate(${angle} ${centre} ${centre})`}>
            <line x1={centre} x2={centre} y1={1} y2={inner - 0.5} stroke={trackColor} strokeWidth={7} />
            {/* It reaches past the outer edge, so it reads as a hand and not as a period. The session arc is
                just inside the inner edge, and the hand stops before it. */}
            <line
                x1={centre}
                x2={centre}
                y1={-4}
                y2={inner - 1.5}
                stroke={color}
                strokeWidth={3}
                strokeLinecap="round"
            />
        </g>
    );
};

/** The dial's two figures on one line, for when the dial is folded away. */
export const OnlineSummary = ({ items }: { items: ITrackItem[] }) => {
    const { currentSession, sessionIsOvertime, sessionLengthMs } = useSessions(items);
    const now = DateTime.now();
    const onlineToday = getOnlineTime(items, [now.startOf('day'), now.endOf('day')]);

    return (
        <HStack gap={4} textStyle="xs">
            <SummaryFigure label="Online today" color={COLORS.green}>
                <ShortTimeInterval totalMs={onlineToday} ticking={isOnlineNow(items)} />
            </SummaryFigure>
            <SummaryFigure label="This session" color={sessionIsOvertime ? 'red.solid' : 'brand.solid'}>
                <ShortTimeInterval totalMs={currentSession} />
                {/* Against the session length from Settings, so a small figure reads as "just started". */}
                {sessionLengthMs > 0 && (
                    <Text as="span" color="fg.muted" fontWeight="normal">
                        {' '}
                        of {Math.round(sessionLengthMs / MINUTES)}m
                    </Text>
                )}
            </SummaryFigure>
        </HStack>
    );
};

export const OnlineChart = ({ items }: { items: ITrackItem[] }) => {
    const { chartTheme } = useChartThemeState();
    const [mode, setMode] = useState(CLOCK_MODE.HOURS_12);
    const onlineSinceColor = useColorModeValue('var(--chakra-colors-brand-600)', 'var(--chakra-colors-brand-400)');
    const trackColor = useColorModeValue('var(--chakra-colors-bg-subtle)', 'var(--chakra-colors-bg-muted)');
    const overtimeColor = 'var(--chakra-colors-red-500)';

    const { currentSession, lastSession, sessionLengthMs: MAX_TIMER, sessionIsOvertime } = useSessions(items);

    const width = 164;
    const innerWidth = 126;
    // The session arc sits inside the ring; its box is centred on the dial under the top label.
    const ringOffset = (width - innerWidth) / 2;
    const [startDate, , , , endDate] = getQuarters(DateTime.now(), mode);

    // The 12-hour dial is laid out like a clock face: 12 at the top, whichever twelve hours it covers. The
    // period starts part of the way round. That point is both its first and its last hour, and the label there
    // gives both: side by side above or below the dial, one over the other beside it.
    const dialOffset = mode === CLOCK_MODE.HOURS_12 ? ((startDate.hour % 12) / 12) * 360 : 0;
    const labelAt = (screenAngle: number) => {
        const turned = (((screenAngle - dialOffset) % 360) + 360) % 360;
        if (turned === 0) {
            if (mode !== CLOCK_MODE.HOURS_12) {
                return hourLabel(startDate);
            }
            // The day runs clockwise from the seam, so its start is on the side clockwise of it: to the left at
            // the bottom, to the right at the top, above on the left side and below on the right.
            const [first, second] =
                screenAngle === 180 || screenAngle === 270
                    ? [hourLabel(startDate), hourLabel(endDate)]
                    : [hourLabel(endDate), hourLabel(startDate)];
            const isBeside = screenAngle === 90 || screenAngle === 270;
            return `${first}${isBeside ? '\n' : SEAM_GAP}${second}`;
        }
        return hourLabel(startDate.plus({ hours: (turned / 360) * mode }));
    };

    const onlineTimeMs = getOnlineTime(items, [startDate, endDate]);

    const pieData = getOnlineTimesForChart({
        beginClamp: startDate,
        endClamp: endDate,
        items,
    });

    const style: VictoryStyleInterface = {
        data: {
            fill: ({ datum }) => displayColor(datum?.color),
            stroke: ({ datum }) => displayColor(datum?.color),
            strokeWidth: 0,
            fillOpacity: 0.9,
        },
    };

    // Nothing is left of a session that has run past its length: the arc is then the whole circle.
    const sessionLeft = Math.max(MAX_TIMER - currentSession, 0);

    // Where "now" falls on the dial. The dial runs clockwise from the top.
    const nowFraction = (Date.now() - startDate.toMillis()) / (endDate.toMillis() - startDate.toMillis());
    const ring = { width, innerWidth, trackColor };

    // The dial as text, for screen readers.
    const onlinePeriods = pieData
        .filter((item) => item.color && item.color !== 'transparent' && item.endDate > item.beginDate)
        .map(
            (item) =>
                `${hourLabel(DateTime.fromMillis(item.beginDate))} to ${hourLabel(DateTime.fromMillis(item.endDate))}`,
        )
        .join(', ');

    return (
        <VStack position="relative" gap={`${STACK_GAP}px`}>
            {/* The dial as a list, for screen readers. */}
            <VisuallyHidden>
                <h2>Online periods on the dial</h2>
                <p>{onlinePeriods || 'No online time in this period.'}</p>
            </VisuallyHidden>
            <QuarterLabel>{labelAt(0)}</QuarterLabel>

            <HStack>
                <QuarterLabel beside>{labelAt(270)}</QuarterLabel>

                <Box>
                    <ChartCircles
                        width={width}
                        innerWidth={innerWidth}
                        onlineTime={<ShortTimeInterval totalMs={onlineTimeMs} ticking={isOnlineNow(items)} />}
                    />
                    <VictoryPie
                        theme={chartTheme}
                        padding={0}
                        width={width}
                        height={width}
                        innerRadius={innerWidth / 2}
                        startAngle={dialOffset}
                        endAngle={dialOffset + 360}
                        containerComponent={
                            <VictoryContainer
                                responsive={false}
                                title={`Online time on a ${mode === CLOCK_MODE.HOURS_12 ? 12 : 24} hour dial, ${hourLabel(startDate)} to ${hourLabel(endDate)}, laid out like a clock face`}
                                // The periods are listed once, in the text before the dial.
                                desc="The online periods are listed before this dial."
                            />
                        }
                        style={style}
                        labelComponent={
                            <OnlineChartTooltipLabel width={width} innerWidth={innerWidth - 10} theme={chartTheme} />
                        }
                        y={(datum) => datum.diff}
                        data={pieData}
                    />
                    <Box
                        position="absolute"
                        top={`${QUARTER_LABEL_HEIGHT + STACK_GAP}px`}
                        left="50%"
                        ml={`${-width / 2}px`}
                        zIndex={10}
                        pointerEvents="none"
                    >
                        <svg width={width} height={width} overflow="visible" aria-hidden>
                            <HourTicks width={width} />
                            {mode === CLOCK_MODE.HOURS_12 && (
                                <DialSeam
                                    {...ring}
                                    angle={dialOffset}
                                    startColor={displayColor(pieData[0]?.color ?? 'transparent')}
                                />
                            )}
                            {nowFraction >= 0 && nowFraction <= 1 && (
                                // The same purple as the "now" line on the timeline.
                                <NowHand {...ring} angle={nowFraction * 360 + dialOffset} color={onlineSinceColor} />
                            )}
                        </svg>
                    </Box>
                    <Box
                        position="absolute"
                        top={0}
                        mt={`${QUARTER_LABEL_HEIGHT + STACK_GAP + ringOffset}px`}
                        left="50%"
                        ml={`${-(innerWidth / 2)}px`}
                        zIndex={10}
                        pointerEvents="none"
                    >
                        <svg style={{ pointerEvents: 'none' }} width={innerWidth} height={innerWidth} aria-hidden>
                            <VictoryPie
                                theme={chartTheme}
                                padding={2}
                                width={innerWidth}
                                height={innerWidth}
                                standalone={false}
                                innerRadius={innerWidth / 2 - 5}
                                // Round ends, as the ring has. A full circle has none.
                                cornerRadius={sessionIsOvertime ? 0 : 1.5}
                                containerComponent={
                                    <VictoryContainer responsive={false} style={{ pointerEvents: 'none' }} />
                                }
                                style={style}
                                y={(datum) => datum.diff}
                                labels={() => null}
                                // Clockwise from the top, so the arc fills up as the session goes on.
                                data={[
                                    {
                                        x: 1,
                                        diff: currentSession,
                                        color: sessionIsOvertime ? overtimeColor : onlineSinceColor,
                                    },
                                    { x: 2, diff: sessionLeft, color: 'transparent' },
                                ]}
                            />
                        </svg>
                    </Box>
                </Box>

                <QuarterLabel beside>{labelAt(90)}</QuarterLabel>
            </HStack>

            <QuarterLabel>{labelAt(180)}</QuarterLabel>
            {nowFraction >= 0 && nowFraction <= 1 && (
                // In the corner opposite the 12h and 24h buttons: under the dial it ran into the hour labels
                // whenever the current time was near the bottom.
                <HStack gap={1.5} position="absolute" alignSelf="flex-start" top="3px" aria-hidden>
                    <Box w="3px" h="10px" bg="brand.solid" borderRadius="full" />
                    <Text textStyle="xs" color="fg.muted">
                        Now {DateTime.now().toFormat('HH:mm')}
                    </Text>
                </HStack>
            )}
            <CornerFigure side="left" label="This session" color={sessionIsOvertime ? 'red.solid' : 'brand.solid'}>
                <Text as="span" color={sessionIsOvertime ? 'fg.error' : 'brand.fg'} fontWeight="medium">
                    <ShortTimeInterval totalMs={currentSession} />
                </Text>
                {/* Against the session length from Settings, as in the folded strip. */}
                {MAX_TIMER > 0 && ` of ${Math.round(MAX_TIMER / MINUTES)}m`}
            </CornerFigure>
            {!!lastSession && (
                <CornerFigure side="right" label="Last session">
                    {shortTime(lastSession, { largest: 2, units: ['d', 'h', 'm', 's'] })}
                </CornerFigure>
            )}
            <ButtonGroup
                attached
                variant="outline"
                size="xs"
                position="absolute"
                alignSelf="flex-end"
                role="group"
                aria-label="Hours on the dial"
            >
                {[CLOCK_MODE.HOURS_12, CLOCK_MODE.HOURS_24].map((option) => (
                    <Button
                        key={option}
                        variant={mode === option ? 'subtle' : 'outline'}
                        aria-pressed={mode === option}
                        zIndex={mode === option ? 1 : undefined}
                        px={2}
                        onClick={() => setMode(option)}
                    >
                        {option === CLOCK_MODE.HOURS_12 ? '12h' : '24h'}
                    </Button>
                ))}
            </ButtonGroup>
        </VStack>
    );
};
