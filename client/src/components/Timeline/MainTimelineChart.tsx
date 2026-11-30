import { memo, useRef } from 'react';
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
import { BarTooltipContent, BarWithTooltip } from './BarWithTooltip';

import { useDebouncedCallback } from 'use-debounce';
import { ITrackItem } from '../../@types/ITrackItem';
import { useChartThemeState } from '../../routes/ChartThemeProvider';
import { useStoreActions, useStoreState } from '../../store/easyPeasy';
import { rangeToDate } from '../../timeline.util';
import { formatDurationInternal } from '../../utils';
import { BrushHandle } from './BrushHandle';
import { axisTickCount, BAR_WIDTH, CHART_PADDING, CHART_SCALE } from './timeline.constants';
import { getDynamicTimeFormat } from './timeline.format.utils';
import { getTrackItemOrderFn } from './timeline.utils';
import { matchesLast, titleHighlightBarStyle } from './titleSearch.utils';
import { useTitleSearchMatches } from './useTitleSearchMatches';

import { useMeasure } from '@uidotdev/usehooks';
import { BRAND_COLOR, MAIN_THEME_COLOR } from '../../theme/theme.utils';
import { shortTime } from '../../time.util';

const domainPadding: DomainPaddingPropType = { y: 35, x: 10 };

export const barStyle = (isDark: boolean, keyword: string): VictoryStyleInterface => ({
    data: {
        width: BAR_WIDTH,
        ...titleHighlightBarStyle(keyword, { isDark, stroke: isDark ? 'black' : 'white', strokeWidth: 0.5 }),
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
    const popoverTriggerRef = useRef(null);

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

    const appItems = timeItems[TrackItemType.AppTrackItem] || EMPTY_ARRAY;
    const logItems = timeItems[TrackItemType.LogTrackItem] || EMPTY_ARRAY;
    const statusItems = timeItems[TrackItemType.StatusTrackItem] || EMPTY_ARRAY;

    if (!timerange && appItems.length === 0) {
        return <div>No data</div>;
    }

    const timelineData = matchesLast([...statusItems, ...logItems, ...appItems], keyword);

    Logger.debug(`Rendering ${timelineData.length} items`);

    const axisStyle = {
        grid: { strokeWidth: 0 },
        ticks: { strokeWidth: 0, size: 0 },
    };

    return (
        <div ref={ref}>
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
                        title="Timeline of the visible range"
                        desc="Three rows of bars: logged tasks, online status, and the app in use. The table below lists the same items."
                    />
                }
                domain={{
                    y: rangeToDate(visibleTimerange || timerange),
                    x: [1, 3],
                }}
            >
                <VictoryAxis
                    dependentAxis
                    tickCount={axisTickCount(width)}
                    tickFormat={(timestamp: number) => getDynamicTimeFormat(timestamp, visibleTimerange)}
                />

                <VictoryBar
                    style={barStyle(chartTheme.isDark, keyword)}
                    x={getTrackItemOrderFn}
                    y={(d) => d.beginDate}
                    y0={(d) => d.endDate}
                    data={timelineData}
                    barWidth={BAR_WIDTH}
                    horizontal={true}
                    dataComponent={
                        <BarWithTooltip
                            popoverTriggerRef={popoverTriggerRef}
                            theme={chartTheme}
                            getTooltipLabel={getTooltipLabel}
                            onClickBarItem={handleSelectionChanged}
                            centerTime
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
                                fill: chartTheme.isDark ? BRAND_COLOR : MAIN_THEME_COLOR,
                                opacity: ({ active }) => (active ? 0.7 : 0.5),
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
