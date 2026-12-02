import { Box, chakra } from '@chakra-ui/react';
import { DateTime } from 'luxon';
import { memo, useEffect, useRef, useState } from 'react';
import {
    DomainPaddingPropType,
    DomainTuple,
    ForAxes,
    VictoryAxis,
    VictoryBar,
    VictoryBrushContainer,
    VictoryChart,
    VictoryStyleInterface,
} from 'victory';

import { Logger } from '../../logger';

import { useChartThemeState } from '../../routes/ChartThemeProvider';
import { useStoreActions, useStoreState } from '../../store/easyPeasy';
import { TIMERANGE_MODE_TODAY } from '../../store/mainStore';
import { rangeToDate, rangeToDomain } from '../../timeline.util';

import { useMeasure } from '@uidotdev/usehooks';
import { ITrackItem } from '../../@types/ITrackItem';
import { TIME_FORMAT_SHORT } from '../../constants';
import { TrackItemType } from '../../enum/TrackItemType';
import { BrushHandle } from './BrushHandle';
import { axisTickCount, CHART_PADDING, CHART_SCALE } from './timeline.constants';
import { axisLabelWidth, getDynamicTimeFormat } from './timeline.format.utils';
import { getTrackItemOrderFn } from './timeline.utils';
import { matchesLast, titleHighlightBarStyle } from './titleSearch.utils';
import { useSetVisibleRange } from './useSetVisibleRange';
import { useTitleSearchMatches } from './useTitleSearchMatches';

// None: the overview's plot starts and ends where the chart above it does.
const BRUSH_DOMAIN_PADDING = 0;
const domainPaddingBrush: DomainPaddingPropType = { y: BRUSH_DOMAIN_PADDING, x: 5 };
const SLIM_DOMAIN_PADDING: DomainPaddingPropType = { y: BRUSH_DOMAIN_PADDING, x: [4, 3] };

// Invisible until focused: the pointer keeps using the brush underneath.
const RangeHandle = chakra('div', {
    base: {
        position: 'absolute',
        top: '0',
        width: '24px',
        height: '26px',
        borderRadius: 'sm',
        pointerEvents: 'none',
        outline: '0',
        zIndex: 1,
        _focusVisible: { outline: '2px solid', outlineColor: 'brand.focusRing', outlineOffset: '1px' },
    },
});

const brushChartBarStyle = (isDark: boolean, keyword: string): VictoryStyleInterface => ({
    data: {
        ...titleHighlightBarStyle(keyword, { isDark, stroke: isDark ? 'black' : 'white', strokeWidth: 0.5 }),
    },
});

const xDomain: DomainTuple = [1, 3];
// The track has two lanes, status and the tasks above it.
const SLIM_X_DOMAIN: DomainTuple = [2, 3];
const FULL_BAR_WIDTH = 8;
// In the track the tasks are a thin line over the status lane: where they were logged, not what they were.
const slimBarWidth = ({ datum }: { datum?: Pick<ITrackItem, 'taskName'> }) =>
    datum?.taskName === TrackItemType.LogTrackItem ? 3 : 8;

/**
 * Width Victory treats as a handle when deciding between resize, move and a new selection. Three times what is
 * drawn: an 8px pill is easy to see and hard to hit.
 */
const BRUSH_HANDLE_HIT_WIDTH = 24;

/** A status mark narrower than this on screen is a speck nobody can tell from its neighbour. */
const MIN_IDLE_MARK_PX = 2;

const EMPTY_ARRAY: ITrackItem[] = [];

/** Selections shorter than this are slips of the pointer, not a range someone meant to pick. */
const MIN_SELECTION_MS = 60 * 1000;

// The track a window of the smallest height gets in place of the full strip.
const SLIM_HEIGHT = 18;
const FULL_HEIGHT = 50;

interface SmallTimelineChartProps {
    /** The track form: the status lane with a thin line of tasks over it, and the brush over the hour labels. */
    slim?: boolean;
}

