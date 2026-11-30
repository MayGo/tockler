import { Box, Text } from '@chakra-ui/react';
import { values } from 'lodash';
import { DateTime } from 'luxon';
import { ReactNode, useContext } from 'react';

import { useMeasure } from '@uidotdev/usehooks';
import {
    DomainPaddingPropType,
    DomainTuple,
    ForAxes,
    VictoryAxis,
    VictoryBar,
    VictoryChart,
    VictoryContainer,
    VictoryLine,
} from 'victory';
import { COLORS, convertDate, TIME_FORMAT_SHORT } from '../../constants';
import { useChartThemeState } from '../../routes/ChartThemeProvider';
import { CALENDAR_MODE } from '../../SummaryContext.util';
import { RootContext } from '../../RootContext';
import { SummaryContext } from '../../SummaryContext';
import { formatDurationCompact } from '../../utils';
import { BarTooltipContent, BarWithTooltip, useBarTooltip } from '../Timeline/BarWithTooltip';
import { dateToDayLabel, formatToHours, onlineAxisTicks } from './LineChart.util';

const scale: { x: 'time'; y: 'linear' } = { x: 'time', y: 'linear' };
const padding = { left: 44, top: 12, bottom: 28, right: 8 };
const CHART_HEIGHT = 190;
// A neutral bar: purple means tasks on this page and green means online time.
const SPAN_COLOR = '#8A8AA0';
// The room a label such as "24 Fri" needs.
const LONG_DAY_LABEL_WIDTH = 58;

const formatTime = (d: number) => convertDate(d).toFormat(TIME_FORMAT_SHORT);
const hourOfDay = (d: number) => {
    const m = convertDate(d);
    return m.hour + m.minute / 60;
};

const getXAxisDay = (d) => convertDate(d.beginDate).startOf('day').valueOf();

const tooltipFor = (d): BarTooltipContent => ({
    title: convertDate(d.beginDate).toFormat('cccc, d MMMM'),
    lines: [`Online ${formatDurationCompact(d.online)}`, `${formatTime(d.beginDate)} – ${formatTime(d.endDate)}`],
});

const Panel = ({ title, description, children }: { title: string; description: string; children: ReactNode }) => (
    <Box as="figure" m={0}>
        <Box as="figcaption" mb={2}>
            <Text fontWeight="medium">{title}</Text>
            <Text color="fg.muted" textStyle="xs">
                {description}
            </Text>
        </Box>
        <Box bg="bg.subtle" borderRadius="md" py={1}>
            {children}
        </Box>
    </Box>
);

const HOUR_MS = 60 * 60 * 1000;

/** Year view: online hours for each month. */
const YearChart = () => {
    const { chartTheme } = useChartThemeState();
    const [ref, { width }] = useMeasure();
    const { onlineSummary, selectedDate } = useContext(SummaryContext);

    const { onHoverChange, tooltip } = useBarTooltip();

    const months = Array.from({ length: 12 }, (_, index) => ({
        month: index + 1,
        online: onlineSummary[String(index + 1)] ?? 0,
    }));
    const maxOnline = Math.max(...months.map((m) => m.online));

    if (maxOnline <= 0) {
        return <Text color="fg.muted">No online time was recorded in {selectedDate.year}.</Text>;
    }

    const chartWidth = width ?? 0;
    const barWidth = Math.min(Math.max(((chartWidth - padding.left - padding.right) / 12) * 0.5, 6), 44);

    return (
        <Box ref={ref}>
            {tooltip}
            <Panel
                title="Online time per month"
                description={`Hours the computer was in use in each month of ${selectedDate.year}.`}
            >
                <VictoryChart
                    theme={chartTheme}
                    domain={{ x: [1, 12], y: [0, maxOnline / HOUR_MS] }}
                    width={chartWidth}
                    height={CHART_HEIGHT}
                    padding={padding}
                    domainPadding={{ x: [barWidth, barWidth], y: [0, 8] }}
                    containerComponent={<VictoryContainer title="Online hours per month, as bars" />}
                >
                    <VictoryAxis dependentAxis tickCount={4} tickFormat={(hours: number) => `${Math.round(hours)} h`} />
                    <VictoryAxis
                        tickValues={months.map((m) => m.month)}
                        tickFormat={(month: number) =>
                            DateTime.fromObject({ year: selectedDate.year, month }).toFormat('MMM')
                        }
                        style={{ grid: { strokeWidth: 0 }, ticks: { size: 0 } }}
                    />
                    <VictoryBar
                        data={months}
                        x="month"
                        y={(d) => d.online / HOUR_MS}
                        barWidth={barWidth}
                        cornerRadius={{ top: 2 }}
                        style={{ data: { fill: COLORS.green } }}
                        dataComponent={
                            <BarWithTooltip
                                onHoverChange={onHoverChange}
                                getTooltipLabel={(d) => ({
                                    title: DateTime.fromObject({ year: selectedDate.year, month: d.month }).toFormat(
                                        'MMMM yyyy',
                                    ),
                                    lines: [`Online ${formatDurationCompact(d.online)}`],
                                })}
                            />
                        }
                    />
                </VictoryChart>
            </Panel>
        </Box>
    );
};

