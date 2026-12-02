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
import { formatDurationCompact } from '../../utils';
import { BarTooltipContent, BarWithTooltip, HOVERABLE_BAR_CLASS, useHoveredBar } from '../Timeline/BarWithTooltip';
import {
    dateToDayLabel,
    formatHourOfDay,
    formatToHours,
    onlineAxisTicks,
    UsualHours,
    usualHours,
} from './LineChart.util';

const scale: { x: 'time'; y: 'linear' } = { x: 'time', y: 'linear' };
const padding = { left: 44, top: 12, bottom: 28, right: 8 };
const CHART_HEIGHT = 190;
// The widest a bar from first to last time online is drawn.
const SPAN_BAR_WIDTH = 8;
// The room a label such as "24 Fri" needs.
const LONG_DAY_LABEL_WIDTH = 58;

const formatTime = (d: number) => convertDate(d).toFormat(TIME_FORMAT_SHORT);
const hourOfDay = (d: number | Date) => {
    const m = convertDate(d);
    return m.hour + m.minute / 60;
};

const getXAxisDay = (d) => convertDate(d.beginDate).startOf('day').valueOf();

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
const SpanKey = ({ usual }: { usual: UsualHours | null }) => (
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
    </Flex>
);

const SeriesKey = () => (
    <Flex as="ul" listStyleType="none" gap={4} textStyle="xs" color="fg.muted" aria-label="Key">
        <Flex as="li" alignItems="center" gap={1.5}>
            <Box w="10px" h="10px" borderRadius="2px" bg={COLORS.green} />
            Online
        </Flex>
        <Flex as="li" alignItems="center" gap={1.5}>
            <Box w="10px" h="10px" borderRadius="2px" bg={COLORS.tasks} />
            Tasks
        </Flex>
    </Flex>
);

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
    const maxOnline = Math.max(...months.map((m) => Math.max(m.online, m.tasks)));
    const monthTooltip = (d): BarTooltipContent => ({
        title: `${MONTH_NAMES[d.month - 1]} ${selectedDate.year}`,
        lines: [
            { text: `Online ${formatDurationCompact(d.online)}`, color: COLORS.green },
            { text: `Tasks ${formatDurationCompact(d.tasks)}`, color: COLORS.tasks },
        ],
    });

    if (maxOnline <= 0) {
        return <Text color="fg.muted">No online time was recorded in {selectedDate.year}.</Text>;
    }

    const chartWidth = width ?? 0;
    const barWidth = Math.min(Math.max(((chartWidth - padding.left - padding.right) / 12) * 0.5, 6), 44);

    return (
        <Box ref={ref} css={HOVERED_BAR}>
            <Panel
                title="Online and task time per month"
                description={`Hours at the computer and hours logged to tasks in each month of ${selectedDate.year}.`}
                extra={hoveredMonth ? <Readout content={hoveredMonth} /> : <SeriesKey />}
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
                    <VictoryGroup offset={barWidth / 2 + 1}>
                        <VictoryBar
                            data={months}
                            x="month"
                            y={(d) => d.online / HOUR_MS}
                            barWidth={barWidth / 2}
                            cornerRadius={{ top: 2 }}
                            style={onlineStyle}
                            dataComponent={
                                <BarWithTooltip onHoverChange={onHoverChange} getTooltipLabel={monthTooltip} />
                            }
                        />
                        <VictoryBar
                            data={months}
                            x="month"
                            y={(d) => d.tasks / HOUR_MS}
                            barWidth={barWidth / 2}
                            cornerRadius={{ top: 2 }}
                            style={tasksStyle}
                            dataComponent={
                                <BarWithTooltip onHoverChange={onHoverChange} getTooltipLabel={monthTooltip} />
                            }
                        />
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

    const { onlineTimesSummary, logSummary, selectedDate, selectedMode } = useContext(SummaryContext);
    const { workSettings } = useContext(RootContext);
    const { onHoverChange, content: hoveredDay } = useHoveredBar();
    const { onHoverChange: onSpanHoverChange, content: hoveredSpan } = useHoveredBar();

    if (selectedMode !== CALENDAR_MODE.MONTH) {
        return <YearChart />;
    }

    const onlineTimesValues = values(onlineTimesSummary).filter((d) =>
        convertDate(d.beginDate).hasSame(selectedDate, 'month'),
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
    const tooltipFor = (d): BarTooltipContent => ({
        at: getXAxisDay(d),
        title: convertDate(d.beginDate).toFormat('cccc, d MMMM'),
        lines: [
            { text: `Online ${formatDurationCompact(d.online)}`, color: COLORS.green },
            { text: `Tasks ${formatDurationCompact(tasksFor(d))}`, color: COLORS.tasks },
            `${formatTime(d.beginDate)}–${formatTime(d.endDate)}`,
        ],
    });
    const spanReadoutFor = (d): BarTooltipContent => ({
        at: getXAxisDay(d),
        title: convertDate(d.beginDate).toFormat('cccc, d MMMM'),
        lines: [`${formatTime(d.beginDate)}–${formatTime(d.endDate)}`],
    });
    const groupBarWidth = Math.max(barWidth / 2, 2);
    const pointedAt = hoveredDay?.at ?? hoveredSpan?.at;
    const bandWidth = Math.max((plotWidth / daysInMonth) * 0.92, barWidth + 6);
    const tasksFor = (d) => logSummary[convertDate(d.beginDate).toFormat(DAY_MONTH_FORMAT)] ?? 0;
    const domainPadding: DomainPaddingPropType = { y: 0, x: [barWidth, barWidth] };
    const xDomain: DomainTuple = [selectedDate.startOf('month').toJSDate(), selectedDate.endOf('month').toJSDate()];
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
    const earliest = Math.min(...onlineTimesValues.map((d) => hourOfDay(d.beginDate)));
    const latest = Math.max(...onlineTimesValues.map((d) => hourOfDay(d.endDate)));
    const spanStart = Math.max(Math.floor((earliest - 0.5) / 2) * 2, 0);
    const spanEnd = Math.min(Math.ceil((latest + 0.5) / 2) * 2, 24);
    const spanStep = spanEnd - spanStart > 16 ? 4 : 2;
    const spanTicks = Array.from(
        { length: Math.floor((spanEnd - spanStart) / spanStep) + 1 },
        (_, index) => spanStart + index * spanStep,
    );
    // No start and end of the workday can be set in the app, only its length, so the band is taken from the
    // month itself.
    const usual = usualHours(
        onlineTimesValues.map((d) => {
            const first = hourOfDay(d.beginDate);
            const last = hourOfDay(d.endDate);
            // A day that ran past midnight ends at the foot of the chart.
            return { first, last: last < first ? 24 : last };
        }),
    );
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
                title="Online and task time per day"
                description={`Time at the computer and time logged to tasks. The dashed line is your workday length, ${workSettings.hoursToWork} hours.`}
                extra={hoveredDay ? <Readout content={hoveredDay} /> : <SeriesKey />}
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
                    <VictoryGroup offset={groupBarWidth + 1}>
                        <VictoryBar
                            {...barProps}
                            barWidth={groupBarWidth}
                            y={(d) => d.online / maxOnline}
                            style={onlineStyle}
                        />
                        <VictoryBar
                            {...barProps}
                            barWidth={groupBarWidth}
                            y={(d) => Math.min(tasksFor(d) / maxOnline, 1)}
                            style={tasksStyle}
                        />
                    </VictoryGroup>
                </VictoryChart>
            </Panel>
            <Panel
                title="First and last online"
                description={spanDescription}
                // The line has a key at rest, like the chart above, so it never stands empty.
                extra={hoveredSpan ? <Readout content={hoveredSpan} /> : <SpanKey usual={usual} />}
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
                    <VictoryAxis
                        orientation="left"
                        tickValues={spanTicks}
                        tickFormat={(hour: number) => `${String(hour).padStart(2, '0')}:00`}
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
                        // A span is a line from first to last, not an amount: thin, so the band of usual hours
                        // shows behind it and the page's weight stays with the chart of hours above.
                        barWidth={Math.min(barWidth, SPAN_BAR_WIDTH)}
                        dataComponent={
                            <BarWithTooltip getTooltipLabel={spanReadoutFor} onHoverChange={onSpanHoverChange} />
                        }
                        cornerRadius={Math.min(barWidth, SPAN_BAR_WIDTH) / 2}
                        y0={(d) => hourOfDay(d.beginDate)}
                        y={(d) => Math.max(hourOfDay(d.endDate), hourOfDay(d.beginDate) + 0.15)}
                        // The same Online green as in the chart above: one colour for one thing.
                        style={onlineStyle}
                    />
                </VictoryChart>
            </Panel>
        </Box>
    );
};
