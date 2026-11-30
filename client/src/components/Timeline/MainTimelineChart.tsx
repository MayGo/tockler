import { memo } from 'react';
import {
    DomainPaddingPropType,
    VictoryAxis,
    VictoryBar,
    VictoryBrushLine,
    VictoryChart,
    VictoryContainer,
    VictoryStyleInterface,
} from 'victory';
import { convertDate, TIME_FORMAT } from '../../constants';
import { TrackItemType } from '../../enum/TrackItemType';
import { Logger } from '../../logger';
import { BarTooltipContent, BarWithTooltip, useBarTooltip } from './BarWithTooltip';

import { useDebouncedCallback } from 'use-debounce';
import { ITrackItem } from '../../@types/ITrackItem';
import { useChartThemeState } from '../../routes/ChartThemeProvider';
import { useStoreActions, useStoreState } from '../../store/easyPeasy';
import { rangeToDate } from '../../timeline.util';
import { formatDurationInternal, ITEM_TYPES } from '../../utils';
import { BrushHandle } from './BrushHandle';
import { axisTickCount, BAR_WIDTH, CHART_PADDING, CHART_SCALE } from './timeline.constants';
import { getDynamicTimeFormat, SECONDS_BELOW_MS } from './timeline.format.utils';
import { getTrackItemOrderFn } from './timeline.utils';
import { matchesLast, titleHighlightBarStyle } from './titleSearch.utils';
import { useTitleSearchMatches } from './useTitleSearchMatches';

import { useMeasure } from '@uidotdev/usehooks';
import { BRAND_COLOR, MAIN_THEME_COLOR } from '../../theme/theme.utils';
import { shortTime } from '../../time.util';

const domainPadding: DomainPaddingPropType = { y: 35, x: 10 };

const STATUS_BAR_WIDTH = 12;

const laneWidth = ({ datum }: { datum?: { taskName?: string } }) =>
    datum?.taskName === TrackItemType.StatusTrackItem ? STATUS_BAR_WIDTH : BAR_WIDTH;

export const barStyle = (isDark: boolean, keyword: string): VictoryStyleInterface => ({
    data: {
        width: laneWidth,
        ...titleHighlightBarStyle(keyword, { isDark, stroke: isDark ? '#1B1B24' : 'white', strokeWidth: 0.5 }),
        clipPath: 'none',
    },
});

const EMPTY_ARRAY: ITrackItem[] = [];

interface MainTimelineChartProps {
    /** Called with the click's viewport x so the edit popover can open next to the clicked bar. */
    onBarClick?: (clientX: number) => void;
}