export const SmallTimelineChart = memo(({ slim = false }: SmallTimelineChartProps) => {
    const trackHeight = SLIM_HEIGHT + Number(CHART_PADDING.bottom ?? 0);
    const { chartTheme } = useChartThemeState();

    const [ref, { width }] = useMeasure();

    const timerange = useStoreState((state) => state.timerange);
    const visibleTimerange = useStoreState((state) => state.visibleTimerange);
    const timeItems = useStoreState((state) => state.timeItems);
    const { keyword, matchedItems } = useTitleSearchMatches();
    const setVisibleRange = useSetVisibleRange();
    const timerangeMode = useStoreState((state) => state.timerangeMode);
    const setLiveView = useStoreActions((actions) => actions.setLiveView);

    // Victory's brush keeps its own copy of the selected range and, when the brushDomain prop goes back to a value it
    // has cached, hit-tests the handles against that stale copy, so pressing a handle starts a new selection.
    // Remount the brush whenever the range changes from anywhere but the brush itself (presets, zoom, live view).
    const rangeKey = `${visibleTimerange[0].toMillis()}-${visibleTimerange[1].toMillis()}`;
    const ownRangeKeyRef = useRef(rangeKey);
    const [brushVersion, setBrushVersion] = useState(0);
    useEffect(() => {
        if (rangeKey !== ownRangeKeyRef.current) {
            ownRangeKeyRef.current = rangeKey;
            setBrushVersion((version) => version + 1);
        }
    }, [rangeKey]);

    // Live view would move the range under the pointer; stop it as soon as a drag starts.
    const isDraggingRef = useRef(false);
    const handleBrushMove = () => {
        if (!isDraggingRef.current) {
            isDraggingRef.current = true;
            if (timerangeMode === TIMERANGE_MODE_TODAY) {
                setLiveView(false);
            }
        }
    };

    // Apply the range once, when the drag ends, rather than while the handle is still moving.
    const handleBrushEnd = (brushDomain: { y?: DomainTuple }) => {
        isDraggingRef.current = false;
        if (!brushDomain.y) {
            return;
        }
        const [begin, end] = brushDomain.y.map((value) => DateTime.fromMillis(new Date(value).getTime()));
        // A click without a drag gives an empty selection. Keep the range as it was and redraw the brush.
        if (!begin.isValid || !end.isValid || end.diff(begin).milliseconds < MIN_SELECTION_MS) {
            setBrushVersion((version) => version + 1);
            return;
        }
        Logger.debug('Selected with brush:', begin.toISO(), end.toISO());
        const applied = setVisibleRange([begin, end], { pinsPosition: true });
        ownRangeKeyRef.current = `${applied[0].toMillis()}-${applied[1].toMillis()}`;
    };

    const appTrackItems = timeItems[TrackItemType.AppTrackItem] || EMPTY_ARRAY;
    const logTrackItems = timeItems[TrackItemType.LogTrackItem] || EMPTY_ARRAY;
    const statusTrackItems = timeItems[TrackItemType.StatusTrackItem] || EMPTY_ARRAY;

    if (!timerange && appTrackItems.length === 0) {
        return <div>No data</div>;
    }

    // App items are normally left out of the overview; while searching, the matching ones are added
    // so the whole day shows where they occurred.
    const matchedAppItems = matchedItems.filter((item) => item.taskName === TrackItemType.AppTrackItem);
    // At a day to the strip, time away from the computer is the gap between the online bars: an outline a few
    // pixels wide for each offline period, or a stripe one pixel wide for a short idle one, is a speck.
    const msPerPixel = (timerange[1].toMillis() - timerange[0].toMillis()) / Math.max((width ?? 0) - 40, 1);
    const overviewStatusItems = statusTrackItems.filter(
        (item) =>
            item.app === 'ONLINE' ||
            (item.app === 'IDLE' && item.endDate - item.beginDate >= MIN_IDLE_MARK_PX * msPerPixel),
    );
    // The track keeps status and tasks: enough to see where the day's records and the logged work are.
    const brushData = slim
        ? [...overviewStatusItems, ...logTrackItems]
        : matchesLast([...overviewStatusItems, ...logTrackItems, ...matchedAppItems], keyword);

    const isSingleDay = timerange[1].diff(timerange[0]).as('hours') <= 24;

    const domain: ForAxes<DomainTuple> = {
        y: rangeToDomain(timerange),
        x: slim ? SLIM_X_DOMAIN : xDomain,
    };

    // Keyboard handles for the two ends of the visible range, laid over the brush's own handles (which only the
    // pointer can drag). Time runs along the chart between its side padding and domain padding.
    const dayStart = timerange[0].toMillis();
    const dayLength = timerange[1].toMillis() - dayStart;
    const plotLeft = (CHART_PADDING.left as number) + BRUSH_DOMAIN_PADDING;
    const plotWidth = Math.max((width ?? 0) - plotLeft - (CHART_PADDING.right as number) - BRUSH_DOMAIN_PADDING, 0);
    const positionOf = (time: DateTime) => plotLeft + ((time.toMillis() - dayStart) / dayLength) * plotWidth;

    const moveRange = (deltaStartMinutes: number, deltaEndMinutes: number) => {
        const start = visibleTimerange[0].plus({ minutes: deltaStartMinutes });
        const end = visibleTimerange[1].plus({ minutes: deltaEndMinutes });
        if (end.diff(start).as('minutes') < 5 || start < timerange[0] || end > timerange[1]) {
            return;
        }
        const applied = setVisibleRange([start, end], { pinsPosition: true });
        ownRangeKeyRef.current = `${applied[0].toMillis()}-${applied[1].toMillis()}`;
        setBrushVersion((version) => version + 1);
    };

    const handleKeys = (edge: 'start' | 'end') => (event: React.KeyboardEvent) => {
        const step = event.key === 'PageUp' || event.key === 'PageDown' ? 60 : 5;
        const direction =
            event.key === 'ArrowRight' || event.key === 'ArrowUp' || event.key === 'PageUp'
                ? 1
                : event.key === 'ArrowLeft' || event.key === 'ArrowDown' || event.key === 'PageDown'
                  ? -1
                  : 0;
        if (direction === 0) {
            return;
        }
        event.preventDefault();
        const delta = direction * step;
        // With Shift the whole range moves; otherwise only this end does.
        if (event.shiftKey) {
            moveRange(delta, delta);
        } else if (edge === 'start') {
            moveRange(delta, 0);
        } else {
            moveRange(0, delta);
        }
    };

    const minutesOfDay = (time: DateTime) => Math.round((time.toMillis() - dayStart) / 60_000);

    return (
        <Box ref={ref} position="relative">
            {(['start', 'end'] as const).map((edge) => {
                const time = visibleTimerange[edge === 'start' ? 0 : 1];
                return (
                    <RangeHandle
                        key={edge}
                        role="slider"
                        tabIndex={0}
                        aria-label={`Visible range ${edge}`}
                        aria-valuemin={0}
                        aria-valuemax={Math.round(dayLength / 60_000)}
                        aria-valuenow={minutesOfDay(time)}
                        aria-valuetext={time.toFormat(TIME_FORMAT_SHORT)}
                        title="Arrow keys move this end by 5 minutes, Page Up and Page Down by an hour. Hold Shift to move the whole range."
                        style={{ left: `${positionOf(time) - 12}px`, height: slim ? `${SLIM_HEIGHT}px` : undefined }}
                        onKeyDown={handleKeys(edge)}
                    />
                );
            })}
            <VictoryChart
                key={brushVersion}
                theme={chartTheme}
                height={slim ? trackHeight : FULL_HEIGHT}
                width={width ?? 0}
                domainPadding={slim ? SLIM_DOMAIN_PADDING : domainPaddingBrush}
                padding={CHART_PADDING}
                horizontal
                scale={CHART_SCALE}
                domain={domain}
                containerComponent={
                    <VictoryBrushContainer
                        responsive={false}
                        title="Overview of the whole day"
                        desc="Online and idle time and tasks across the day; gaps are time away. The highlighted band is the visible range; drag it or its edges to change the range."
                        brushDimension="y"
                        brushDomain={{ y: rangeToDate(visibleTimerange) }}
                        brushStyle={{
                            stroke: chartTheme.isDark ? '#B6A4FF' : '#5536C0',
                            strokeWidth: 1.5,
                            fill: chartTheme.isDark ? '#B6A4FF' : '#6A47E6',
                            // Folded to a track, the brush covers everything: a faint wash, not a second colour.
                            fillOpacity: slim ? 0.05 : 0.14,
                        }}
                        handleComponent={<BrushHandle />}
                        handleWidth={BRUSH_HANDLE_HIT_WIDTH}
                        defaultBrushArea="none"
                        onBrushDomainChange={handleBrushMove}
                        onBrushDomainChangeEnd={handleBrushEnd}
                    />
                }
            >
                <VictoryAxis
                    dependentAxis
                    // A label every three hours for one day, at any width: this strip is the overview, and the
                    // chart under it has the axis to read times from.
                    tickCount={Math.min(axisTickCount(width, axisLabelWidth(timerange)), isSingleDay ? 8 : 24)}
                    // The overview always covers the loaded days, whatever the zoom of the chart above.
                    tickFormat={(timestamp: number) =>
                        // Midnight at the end of a single day is that day's 24:00, not the next day's 00:00.
                        isSingleDay && timestamp >= timerange[1].toMillis() - 60_000
                            ? '24:00'
                            : getDynamicTimeFormat(timestamp, timerange)
                    }
                />

                <VictoryBar
                    animate={false}
                    style={brushChartBarStyle(chartTheme.isDark, keyword)}
                    barWidth={slim ? slimBarWidth : FULL_BAR_WIDTH}
                    x={getTrackItemOrderFn}
                    y={(d) => d.beginDate}
                    y0={(d) => d.endDate}
                    data={brushData}
                />
            </VictoryChart>
        </Box>
    );
});
