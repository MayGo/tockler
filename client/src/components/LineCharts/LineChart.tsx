import { Box, Flex, Heading, Text } from '@chakra-ui/react';
import { values } from 'lodash';
import { ReactNode, useCallback, useContext, useLayoutEffect, useRef, useState } from 'react';

import { useMeasure } from '@uidotdev/usehooks';
import {
    DomainPaddingPropType,
    DomainTuple,
    ForAxes,
    VictoryAxis,
    VictoryBar,
    VictoryChart,
    VictoryContainer,
    VictoryGroup,
    VictoryLine,
} from 'victory';
import { COLORS, convertDate, TIME_FORMAT_SHORT } from '../../constants';
import { useChartThemeState } from '../../routes/ChartThemeProvider';
import { CALENDAR_MODE, DAY_MONTH_FORMAT } from '../../SummaryContext.util';
import { RootContext } from '../../RootContext';
import { SummaryContext } from '../../SummaryContext';
import { IOnlineTime } from '../SummaryCalendar/SummaryCalendar.util';
import { formatDurationCompact } from '../../utils';
import { BarTooltipContent, BarWithTooltip, HOVERABLE_BAR_CLASS, useHoveredBar } from '../Timeline/BarWithTooltip';
import {
    dateToDayLabel,
    weekendsOf,
    formatHourOfDay,
    formatToHours,
    onlineAxisTicks,
    UsualHours,
    usualHours,
} from './LineChart.util';

const scale: { x: 'time'; y: 'linear' } = { x: 'time', y: 'linear' };
const padding = { left: 44, top: 12, bottom: 28, right: 8 };
const CHART_HEIGHT = 190;
// The room a label such as "24 Fri" needs.
const LONG_DAY_LABEL_WIDTH = 58;

const formatTime = (d: number) => convertDate(d).toFormat(TIME_FORMAT_SHORT);

// A bar stands at its day, which a night past midnight can outlast.
const getXAxisDay = (d: IOnlineTime) => d.day;
const dayTitle = (d: IOnlineTime) => convertDate(d.day).toFormat('cccc, d MMMM');

// Flat fills, like every other bar in the app.
const onlineStyle = { data: { fill: COLORS.green, strokeWidth: 0 } };
const tasksStyle = { data: { fill: COLORS.tasks, strokeWidth: 0 } };

// The bar under the pointer darkens, so it is clear which day the line above the chart is about.
const HOVERED_BAR = { [`& .${HOVERABLE_BAR_CLASS}:hover`]: { filter: 'brightness(0.7)' } };

interface DayBandProps {
    /** Victory gives chart children the scale. */
    scale?: any;
    /** The pointed-at day on the time axis, or nothing while no bar is pointed at. */
    at: number | undefined;
    // Not `width` and `height`: Victory gives every chart child the chart's own under those names.
    bandWidth: number;
    plotHeight: number;
}

/** A band behind the pointed-at day, in both charts at once, so the eye finds the day the values belong to. */
const DayBand = ({ scale, at, bandWidth, plotHeight }: DayBandProps) => {
    const centre = at === undefined ? Number.NaN : Number(scale?.x?.(at));
    if (!Number.isFinite(centre)) {
        return null;
    }
    return (
        <rect
            x={centre - bandWidth / 2}
            y={padding.top}
            width={bandWidth}
            height={Math.max(plotHeight, 0)}
            rx={3}
            fill="var(--chakra-colors-fg)"
            fillOpacity={0.09}
            pointerEvents="none"
            aria-hidden
        />
    );
};

interface WeekendBandsProps {
    /** Victory gives chart children the scale. */
    scale?: any;
    /** Each weekend of the month as its first and last day, at midnight: one day where the month cuts it. */
    weekends: [number, number][];
    /** The width of one day on the axis. */
    dayWidth: number;
    plotHeight: number;
}

// A tint of the text colour: it shows on the card in both themes, and over the band of usual hours.
const WEEKEND_FILL = { fill: 'var(--chakra-colors-fg)', fillOpacity: 0.05 };

/** A column behind each weekend, so the weeks read apart at a glance. One per weekend, so no seam shows. */
const WeekendBands = ({ scale: chartScale, weekends, dayWidth, plotHeight }: WeekendBandsProps) => (
    <g aria-hidden pointerEvents="none">
        {weekends.map(([first, last]) => {
            const left = Number(chartScale?.x?.(first)) - dayWidth / 2;
            const right = Number(chartScale?.x?.(last)) + dayWidth / 2;
            return Number.isFinite(left) && Number.isFinite(right) ? (
                <rect
                    key={first}
                    x={left}
                    y={padding.top}
                    width={right - left}
                    height={Math.max(plotHeight, 0)}
                    {...WEEKEND_FILL}
                />
            ) : null;
        })}
    </g>
);