export const LineChart = () => {
    const { chartTheme } = useChartThemeState();
    const [ref, { width }] = useMeasure();

    const { onlineTimesSummary, selectedDate, selectedMode } = useContext(SummaryContext);
    const { workSettings } = useContext(RootContext);
    const { onHoverChange, tooltip } = useBarTooltip();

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
    // The axis reaches the target so the dashed line is always in view.
    const maxOnline = Math.max(...onlineTimesValues.map((d) => d.online), targetMs || 0);
    const targetFraction = targetMs > 0 ? targetMs / maxOnline : 2;
    const chartWidth = width ?? 0;
    const plotWidth = Math.max(chartWidth - padding.left - padding.right, 0);
    const barWidth = Math.min(Math.max((plotWidth / daysInMonth) * 0.6, 3), 22);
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
    const spanDomain: ForAxes<DomainTuple> = { x: xDomain, y: [0, 24] };

    return (
        <Box ref={ref} display="grid" gap={5}>
            {tooltip}
            <Panel
                title="Online time per day"
                description={`How long the computer was in use each day. The dashed line is your workday length, ${workSettings.hoursToWork} hours.`}
            >
                <VictoryChart
                    theme={chartTheme}
                    scale={scale}
                    domain={onlineDomain}
                    containerComponent={<VictoryContainer title="Online time per day, as bars" />}
                    width={chartWidth}
                    height={CHART_HEIGHT}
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
                    <VictoryBar
                        {...barProps}
                        y={(d) => d.online / maxOnline}
                        style={{ data: { fill: COLORS.green } }}
                    />
                </VictoryChart>
            </Panel>
            <Panel
                title="First and last online"
                description="Each bar runs from the first to the last time the computer was in use that day."
            >
                <VictoryChart
                    theme={chartTheme}
                    scale={scale}
                    domain={spanDomain}
                    containerComponent={<VictoryContainer title="First and last time online per day, as bars" />}
                    width={chartWidth}
                    height={CHART_HEIGHT}
                    padding={padding}
                    domainPadding={domainPadding}
                >
                    <VictoryAxis
                        orientation="left"
                        tickValues={[0, 6, 12, 18, 24]}
                        tickFormat={(hour: number) => `${String(hour).padStart(2, '0')}:00`}
                        dependentAxis
                    />
                    {dayAxis}
                    <VictoryBar
                        {...barProps}
                        cornerRadius={2}
                        y0={(d) => hourOfDay(d.beginDate)}
                        y={(d) => Math.max(hourOfDay(d.endDate), hourOfDay(d.beginDate) + 0.15)}
                        style={{ data: { fill: SPAN_COLOR } }}
                    />
                </VictoryChart>
            </Panel>
        </Box>
    );
};
