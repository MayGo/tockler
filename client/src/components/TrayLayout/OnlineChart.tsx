import { Box, Button, ButtonGroup, HStack, Text, VisuallyHidden, VStack } from '@chakra-ui/react';
import { useColorModeValue } from '../ui/color-mode';
import { DateTime } from 'luxon';
import { ReactNode, useContext, useEffect, useState } from 'react';
import { VictoryContainer, VictoryPie, VictoryStyleInterface } from 'victory';
import { ITrackItem } from '../../@types/ITrackItem';
import { RootContext } from '../../RootContext';
import { useChartThemeState } from '../../routes/ChartThemeProvider';
import { COLORS, displayColor } from '../../constants';
import { getOnlineTime } from '../PieCharts/MetricTiles.utils';
import { ShortTimeInterval } from '../TrayList/ShortTimeInterval';
import { Tooltip } from '../ui/tooltip';
import { ChartCircles } from './ChartCircles';
import {
    CLOCK_MODE,
    getDialMarks,
    getDialWindow,
    getOnlineTimesForChart,
    getSessionArc,
    getTotalOnlineDuration,
} from './OnlineChart.util';
import { OnlineChartTooltipLabel } from './OnlineChartTooltipLabel';

const hourLabel = (date: DateTime) => date.toFormat('HH:mm');

// Room around the ring for the hours named beside it and for "Now" above it.
const DIAL_MARGIN = { x: 48, y: 24 };
// How far outside the ring a mark's tick ends and its label starts.
const TICK_LENGTH = 4;
const LABEL_GAP = 8;
// The hand at the current time, and the arc of the current session that ends under it.
const NOW_HAND_WIDTH = 3;
const SESSION_ARC_WIDTH = 3;
// How much of the arc shows beside the hand at the least, so a session of a few minutes has a mark.
const SESSION_ARC_MIN_VISIBLE = 4;