const WeekendSwatch = () => (
    <Flex as="li" alignItems="center" gap={1.5}>
        <Box
            w="10px"
            h="10px"
            borderRadius="2px"
            bg="color-mix(in srgb, var(--chakra-colors-fg) 12%, transparent)"
            borderWidth="1px"
            borderColor="border.emphasized"
        />
        Weekend
    </Flex>
);

interface UsualHoursBandProps {
    /** Victory gives chart children the scale. */
    scale?: { y?: (hour: number) => number };
    hours: UsualHours;
    // Not `width` and `height`: Victory gives every chart child the chart's own under those names.
    bandWidth: number;
    plotHeight: number;
}

/**
 * The hours a day usually runs between, as a band across the whole month. The bars alone are a row of
 * near-equal strokes; against the band an early start or a late end shows at a glance. Drawn first, so the
 * grid lines and the bars lie over it.
 */
const UsualHoursBand = ({ scale: chartScale, hours, bandWidth, plotHeight }: UsualHoursBandProps) => {
    const plotBottom = padding.top + Math.max(plotHeight, 0);
    const within = (y: number) => Math.min(Math.max(y, padding.top), plotBottom);
    const top = within(Number(chartScale?.y?.(hours.start)));
    const bottom = within(Number(chartScale?.y?.(hours.end)));
    if (!(bottom > top)) {
        return null;
    }
    return (
        <rect
            x={padding.left}
            y={top}
            width={Math.max(bandWidth, 0)}
            height={bottom - top}
            // One step from the card's own surface: seen, and far quieter than the green of the bars.
            fill="var(--chakra-colors-bg-muted)"
            pointerEvents="none"
            aria-hidden
        />
    );
};

const usualHoursRange = (hours: UsualHours) => `${formatHourOfDay(hours.start)}–${formatHourOfDay(hours.end)}`;

/** The key of the second chart: its one series and, when there is one, the band behind it. */
const SpanKey = ({ usual, hasWeekend }: { usual: UsualHours | null; hasWeekend: boolean }) => (
    <Flex as="ul" listStyleType="none" gap={4} textStyle="xs" color="fg.muted" whiteSpace="nowrap" aria-label="Key">
        <Flex as="li" alignItems="center" gap={1.5}>
            <Box w="10px" h="10px" borderRadius="2px" bg={COLORS.green} />
            First to last time online
        </Flex>
        {usual && (
            <Flex as="li" alignItems="center" gap={1.5}>
                {/* The band's own fill. The outline is for the swatch alone: so small, the fill would not show. */}
                <Box
                    w="10px"
                    h="10px"
                    borderRadius="2px"
                    bg="bg.muted"
                    borderWidth="1px"
                    borderColor="border.emphasized"
                />
                {`Usual hours ${usualHoursRange(usual)}`}
            </Flex>
        )}
        {hasWeekend && <WeekendSwatch />}
    </Flex>
);

/** The key of the hours chart. Tasks are left out of a period with none logged. */
const SeriesKey = ({ hasTasks, hasWeekend = false }: { hasTasks: boolean; hasWeekend?: boolean }) => (
    <Flex as="ul" listStyleType="none" gap={4} textStyle="xs" color="fg.muted" aria-label="Key">
        <Flex as="li" alignItems="center" gap={1.5}>
            <Box w="10px" h="10px" borderRadius="2px" bg={COLORS.green} />
            Online
        </Flex>
        {hasTasks && (
            <Flex as="li" alignItems="center" gap={1.5}>
                <Box w="10px" h="10px" borderRadius="2px" bg={COLORS.tasks} />
                Tasks
            </Flex>
        )}
        {hasWeekend && <WeekendSwatch />}
    </Flex>
);

const hasAnyTime = (summary: Record<string, number>) => Object.values(summary).some((ms) => ms > 0);

/**
 * The values of the bar under the pointer, written where the key is. A floating card would cover either the
 * heading or the bars beside the one it describes.
 */