export const MainTimelineChart = memo(({ onBarClick }: MainTimelineChartProps) => {
    const [ref, { width }] = useMeasure();

    const { chartTheme } = useChartThemeState();
    const { onHoverChange, tooltip } = useBarTooltip();

    const timerange = useStoreState((state) => state.timerange);
    const visibleTimerange = useStoreState((state) => state.visibleTimerange);
    const timeItems = useStoreState((state) => state.timeItems);
    const { keyword } = useTitleSearchMatches();

    const selectedTimelineItem = useStoreState((state) => state.selectedTimelineItem);
    const setSelectedTimelineItem = useStoreActions((actions) => actions.setSelectedTimelineItem);

    const handleSelectionChanged = (item, clientX?: number) => {
        if (item) {
            Logger.debug('Selected item:', item);
            if (clientX !== undefined) {
                onBarClick?.(clientX);
            }
            setSelectedTimelineItem(item);
        } else {
            Logger.error('No item selected');
        }
    };

    const handleEditBrush = useDebouncedCallback((domain, brushProps) => {
        if (domain) {
            console.info('EditBrush event received:', domain, brushProps);

            const beginDate = convertDate(domain[0]).valueOf();
            const endDate = convertDate(domain[1]).valueOf();

            Logger.debug('EditBrush changed:', beginDate, endDate);

            if (selectedTimelineItem) {
                setSelectedTimelineItem({ ...selectedTimelineItem, beginDate, endDate });
            } else {
                Logger.error('No item selected');
            }
        }
    }, 200);

    const getTooltipLabel = (d): BarTooltipContent => {
        const diff = convertDate(d.endDate).diff(convertDate(d.beginDate));
        const ago = convertDate(new Date()).diff(convertDate(d.endDate));
        const isStatus = d.taskName === TrackItemType.StatusTrackItem;
        const beginTime = convertDate(d.beginDate).toFormat(TIME_FORMAT);
        const endTime = convertDate(d.endDate).toFormat(TIME_FORMAT);

        return {
            color: d.color,
            title: isStatus ? `Status: ${String(d.app).toLowerCase()}` : d.app,
            subtitle: isStatus ? undefined : d.title,
            lines: [
                ...(d.url ? [d.url] : []),
                `${beginTime} – ${endTime} · ${formatDurationInternal(diff.milliseconds)}`,
                ...(ago.milliseconds > 0 ? [`Ended ${shortTime(ago.milliseconds, { largest: 2 })} ago`] : []),
            ],
        };
    };

    // Status bars are too thin to carry text; their colours are explained under the chart.
    const getBarLabel = (d) => (d.taskName === TrackItemType.StatusTrackItem ? undefined : d.app);

    const getAriaLabel = (d) => {
        const lane = ITEM_TYPES[d.taskName] ?? 'Item';
        const name = d.taskName === TrackItemType.StatusTrackItem ? String(d.app).toLowerCase() : d.app;
        const beginTime = convertDate(d.beginDate).toFormat(TIME_FORMAT);
        const endTime = convertDate(d.endDate).toFormat(TIME_FORMAT);
        const duration = formatDurationInternal(d.endDate - d.beginDate);
        const title = d.taskName !== TrackItemType.StatusTrackItem && d.title && d.title !== d.app ? `, ${d.title}` : '';
        return `${lane}: ${name}${title}, ${beginTime} to ${endTime}, ${duration}`;
    };

    const appItems = timeItems[TrackItemType.AppTrackItem] || EMPTY_ARRAY;
    const logItems = timeItems[TrackItemType.LogTrackItem] || EMPTY_ARRAY;
    const statusItems = timeItems[TrackItemType.StatusTrackItem] || EMPTY_ARRAY;

    if (!timerange && appItems.length === 0) {
        return <div>No data</div>;
    }

    const timelineData = matchesLast([...statusItems, ...logItems, ...appItems], keyword);

    Logger.debug(`Rendering ${timelineData.length} items`);

    const [rangeStart, rangeEnd] = visibleTimerange || timerange;
    const showsSeconds = rangeEnd.diff(rangeStart).milliseconds <= SECONDS_BELOW_MS;

    // Tab enters the chart at the first bar in view: a task if there is one, then status, then apps.
    const inView = (item: ITrackItem) => item.endDate > rangeStart.toMillis() && item.beginDate < rangeEnd.toMillis();
    const tabStop = [logItems, statusItems, appItems]
        .map((items) => items.filter(inView).sort((a, b) => a.beginDate - b.beginDate)[0])
        .find(Boolean);

    const axisStyle = {
        grid: { strokeWidth: 0 },
        ticks: { strokeWidth: 0, size: 0 },
    };

    return (
        <div ref={ref}>
            {tooltip}
            <VictoryChart
                theme={chartTheme}
                height={100}
                width={width ?? 0}
                domainPadding={domainPadding}
                padding={CHART_PADDING}
                scale={CHART_SCALE}
                horizontal
                containerComponent={
                    <VictoryContainer
                        role="group"
                        title="Timeline of the visible range"
                        desc="Three rows of bars: logged tasks, online status, and the app in use. Tab to the first bar, move between bars with the arrow keys, and press Enter to open one."
                    />
                }
                domain={{
                    y: rangeToDate(visibleTimerange || timerange),
                    x: [1, 3],
                }}
            >
                <VictoryAxis
                    dependentAxis
                    tickCount={axisTickCount(width, showsSeconds ? 64 : 48)}
                    tickFormat={(timestamp: number) => getDynamicTimeFormat(timestamp, visibleTimerange)}
                />

                <VictoryBar
                    style={barStyle(chartTheme.isDark, keyword)}
                    x={getTrackItemOrderFn}
                    y={(d) => d.beginDate}
                    y0={(d) => d.endDate}
                    data={timelineData}
                    barWidth={laneWidth}
                    horizontal={true}
                    dataComponent={
                        <BarWithTooltip
                            getTooltipLabel={getTooltipLabel}
                            getBarLabel={getBarLabel}
                            getAriaLabel={getAriaLabel}
                            // Victory hands the bars copies of the items, so compare by identity fields.
                            isTabStop={(d) => d.id === tabStop?.id && d.taskName === tabStop?.taskName}
                            onHoverChange={onHoverChange}
                            onClickBarItem={handleSelectionChanged}
                        />
                    }
                />
                <VictoryAxis
                    tickValues={[3]}
                    tickFormat={['']}
                    style={axisStyle}
                    name={`brush-${selectedTimelineItem ? selectedTimelineItem.id : 'no-item'}`}
                    gridComponent={
                        <VictoryBrushLine
                            disable={
                                !selectedTimelineItem || selectedTimelineItem.taskName !== TrackItemType.LogTrackItem
                            }
                            width={BAR_WIDTH}
                            brushWidth={BAR_WIDTH}
                            dimension="y"
                            brushDomain={[
                                selectedTimelineItem ? selectedTimelineItem.beginDate : 0,
                                selectedTimelineItem ? selectedTimelineItem.endDate : 0,
                            ]}
                            onBrushDomainChange={handleEditBrush}
                            brushStyle={{
                                // The draft takes the item's own colour, so the bar previews what will be saved.
                                fill: selectedTimelineItem?.color || (chartTheme.isDark ? BRAND_COLOR : MAIN_THEME_COLOR),
                                stroke: chartTheme.isDark ? '#FFFFFF' : '#1B1B24',
                                opacity: ({ active }) => (active ? 0.9 : 0.75),
                                cursor: 'move',
                                strokeWidth: 1.5,
                            }}
                            handleComponent={<BrushHandle smaller={true} />}
                            handleWidth={10}
                            brushAreaWidth={BAR_WIDTH * 2}
                            brushAreaStyle={{
                                stroke: 'none',
                                fill: 'transparent',
                                opacity: 0.4,
                                cursor: 'move',
                                pointerEvents: 'all',
                            }}
                            allowDrag={true}
                            allowResize={true}
                            allowDraw={true}
                        />
                    }
                />
            </VictoryChart>
        </div>
    );
});