const MINUTES = 60 * 1000;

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
    const overtimeColor = 'var(--chakra-colors-red-500)';

    const { currentSession, lastSession, sessionLengthMs: MAX_TIMER, sessionIsOvertime } = useSessions(items);

    const width = 164;
    const innerWidth = 126;

    // The ring is the last 12 or 24 hours, clockwise, ending at the current time at the top. The hand and its
    // label are always there, and no hour has to be named twice where the ring starts and ends.
    const now = DateTime.now();
    const dialWindow = getDialWindow(now, mode);
    const [startDate, endDate] = dialWindow;
    const marks = getDialMarks(dialWindow, mode);

    // The figure in the middle is the day's, as in the folded strip, whatever the ring covers.
    const onlineTodayMs = getOnlineTime(items, [now.startOf('day'), now.endOf('day')]);

    const pieData = getOnlineTimesForChart({ beginClamp: startDate, endClamp: endDate, items });

    const style: VictoryStyleInterface = {
        data: {
            fill: ({ datum }) => displayColor(datum?.color),
            stroke: ({ datum }) => displayColor(datum?.color),
            strokeWidth: 0,
            fillOpacity: 0.9,
        },
    };

    const centre = width / 2;
    // The current session on the ring's own hours: an arc just inside the ring, from when the session began
    // to the hand. As a share of the session length it could not be seen until the session was well on.
    const sessionArc = getSessionArc({
        sessionMs: currentSession,
        windowMs: mode * 60 * MINUTES,
        centre,
        radius: innerWidth / 2 - 2 - SESSION_ARC_WIDTH / 2,
        // The hand lies over the arc's last pixel and a half.
        minLength: SESSION_ARC_MIN_VISIBLE + NOW_HAND_WIDTH / 2,
    });
    const pointAt = (angle: number, radius: number) => {
        const radians = (angle * Math.PI) / 180;
        return { x: centre + radius * Math.sin(radians), y: centre - radius * Math.cos(radians) };
    };
    // The hand reaches past both edges of the ring, so it reads as a hand and not as a gap between periods.
    const nowInner = pointAt(0, innerWidth / 2 - 4);
    const nowOuter = pointAt(0, width / 2 + 3);

    // The dial as text, for screen readers.
    const onlinePeriods = pieData
        .filter((item) => item.color && item.color !== 'transparent' && item.endDate > item.beginDate)
        .map(
            (item) =>
                `${hourLabel(DateTime.fromMillis(item.beginDate))} to ${hourLabel(DateTime.fromMillis(item.endDate))}`,
        )
        .join(', ');

    return (
        <VStack position="relative" gap={0}>
            {/* The dial as a list, for screen readers. */}
            <VisuallyHidden>
                <h2>Online periods on the dial</h2>
                <p>{onlinePeriods || 'No online time in this period.'}</p>
            </VisuallyHidden>
            <Box position="relative" width={`${width + DIAL_MARGIN.x * 2}px`} height={`${width + DIAL_MARGIN.y * 2}px`}>
                <Box
                    position="absolute"
                    left={`${DIAL_MARGIN.x}px`}
                    top={`${DIAL_MARGIN.y}px`}
                    width={`${width}px`}
                    height={`${width}px`}
                >
                    <ChartCircles
                        width={width}
                        innerWidth={innerWidth}
                        onlineTimeMs={<ShortTimeInterval totalMs={onlineTodayMs} ticking={isOnlineNow(items)} />}
                        lastSessionMs={lastSession}
                        currentSession={<ShortTimeInterval totalMs={currentSession} />}
                        sessionLengthMinutes={Math.round(MAX_TIMER / MINUTES)}
                    />
                    <VictoryPie
                        theme={chartTheme}
                        padding={0}
                        width={width}
                        height={width}
                        innerRadius={innerWidth / 2}
                        containerComponent={
                            <VictoryContainer
                                responsive={false}
                                title={`Online time over the last ${mode} hours, ${hourLabel(startDate)} to ${hourLabel(endDate)}, clockwise, ending at the current time at the top`}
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
                    {/* The hours named around the ring, each with a tick, and the hand at the current time. */}
                    <Box position="absolute" top={0} left={0} zIndex={11} pointerEvents="none">
                        <svg width={width} height={width} overflow="visible" aria-hidden>
                            {marks.map(({ angle, label }) => {
                                const from = pointAt(angle, width / 2 + 1);
                                const to = pointAt(angle, width / 2 + 1 + TICK_LENGTH);
                                return (
                                    <line
                                        key={label}
                                        x1={from.x}
                                        y1={from.y}
                                        x2={to.x}
                                        y2={to.y}
                                        stroke="var(--chakra-colors-border-control)"
                                        strokeWidth={1}
                                    />
                                );
                            })}
                            {/* A break in the ring where the oldest hour meets the newest. */}
                            <line
                                x1={nowInner.x}
                                y1={nowInner.y}
                                x2={nowOuter.x}
                                y2={nowOuter.y}
                                stroke="var(--chakra-colors-bg)"
                                strokeWidth={9}
                            />
                            {/* Over the break and under the hand, so its end at the current time meets the
                                hand. Red once the session has run past its length. */}
                            {sessionArc && (
                                <path
                                    d={sessionArc.path}
                                    fill="none"
                                    stroke={sessionIsOvertime ? overtimeColor : onlineSinceColor}
                                    strokeWidth={SESSION_ARC_WIDTH}
                                    data-testid="session-arc"
                                />
                            )}
                            {/* The same purple as the "now" line on the timeline. */}
                            <line
                                x1={nowInner.x}
                                y1={nowInner.y}
                                x2={nowOuter.x}
                                y2={nowOuter.y}
                                stroke={onlineSinceColor}
                                strokeWidth={NOW_HAND_WIDTH}
                                strokeLinecap="round"
                            />
                        </svg>
                    </Box>
                </Box>
                {/* Each label starts at the end of its tick and grows away from the ring. */}
                {marks.map(({ angle, label }) => {
                    const radians = (angle * Math.PI) / 180;
                    const anchor = pointAt(angle, width / 2 + 1 + TICK_LENGTH + LABEL_GAP / 2);
                    return (
                        <Text
                            key={label}
                            position="absolute"
                            left={`${DIAL_MARGIN.x + anchor.x}px`}
                            top={`${DIAL_MARGIN.y + anchor.y}px`}
                            transform={`translate(${(Math.sin(radians) - 1) * 50}%, ${(-Math.cos(radians) - 1) * 50}%)`}
                            textStyle="xs"
                            lineHeight="1"
                            color="fg.muted"
                            fontVariantNumeric="tabular-nums"
                            whiteSpace="nowrap"
                            aria-hidden
                        >
                            {label}
                        </Text>
                    );
                })}
                {/* Right above the hand it names. */}
                <HStack
                    gap={1.5}
                    position="absolute"
                    left="50%"
                    top={`${DIAL_MARGIN.y - 7}px`}
                    transform="translate(-50%, -100%)"
                    whiteSpace="nowrap"
                    aria-hidden
                >
                    <Box w="3px" h="10px" bg="brand.solid" borderRadius="full" />
                    <Text textStyle="xs" lineHeight="1" color="fg.muted" fontVariantNumeric="tabular-nums">
                        Now {hourLabel(now)}
                    </Text>
                </HStack>
            </Box>
            {/* Which way the ring runs and where it begins. Beside the 12h and 24h buttons there are 104px,
                and the line would run into the hour labels: it has the line under the ring to itself. */}
            <Text
                textStyle="xs"
                color="fg.muted"
                textAlign="center"
                whiteSpace="nowrap"
                fontVariantNumeric="tabular-nums"
                mt={1}
            >
                {`Last ${mode} hours, clockwise from ${hourLabel(startDate)}`}
            </Text>
            <ButtonGroup
                attached
                variant="outline"
                size="xs"
                position="absolute"
                top={0}
                alignSelf="flex-end"
                role="group"
                aria-label="Hours on the dial"
            >
                {[CLOCK_MODE.HOURS_12, CLOCK_MODE.HOURS_24].map((option) => (
                    <Tooltip key={option} content={`The last ${option} hours`}>
                        <Button
                            variant={mode === option ? 'subtle' : 'outline'}
                            aria-pressed={mode === option}
                            zIndex={mode === option ? 1 : undefined}
                            px={2}
                            onClick={() => setMode(option)}
                        >
                            {option === CLOCK_MODE.HOURS_12 ? '12h' : '24h'}
                        </Button>
                    </Tooltip>
                ))}
            </ButtonGroup>
        </VStack>
    );
};