const Readout = ({ content }: { content: BarTooltipContent }) => (
    <Flex alignItems="center" columnGap={3} textStyle="xs" whiteSpace="nowrap" minW={0} overflow="hidden">
        <Text fontWeight="semibold">{content.title}</Text>
        {content.lines?.map((line) =>
            typeof line === 'string' ? (
                <Text key={line} color="fg.muted" fontVariantNumeric="tabular-nums">
                    {line}
                </Text>
            ) : (
                <Flex key={line.text} alignItems="center" gap={1.5} fontVariantNumeric="tabular-nums">
                    <Box w="10px" h="10px" borderRadius="2px" bg={line.color} flexShrink={0} aria-hidden />
                    {line.text}
                </Flex>
            ),
        )}
    </Flex>
);

interface PanelProps {
    title: string;
    description: string;
    /** The line under the heading: the key for the series, or the values of the bar pointed at. */
    extra?: ReactNode;
    children: ReactNode;
}

const Panel = ({ title, description, extra, children }: PanelProps) => (
    <Box as="figure" m={0}>
        <Box as="figcaption" mb={2}>
            <Heading as="h2" size="md">
                {title}
            </Heading>
            <Text color="fg.muted" textStyle="xs">
                {description}
            </Text>
            {/* One line kept for the key and, while a bar is pointed at, its values: the chart never moves. */}
            <Flex minH="1.25rem" mt={1.5} alignItems="center">
                {extra}
            </Flex>
        </Box>
        {/* Straight on the card, with no fill of its own: a filled panel here was a box inside a box. The box
            stays, because the chart takes its size from it. */}
        <Box py={1}>{children}</Box>
    </Box>
);

const HOUR_MS = 60 * 60 * 1000;
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Year view: online hours for each month. */
const YearChart = () => {
    const { chartTheme } = useChartThemeState();
    const [ref, { width }] = useMeasure();
    const { onlineSummary, logSummary, selectedDate } = useContext(SummaryContext);

    const { onHoverChange, content: hoveredMonth } = useHoveredBar();

    const months = Array.from({ length: 12 }, (_, index) => ({
        month: index + 1,
        online: onlineSummary[String(index + 1)] ?? 0,
        tasks: logSummary[String(index + 1)] ?? 0,
    }));
    const hasTasks = hasAnyTime(logSummary);
    const maxOnline = Math.max(...months.map((m) => Math.max(m.online, m.tasks)));
    const monthTooltip = (d): BarTooltipContent => ({
        title: `${MONTH_NAMES[d.month - 1]} ${selectedDate.year}`,
        lines: [
            { text: `Online ${formatDurationCompact(d.online)}`, color: COLORS.green },
            ...(hasTasks ? [{ text: `Tasks ${formatDurationCompact(d.tasks)}`, color: COLORS.tasks }] : []),
        ],
    });

    if (maxOnline <= 0) {
        return <Text color="fg.muted">No online time was recorded in {selectedDate.year}.</Text>;
    }

    const chartWidth = width ?? 0;
    const barWidth = Math.min(Math.max(((chartWidth - padding.left - padding.right) / 12) * 0.5, 6), 44);
    // Without tasks the online bar takes the pair's place.
    const seriesBarWidth = hasTasks ? barWidth / 2 : barWidth * 0.75;

    return (
        <Box ref={ref} css={HOVERED_BAR}>
            <Panel
                title={hasTasks ? 'Online and task time per month' : 'Online time per month'}
                description={
                    hasTasks
                        ? `Hours at the computer and hours logged to tasks in each month of ${selectedDate.year}.`
                        : `Hours at the computer in each month of ${selectedDate.year}. No tasks were logged.`
                }
                extra={hoveredMonth ? <Readout content={hoveredMonth} /> : <SeriesKey hasTasks={hasTasks} />}
            >
                <VictoryChart
                    theme={chartTheme}
                    domain={{ x: [1, 12], y: [0, maxOnline / HOUR_MS] }}
                    width={chartWidth}
                    height={CHART_HEIGHT}
                    padding={padding}
                    domainPadding={{ x: [barWidth, barWidth], y: [0, 8] }}
                    containerComponent={
                        <VictoryContainer title="Online and task hours per month, as bars. The month tiles above give the figures." />
                    }
                >
                    <VictoryAxis
                        dependentAxis
                        tickCount={4}
                        crossAxis={false}
                        tickFormat={(hours: number) => `${Math.round(hours)}h`}
                    />
                    <VictoryAxis
                        tickValues={months.map((m) => m.month)}
                        tickFormat={(month: number) => MONTH_NAMES[month - 1]}
                        style={{ grid: { strokeWidth: 0 }, ticks: { size: 0 } }}
                    />
                    <VictoryGroup offset={hasTasks ? seriesBarWidth + 1 : 0}>
                        <VictoryBar
                            data={months}
                            x="month"
                            y={(d) => d.online / HOUR_MS}
                            barWidth={seriesBarWidth}
                            cornerRadius={{ top: 2 }}
                            style={onlineStyle}
                            dataComponent={
                                <BarWithTooltip onHoverChange={onHoverChange} getTooltipLabel={monthTooltip} />
                            }
                        />
                        {hasTasks && (
                            <VictoryBar
                                data={months}
                                x="month"
                                y={(d) => d.tasks / HOUR_MS}
                                barWidth={seriesBarWidth}
                                cornerRadius={{ top: 2 }}
                                style={tasksStyle}
                                dataComponent={
                                    <BarWithTooltip onHoverChange={onHoverChange} getTooltipLabel={monthTooltip} />
                                }
                            />
                        )}
                    </VictoryGroup>
                </VictoryChart>
            </Panel>
        </Box>
    );
};

// The most a chart grows to fill its card: beyond this the bars would look stretched.
const MAX_EXTRA_HEIGHT = 120;

interface LineChartProps {
    /** The height of the content beside the charts. The two charts grow to end where it does. */
    fillHeight?: number | null;
}

export const LineChart = ({ fillHeight = null }: LineChartProps) => {
    const { chartTheme } = useChartThemeState();
    const [measureRef, { width }] = useMeasure();
    const rootRef = useRef<HTMLDivElement | null>(null);
    const ref = useCallback(
        (node: HTMLDivElement | null) => {
            rootRef.current = node;
            measureRef(node);
        },
        [measureRef],
    );

    // What each of the two charts is taller by. Read from the page after each render, when its height includes
    // the value in effect: the charts' own height is that less what they were given.
    const [extraHeight, setExtraHeight] = useState(0);
    useLayoutEffect(() => {
        const height = rootRef.current?.offsetHeight ?? 0;
        const natural = height - 2 * extraHeight;
        const wanted =
            fillHeight && height > 0
                ? Math.min(Math.max(Math.floor((fillHeight - natural) / 2), 0), MAX_EXTRA_HEIGHT)
                : 0;
        if (wanted !== extraHeight) {
            setExtraHeight(wanted);
        }
    }, [fillHeight, extraHeight, width]);
    const chartHeight = CHART_HEIGHT + extraHeight;

    const { onlineTimesSummary, logSummary, selectedDate, selectedMode, dayStartHour } = useContext(SummaryContext);
    const { workSettings } = useContext(RootContext);
    const { onHoverChange, content: hoveredDay } = useHoveredBar();
    const { onHoverChange: onSpanHoverChange, content: hoveredSpan } = useHoveredBar();

    if (selectedMode !== CALENDAR_MODE.MONTH) {
        return <YearChart />;
    }

    const onlineTimesValues = values(onlineTimesSummary).filter((d) =>
        convertDate(d.day).hasSame(selectedDate, 'month'),
    );

    if (onlineTimesValues.length === 0) {
        return <Text color="fg.muted">No online time was recorded in {selectedDate.toFormat('MMMM yyyy')}.</Text>;
    }

    const daysInMonth = selectedDate.daysInMonth ?? 31;
    const targetMs = Number(workSettings.hoursToWork) * 60 * 60 * 1000;
    // The axis reaches the target so the dashed line is always in view, and ends on a labelled step above the
    // longest day, so no bar pokes out past the last grid line.
    const longest = Math.max(...onlineTimesValues.map((d) => d.online), targetMs || 0);
    const AXIS_STEP_MS = 2 * 60 * 60 * 1000;
    const maxOnline = longest > AXIS_STEP_MS ? Math.ceil(longest / AXIS_STEP_MS) * AXIS_STEP_MS : longest;
    const targetFraction = targetMs > 0 ? targetMs / maxOnline : 2;
    const chartWidth = width ?? 0;
    const plotWidth = Math.max(chartWidth - padding.left - padding.right, 0);
    const barWidth = Math.min(Math.max((plotWidth / daysInMonth) * 0.6, 3), 22);
    const hasTasks = hasAnyTime(logSummary);
    const tooltipFor = (d: IOnlineTime): BarTooltipContent => ({
        at: getXAxisDay(d),
        title: dayTitle(d),
        lines: [
            { text: `Online ${formatDurationCompact(d.online)}`, color: COLORS.green },
            ...(hasTasks ? [{ text: `Tasks ${formatDurationCompact(tasksFor(d))}`, color: COLORS.tasks }] : []),
            `${formatTime(d.beginDate)}–${formatTime(d.endDate)}`,
        ],
    });
    const spanReadoutFor = (d: IOnlineTime): BarTooltipContent => ({
        at: getXAxisDay(d),
        title: dayTitle(d),
        lines: [`${formatTime(d.beginDate)}–${formatTime(d.endDate)}`],
    });
    // Without tasks the online bar takes the pair's place.
    const groupBarWidth = hasTasks ? Math.max(barWidth / 2, 2) : Math.max(barWidth * 0.75, 3);
    const pointedAt = hoveredDay?.at ?? hoveredSpan?.at;
    const bandWidth = Math.max((plotWidth / daysInMonth) * 0.92, barWidth + 6);
    const tasksFor = (d: IOnlineTime) => logSummary[convertDate(d.day).toFormat(DAY_MONTH_FORMAT)] ?? 0;
    const domainPadding: DomainPaddingPropType = { y: 0, x: [barWidth, barWidth] };
    const xDomain: DomainTuple = [selectedDate.startOf('month').toJSDate(), selectedDate.endOf('month').toJSDate()];
    const weekends = weekendsOf(selectedDate);
    const weekendBands = (
        <WeekendBands
            weekends={weekends}
            dayWidth={plotWidth / daysInMonth}
            plotHeight={chartHeight - padding.top - padding.bottom}
        />
    );
    const dayAxis = (
        <VictoryAxis
            orientation="bottom"
            tickCount={chartWidth < 700 ? Math.ceil(daysInMonth / 2) : daysInMonth}
            tickFormat={(date: Date) =>
                convertDate(date).hasSame(selectedDate, 'month')
                    ? dateToDayLabel(plotWidth / daysInMonth < LONG_DAY_LABEL_WIDTH)(date)
                    : ''
            }
            style={{ grid: { strokeWidth: 0 }, ticks: { size: 0 } }}
        />
    );
    const barProps = {
        x: getXAxisDay,
        barWidth,
        cornerRadius: { top: 2, bottom: 0 },
        data: onlineTimesValues,
        dataComponent: <BarWithTooltip getTooltipLabel={tooltipFor} onHoverChange={onHoverChange} />,
    };

    const onlineDomain: ForAxes<DomainTuple> = { x: xDomain, y: [0, 1] };
    // Room either side of the earliest start and the latest end, on even hours so the labels read 08:00, 10:00.
    const earliest = Math.min(...onlineTimesValues.map((d) => d.firstHour));
    const latest = Math.max(...onlineTimesValues.map((d) => d.lastHour));
    // A workday's axis runs past midnight, up to the hour the next one starts.
    const spanStart = Math.max(Math.floor((earliest - 0.5) / 2) * 2, dayStartHour);
    const spanEnd = Math.min(Math.ceil((latest + 0.5) / 2) * 2, 24 + dayStartHour);
    const spanStep = spanEnd - spanStart > 16 ? 4 : 2;
    const spanTicks = Array.from(
        { length: Math.floor((spanEnd - spanStart) / spanStep) + 1 },
        (_, index) => spanStart + index * spanStep,
    );
    // No start and end of the workday can be set in the app, only its length, so the band is taken from the
    // month itself.
    const usual = usualHours(onlineTimesValues.map((d) => ({ first: d.firstHour, last: d.lastHour })));
    // What the band is, in words: under the heading, and in the description a screen reader has of the chart.
    const spanDescription = `Each bar runs from the first to the last time the computer was in use that day, breaks included.${
        usual ? ' The band is your usual hours: the median first and last time this month.' : ''
    }`;
    const spanChartTitle = `First and last time online per day, as bars.${
        usual
            ? ` A band behind the bars marks your usual hours, ${formatHourOfDay(usual.start)} to ${formatHourOfDay(usual.end)}.`
            : ''
    } The calendar above gives the times for each day.`;
    // Morning at the top, as a day reads in a calendar.
    const spanDomain: ForAxes<DomainTuple> = { x: xDomain, y: [spanEnd, spanStart] };

    return (
        <Box ref={ref} display="grid" gap={5} css={HOVERED_BAR}>
            <Panel
                title={hasTasks ? 'Online and task time per day' : 'Online time per day'}
                description={`${
                    hasTasks ? 'Time at the computer and time logged to tasks.' : 'Time at the computer.'
                } The dashed line is your workday length, ${workSettings.hoursToWork} hours.`}
                extra={
                    hoveredDay ? (
                        <Readout content={hoveredDay} />
                    ) : (
                        <SeriesKey hasTasks={hasTasks} hasWeekend={weekends.length > 0} />
                    )
                }
            >
                <VictoryChart
                    theme={chartTheme}
                    scale={scale}
                    domain={onlineDomain}
                    containerComponent={
                        <VictoryContainer title="Online and task time per day, as bars. The calendar above gives the figures for each day." />
                    }
                    width={chartWidth}
                    height={chartHeight}
                    padding={padding}
                    domainPadding={domainPadding}
                >
                    {weekendBands}
                    <VictoryAxis
                        orientation="left"
                        tickValues={onlineAxisTicks(maxOnline)}
                        tickFormat={formatToHours(maxOnline)}
                        dependentAxis
                    />
                    {dayAxis}
                    <DayBand
                        at={pointedAt}
                        bandWidth={bandWidth}
                        plotHeight={chartHeight - padding.top - padding.bottom}
                    />
                    {targetFraction <= 1.05 && (
                        <VictoryLine
                            data={[
                                { x: xDomain[0], y: targetFraction },
                                { x: xDomain[1], y: targetFraction },
                            ]}
                            style={{
                                data: {
                                    stroke: 'var(--chakra-colors-fg-muted)',
                                    strokeWidth: 1,
                                    strokeDasharray: '4 4',
                                },
                            }}
                        />
                    )}
                    <VictoryGroup offset={hasTasks ? groupBarWidth + 1 : 0}>
                        <VictoryBar
                            {...barProps}
                            barWidth={groupBarWidth}
                            y={(d) => d.online / maxOnline}
                            style={onlineStyle}
                        />
                        {hasTasks && (
                            <VictoryBar
                                {...barProps}
                                barWidth={groupBarWidth}
                                y={(d) => Math.min(tasksFor(d) / maxOnline, 1)}
                                style={tasksStyle}
                            />
                        )}
                    </VictoryGroup>
                </VictoryChart>
            </Panel>
            <Panel
                title="First and last online"
                description={spanDescription}
                // The line has a key at rest, like the chart above, so it never stands empty.
                extra={
                    hoveredSpan ? (
                        <Readout content={hoveredSpan} />
                    ) : (
                        <SpanKey usual={usual} hasWeekend={weekends.length > 0} />
                    )
                }
            >
                <VictoryChart
                    theme={chartTheme}
                    scale={scale}
                    domain={spanDomain}
                    containerComponent={<VictoryContainer title={spanChartTitle} />}
                    width={chartWidth}
                    height={chartHeight}
                    padding={padding}
                    domainPadding={domainPadding}
                >
                    {usual && (
                        <UsualHoursBand
                            hours={usual}
                            bandWidth={plotWidth}
                            plotHeight={chartHeight - padding.top - padding.bottom}
                        />
                    )}
                    {weekendBands}
                    <VictoryAxis
                        orientation="left"
                        tickValues={spanTicks}
                        // After midnight the hours start again: 26 is 02:00 the next morning.
                        tickFormat={(hour: number) => `${String(hour % 24).padStart(2, '0')}:00`}
                        dependentAxis
                    />
                    {dayAxis}
                    <DayBand
                        at={pointedAt}
                        bandWidth={bandWidth}
                        plotHeight={chartHeight - padding.top - padding.bottom}
                    />
                    <VictoryBar
                        {...barProps}
                        // Drawn like the online bars above: the same width and the same small rounding, at both
                        // ends here, as the bar hangs between two times.
                        barWidth={groupBarWidth}
                        dataComponent={
                            <BarWithTooltip getTooltipLabel={spanReadoutFor} onHoverChange={onSpanHoverChange} />
                        }
                        cornerRadius={{ top: 2, bottom: 2 }}
                        y0={(d) => d.firstHour}
                        y={(d) => Math.max(d.lastHour, d.firstHour + 0.15)}
                        // The same Online green as in the chart above: one colour for one thing.
                        style={onlineStyle}
                    />
                </VictoryChart>
            </Panel>
        </Box>
    );
};
