import { Box, VisuallyHidden } from '@chakra-ui/react';
import { memo, useEffect, useId } from 'react';
import {
    DomainPaddingPropType,
    VictoryAxis,
    VictoryBar,
    VictoryBrushLine,
    VictoryChart,
    VictoryContainer,
    VictoryStyleInterface,
} from 'victory';
import type { CallbackArgs } from 'victory';
import { convertDate, TIME_FORMAT, TIME_FORMAT_SHORT } from '../../constants';
import { TrackItemType } from '../../enum/TrackItemType';
import { Logger } from '../../logger';
import { BarTooltipContent, BarWithTooltip, PointerAlong, useBarTooltip } from './BarWithTooltip';

import { useDebouncedCallback } from 'use-debounce';
import { ITrackItem } from '../../@types/ITrackItem';
import { useChartThemeState } from '../../routes/ChartThemeProvider';
import { useStoreActions, useStoreState } from '../../store/easyPeasy';
import { rangeToDomain } from '../../timeline.util';
import { clockDuration, formatDurationCompact, formatDurationInternal, ITEM_TYPES } from '../../utils';
import { BrushHandle } from './BrushHandle';
import { CLIPPED_MARK_ROOM, clippedEndNotes } from './clippedEnds';
import { setHasMixedBlocks } from './groupedKey';
import { DraftBrush, LaneMark } from './SelectionMark';
import { BAR_WIDTH, CHART_PADDING, CHART_SCALE } from './timeline.constants';
import { getDynamicTimeFormat, timeAxisTicks } from './timeline.format.utils';
import {
    getAppBlocks,
    getBarCluster,
    getBlockLayers,
    getTrackItemOrderFn,
    blockItemAt,
    isAppBlock,
    isMixedBlock,
} from './timeline.utils';
import { matchesLast, matchesTitleKeyword, titleHighlightBarStyle } from './titleSearch.utils';
import { useTitleSearchMatches } from './useTitleSearchMatches';

import { useMeasure } from '@uidotdev/usehooks';
import { BRAND_COLOR, MAIN_THEME_COLOR } from '../../theme/theme.utils';
import { shortTime } from '../../time.util';

// No padding along the time axis: the plot shows exactly the visible range, like the table and the totals.
const domainPadding: DomainPaddingPropType = { y: 0, x: 10 };

// Victory pins a brush edge that lies outside the view this close to the chart's side.
const EDGE_HANDLE_MARGIN = CHART_PADDING.left + 12;

const TASK_CORNER = 4;

// A short task bar gets corners no larger than a quarter of its length, so it stays a bar and never a lozenge.
const taskCorner = ({ datum, scale }: CallbackArgs) => {
    if (datum?.taskName !== TrackItemType.LogTrackItem) {
        return 0;
    }
    const toPixels = typeof scale === 'object' && 'y' in scale ? scale.y : undefined;
    if (typeof toPixels !== 'function' || datum._y === undefined || datum._y0 === undefined) {
        return TASK_CORNER;
    }
    const length = Math.abs(Number(toPixels(datum._y)) - Number(toPixels(datum._y0)));
    return Number.isFinite(length) ? Math.min(TASK_CORNER, length / 4) : TASK_CORNER;
};

// Bars of one app this close together read as one stretch of work.
const RUN_GAP_MS = 2000;
// Entries of one task closer than this on screen share a label.
const TASK_RUN_GAP_PX = 6;
// The room a label needs, as the bars measure it.
const LABEL_CHARACTER_WIDTH = 6.9;
const LABEL_SIDE_PADDING = 6;
const MINUTE_MS = 60 * 1000;
// A stretch without status shorter than this on screen is not marked.
const UNRECORDED_MIN_PX = 8;
const UNRECORDED_LABEL = 'Not recorded';
const UNRECORDED_LABEL_WIDTH = 82;
const STATUS_LANE_CENTRE = 40;

const hourMinute = (ms: number) => convertDate(ms).toFormat(TIME_FORMAT_SHORT);

/** A dashed line where nothing was recorded, named on the line when it is long enough to carry the words. */
const Unrecorded = ({ scale, spans }: { scale?: any; spans: [number, number][] }) => {
    if (typeof scale?.y !== 'function') {
        return null;
    }
    const clock = (ms: number) => convertDate(ms).toFormat(TIME_FORMAT_SHORT);
    return (
        <g aria-hidden>
            {spans.map(([from, to]) => {
                const left = Number(scale.y(from));
                const right = Number(scale.y(to));
                const width = right - left;
                const isNamed = width >= UNRECORDED_LABEL_WIDTH + 32;
                const centre = (left + right) / 2;
                const line = {
                    y1: STATUS_LANE_CENTRE,
                    y2: STATUS_LANE_CENTRE,
                    stroke: 'var(--chakra-colors-border-control)',
                    strokeWidth: 1.5,
                    strokeDasharray: '2 4',
                };
                return (
                    <g key={from}>
                        {isNamed ? (
                            <>
                                <line x1={left + 3} x2={centre - UNRECORDED_LABEL_WIDTH / 2 - 6} {...line} />
                                <line x1={centre + UNRECORDED_LABEL_WIDTH / 2 + 6} x2={right - 3} {...line} />
                                <text
                                    x={centre}
                                    y={STATUS_LANE_CENTRE}
                                    dy="0.35em"
                                    textAnchor="middle"
                                    style={{ fontSize: 13 }}
                                    fill="var(--chakra-colors-fg-muted)"
                                >
                                    {UNRECORDED_LABEL}
                                </text>
                            </>
                        ) : (
                            <line x1={left + 3} x2={right - 3} {...line} />
                        )}
                        {/* The pointer gets the times from the lane's whole height, not only from the thin line. */}
                        <rect
                            x={left}
                            y={STATUS_LANE_CENTRE - STATUS_BAR_WIDTH / 2}
                            width={Math.max(width, 0)}
                            height={STATUS_BAR_WIDTH}
                            fill="transparent"
                        >
                            <title>{`Nothing recorded ${clock(from)}–${clock(to)}`}</title>
                        </rect>
                    </g>
                );
            })}
        </g>
    );
};

/** Tells the key beside the chart whether the App lane shows blocks of several apps. */
const MixedBlocksKeySource = ({ hasMixedBlocks }: { hasMixedBlocks: boolean }) => {
    useEffect(() => {
        setHasMixedBlocks(hasMixedBlocks);
        return () => setHasMixedBlocks(false);
    }, [hasMixedBlocks]);
    return null;
};

// Thin, so the Status lane reads as a line under the tasks and not as the chart's heaviest band.
const STATUS_BAR_WIDTH = 8;

const laneWidth = ({ datum }: { datum?: { taskName?: string } }) =>
    datum?.taskName === TrackItemType.StatusTrackItem ? STATUS_BAR_WIDTH : BAR_WIDTH;

// A selected bar keeps its own edge: the mark for it is drawn round the bar, the same for every lane.
const barStyle = (isDark: boolean, keyword: string): VictoryStyleInterface => ({
    data: {
        width: laneWidth,
        ...titleHighlightBarStyle(keyword, { isDark, stroke: isDark ? '#1B1B24' : 'white', strokeWidth: 0.5 }),
        clipPath: 'none',
    },
});

/** A line at the current time. Victory gives chart children the scale; here time runs along its `y`. */
const NOW_LABEL_WIDTH = 32;

interface NowLineProps {
    scale?: any;
    now: number;
    top?: number;
    bottom?: number;
    /** Where the task being edited ends. Its handle would sit under the label when it ends at the current time. */
    draftEnd?: number;
}

const NowLine = ({ scale, now, top = 0, bottom = 80, draftEnd }: NowLineProps) => {
    const x = scale?.y?.(now);
    if (typeof x !== 'number' || Number.isNaN(x)) {
        return null;
    }
    const plotRight = Math.max(...(scale.y.range() as number[]));
    const nearRightEdge = plotRight - x < 40;
    const draftX = draftEnd === undefined ? undefined : Number(scale.y(draftEnd));
    // A task being edited that ends at the current time has its handle where the word would be. The line and
    // the task's end time in the form say the same. Under the Task lane the word was half covered by the bar.
    const handleInTheWay = draftX !== undefined && Math.abs(draftX - x) < NOW_LABEL_WIDTH + 14;
    return (
        <g pointerEvents="none" aria-hidden>
            <line x1={x} x2={x} y1={top} y2={bottom} stroke="var(--chakra-colors-brand-solid)" strokeWidth={1.5} />
            <circle cx={x} cy={top} r={3} fill="var(--chakra-colors-brand-solid)" />
            {!handleInTheWay && (
                <text
                    x={nearRightEdge ? x - 6 : x + 6}
                    y={top + 11}
                    textAnchor={nearRightEdge ? 'end' : 'start'}
                    style={{ fontSize: 13, fontWeight: 600 }}
                    fill="var(--chakra-colors-brand-fg)"
                >
                    Now
                </text>
            )}
        </g>
    );
};

const TASK_LANE_CENTRE = 10;
const DRAFT_LABEL = 'New task';

/** The name of a task that is not saved yet, on its draft bar, so the bar and the form under it read as one. */
const DraftLabel = ({ scale, from, to, inset = 0 }: { scale?: any; from: number; to: number; inset?: number }) => {
    const [plotLeft, plotRight] = (scale?.y?.range() ?? [0, 0]) as number[];
    // After the chevron of a draft that starts before the visible range.
    const left = Math.max(Number(scale?.y?.(from)), plotLeft) + inset;
    const right = Math.min(Number(scale?.y?.(to)), plotRight);
    // Room for the words between the two handles.
    if (!Number.isFinite(left) || !Number.isFinite(right) || right - left < 84) {
        return null;
    }
    return (
        <text
            x={left + 12}
            y={TASK_LANE_CENTRE}
            dy="0.35em"
            style={{ fontSize: 12, fontWeight: 500 }}
            fill="var(--chakra-colors-fg)"
            pointerEvents="none"
            aria-hidden
        >
            {DRAFT_LABEL}
        </text>
    );
};

// The App lane's centre, in the chart's own units.
const APP_LANE_CENTRE = 70;

// A block's tooltip names this many apps; the rest are counted.
const BLOCK_SHARES_SHOWN = 3;

const EMPTY_ARRAY: ITrackItem[] = [];

interface MainTimelineChartProps {
    /** Called with the click's viewport x so the edit popover can open next to the clicked bar. */
    onBarClick?: (clientX: number) => void;
}

export const MainTimelineChart = memo(({ onBarClick }: MainTimelineChartProps) => {
    const [ref, { width }] = useMeasure();

    const { chartTheme } = useChartThemeState();
    const { onHoverChange, tooltip } = useBarTooltip();
    const chartNameId = useId();

    const timerange = useStoreState((state) => state.timerange);
    const visibleTimerange = useStoreState((state) => state.visibleTimerange);
    const timeItems = useStoreState((state) => state.timeItems);
    const { keyword } = useTitleSearchMatches();

    const selectedTimelineItem = useStoreState((state) => state.selectedTimelineItem);
    // Read with the other store values: hooks must run before the early return for a chart with no data.
    const focusedItemId = useStoreState((state) => state.focusedItemId);
    const setSelectedTimelineItem = useStoreActions((actions) => actions.setSelectedTimelineItem);
    const setBarCluster = useStoreActions((actions) => actions.setBarCluster);
    // While the list of small bars is open, the chart shows which stretch it is about.
    const barCluster = useStoreState((state) => state.barCluster);
    const isClusterListOpen = !!barCluster && barCluster.length > 0 && !selectedTimelineItem;
    const clusterSpan: [number, number] | null = isClusterListOpen
        ? [Math.min(...barCluster.map((item) => item.beginDate)), Math.max(...barCluster.map((item) => item.endDate))]
        : null;

    const handleSelectionChanged = (item, clientX?: number) => {
        if (!item) {
            Logger.error('No item selected');
            return;
        }
        Logger.debug('Selected item:', item);

        // A block stands for several items: it opens them as a list. A block of one item opens that item.
        if (isAppBlock(item)) {
            const [only, ...others] = item.blockItems;
            if (only && others.length === 0) {
                setBarCluster(null);
                setSelectedTimelineItem(only);
            } else {
                setSelectedTimelineItem(null);
                setBarCluster(item.blockItems);
            }
            return;
        }

        // At a wide zoom the recorded apps are slivers. Clicking one offers it and its neighbours as a list.
        if (item.taskName === TrackItemType.AppTrackItem) {
            const [from, to] = visibleTimerange || timerange;
            const cluster = getBarCluster(
                timeItems[TrackItemType.AppTrackItem] || EMPTY_ARRAY,
                item,
                [from.toMillis(), to.toMillis()],
                (width ?? 0) - Number(CHART_PADDING.left) - Number(CHART_PADDING.right),
            );
            if (cluster) {
                setSelectedTimelineItem(null);
                setBarCluster(cluster);
                return;
            }
        }

        if (clientX !== undefined) {
            onBarClick?.(clientX);
        }
        setBarCluster(null);
        setSelectedTimelineItem(item);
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

    const selectedTask = selectedTimelineItem?.taskName === TrackItemType.LogTrackItem ? selectedTimelineItem : null;
    const visibleMillis = (visibleTimerange || timerange)?.map((time) => time.toMillis());
    const clippedNotes =
        selectedTask && visibleMillis?.length === 2
            ? clippedEndNotes(selectedTask, [visibleMillis[0] ?? 0, visibleMillis[1] ?? 0])
            : {};
    // Victory hands the bars copies of the items, so compare by identity fields.
    const isSelectedTask = (d: { id?: number; taskName?: string }) =>
        !!selectedTask?.id && d.id === selectedTask.id && d.taskName === selectedTask.taskName;

    const getItemTooltip = (d): BarTooltipContent => {
        const ago = convertDate(new Date()).diff(convertDate(d.endDate));
        const isStatus = d.taskName === TrackItemType.StatusTrackItem;
        const beginTime = convertDate(d.beginDate).toFormat(TIME_FORMAT);
        const endTime = convertDate(d.endDate).toFormat(TIME_FORMAT);

        return {
            color: d.color,
            app: d.taskName === TrackItemType.AppTrackItem ? d.app : undefined,
            title: isStatus ? `Status: ${String(d.app).toLowerCase()}` : d.app,
            subtitle: isStatus ? undefined : d.title,
            lines: [
                ...(d.url ? [d.url] : []),
                `${beginTime}–${endTime} · ${formatDurationInternal(clockDuration(d.beginDate, d.endDate))}`,
                ...(ago.milliseconds > 0 ? [`Ended ${shortTime(ago.milliseconds, { largest: 2 })} ago`] : []),
            ],
        };
    };

    const getTooltipLabel = (d, along?: PointerAlong): BarTooltipContent => {
        if (isAppBlock(d)) {
            const clock = (ms: number) => convertDate(ms).toFormat(TIME_FORMAT_SHORT);
            const others = d.blockShares.length - BLOCK_SHARES_SHOWN;
            const blockName = d.blockShares.length > 1 ? `Several apps, mostly ${d.app}` : d.app;
            const count = `${d.blockItems.length} ${d.blockItems.length === 1 ? 'item' : 'items'}`;
            const shares =
                d.blockShares
                    .slice(0, BLOCK_SHARES_SHOWN)
                    .map((share) => `${share.app} ${formatDurationCompact(share.ms)}`)
                    .join(' · ') + (others > 0 ? ` · ${others} more` : '');
            const hint = 'Click for the list, or zoom in to see each item';
            // Under the pointer, the item at that moment, as a bar of its own would show it; the block it is in
            // goes under a rule.
            const item =
                along === undefined ? undefined : blockItemAt(d, d.beginDate + along * (d.endDate - d.beginDate));
            if (item) {
                return {
                    ...getItemTooltip(item),
                    footer: [`In a block of ${count}, ${clock(d.beginDate)}–${clock(d.endDate)}`, shares, hint],
                };
            }
            return {
                color: d.color,
                app: d.app,
                title: blockName,
                subtitle: `${count}, ${clock(d.beginDate)}–${clock(d.endDate)}`,
                lines: [shares, hint],
            };
        }
        return getItemTooltip(d);
    };

    // Status bars are too thin to carry text; their colours are explained under the chart. A stretch of one app
    // carries that app's icon and name. A block of several apps with no clear leader carries the icon of the app
    // with the most time in it, and no name: one name would be wrong.
    const getBarLabel = (d) => (d.taskName === TrackItemType.StatusTrackItem ? undefined : d.app);

    const getAriaLabel = (d) => {
        if (isAppBlock(d)) {
            // From the first item's start to the last one's end, as the list of the block's items heads itself:
            // the block is drawn on the chart's grid, its items are not.
            const clock = (ms: number) => convertDate(ms).toFormat(TIME_FORMAT);
            const first = Math.min(...d.blockItems.map((item: ITrackItem) => item.beginDate));
            const last = Math.max(...d.blockItems.map((item: ITrackItem) => item.endDate));
            const name = d.blockShares.length > 1 ? `several apps, mostly ${d.app}` : d.app;
            return `App: ${name}, ${d.blockItems.length} items, ${clock(first)} to ${clock(last)}. Enter lists them.`;
        }
        const lane = ITEM_TYPES[d.taskName] ?? 'Item';
        const name = d.taskName === TrackItemType.StatusTrackItem ? String(d.app).toLowerCase() : d.app;
        const beginTime = convertDate(d.beginDate).toFormat(TIME_FORMAT);
        const endTime = convertDate(d.endDate).toFormat(TIME_FORMAT);
        const duration = formatDurationInternal(clockDuration(d.beginDate, d.endDate));
        const title =
            d.taskName !== TrackItemType.StatusTrackItem && d.title && d.title !== d.app ? `, ${d.title}` : '';
        // The selected task says where it starts or ends when the visible range cuts that end off.
        const clipped = isSelectedTask(d) ? [clippedNotes.start, clippedNotes.end].filter(Boolean) : [];
        return `${lane}: ${name}${title}, ${beginTime} to ${endTime}, ${duration}${clipped.map((note) => `. ${note}`).join('')}`;
    };

    const appItems = timeItems[TrackItemType.AppTrackItem] || EMPTY_ARRAY;
    const logItems = timeItems[TrackItemType.LogTrackItem] || EMPTY_ARRAY;
    const statusItems = timeItems[TrackItemType.StatusTrackItem] || EMPTY_ARRAY;

    if (!timerange && appItems.length === 0) {
        return <div>No data</div>;
    }

    const [rangeStart, rangeEnd] = visibleTimerange || timerange;
    const plotWidth = (width ?? 0) - Number(CHART_PADDING.left) - Number(CHART_PADDING.right);
    // Zoomed far out, the apps would be slivers a few pixels wide. The lane then shows blocks of time, each in
    // the colour of the app with the most time in it. A title filter marks single items, so it keeps them.
    const appBlocks = keyword ? null : getAppBlocks(appItems, [rangeStart.toMillis(), rangeEnd.toMillis()], plotWidth);
    const drawnAppItems: ITrackItem[] = appBlocks ?? appItems;
    const hasMixedBlocks = !!appBlocks?.some((block) => getBlockLayers(block).length > 1);

    // Tasks, then status, then apps: the order of the rows on screen, which is the order a screen reader meets them.
    const timelineData = matchesLast([...logItems, ...statusItems, ...drawnAppItems], keyword);

    Logger.debug(`Rendering ${timelineData.length} items`);

    // Tab enters the chart at the first bar in view: a task if there is one, then status, then apps.
    const inView = (item: ITrackItem) => item.endDate > rangeStart.toMillis() && item.beginDate < rangeEnd.toMillis();
    const tabStop = [logItems, statusItems, drawnAppItems]
        .map((items) => items.filter(inView).sort((a, b) => a.beginDate - b.beginDate)[0])
        .find(Boolean);

    // Neighbouring bars of the same app share one label across the whole run. The bar drawn last carries it,
    // so no later bar paints over the text.
    const spanKey = (item: ITrackItem) => `${item.taskName}:${item.id}`;
    const drawOrder = new Map(timelineData.map((item, index) => [spanKey(item), index]));
    const labelSpans = new Map<string, [number, number] | null>();
    let run: ITrackItem[] = [];
    const closeRun = () => {
        if (run.length > 1) {
            const carrier = run.reduce((last, item) =>
                (drawOrder.get(spanKey(item)) ?? 0) > (drawOrder.get(spanKey(last)) ?? 0) ? item : last,
            );
            for (const item of run) {
                labelSpans.set(
                    spanKey(item),
                    item === carrier ? [run[0].beginDate, run[run.length - 1].endDate] : null,
                );
            }
        }
        run = [];
    };
    const addRuns = (items: ITrackItem[], gapMs: number) => {
        for (const item of items.filter(inView).sort((a, b) => a.beginDate - b.beginDate)) {
            const previous = run[run.length - 1];
            if (previous && (previous.app !== item.app || item.beginDate - previous.endDate > gapMs)) {
                closeRun();
            }
            run.push(item);
        }
        closeRun();
    };
    addRuns(drawnAppItems, RUN_GAP_MS);
    // A task bar with room for its name carries it. Entries of one task that are each too short for the name,
    // and a few pixels apart, share one label, so "Tockler" is written once across both and not dropped from each.
    const rangeMs = rangeEnd.toMillis() - rangeStart.toMillis();
    const pixelsPerMs = rangeMs > 0 ? plotWidth / rangeMs : 0;
    const isTooShortForName = (item: ITrackItem) => {
        const shown = Math.min(item.endDate, rangeEnd.toMillis()) - Math.max(item.beginDate, rangeStart.toMillis());
        return shown * pixelsPerMs < (item.app?.length ?? 0) * LABEL_CHARACTER_WIDTH + LABEL_SIDE_PADDING * 2;
    };
    addRuns(
        logItems.filter(isTooShortForName),
        Math.max(RUN_GAP_MS, pixelsPerMs > 0 ? TASK_RUN_GAP_PX / pixelsPerMs : 0),
    );

    // Stretches of the past with no status at all: Tockler was not running, or the computer was off.
    const recordedUntil = Math.min(rangeEnd.toMillis(), Date.now());
    const shortestGapMs = Math.max(MINUTE_MS, plotWidth > 0 ? (rangeMs * UNRECORDED_MIN_PX) / plotWidth : 0);
    const unrecorded: [number, number][] = [];
    let recordedTo = rangeStart.toMillis();
    for (const item of statusItems.filter(inView).sort((a, b) => a.beginDate - b.beginDate)) {
        if (item.beginDate - recordedTo >= shortestGapMs) {
            unrecorded.push([recordedTo, Math.min(item.beginDate, recordedUntil)]);
        }
        recordedTo = Math.max(recordedTo, item.endDate);
    }
    if (recordedUntil - recordedTo >= shortestGapMs) {
        unrecorded.push([recordedTo, recordedUntil]);
    }

    // A range that follows the clock ends at the time of its last update, a few seconds back: the line stays at
    // the right edge for that long.
    const FOLLOW_LAG_MS = 15_000;
    const showsNow = Date.now() > rangeStart.toMillis() && Date.now() < rangeEnd.toMillis() + FOLLOW_LAG_MS;
    const nowMs = Math.min(Date.now(), rangeEnd.toMillis());

    const countInView = (items: ITrackItem[]) => items.filter(inView).length;
    const summary = `In view: ${countInView(logItems)} tasks, ${countInView(appItems)} app items${appBlocks ? `, grouped into ${appBlocks.filter(isAppBlock).length} blocks where they are too small to show one by one` : ''} and ${countInView(statusItems)} status periods.${showsNow ? ` The current time, ${hourMinute(nowMs)}, is marked.` : ''}${unrecorded.length > 0 ? ` Nothing was recorded ${unrecorded.map(([from, to]) => `${hourMinute(from)} to ${hourMinute(to)}`).join(', ')}.` : ''}`;

    // An edge outside the view has no handle; the times in the editor still change it.
    const startsBeforeView = !!selectedTimelineItem && selectedTimelineItem.beginDate < rangeStart.toMillis();
    const endsAfterView = !!selectedTimelineItem && selectedTimelineItem.endDate > rangeEnd.toMillis();

    // What is selected outside the Task lane, as stretches of a lane to draw the selection mark round. The
    // selected task is marked by its draft, which follows a drag.
    const laneMarks: { key: string; from: number; to: number; laneCentre: number; laneHeight: number }[] = [];
    const appLane = { laneCentre: APP_LANE_CENTRE, laneHeight: BAR_WIDTH };
    if (clusterSpan && barCluster) {
        // A list opened from a block marks the block as it is drawn, on the chart's grid. A list of small bars
        // has no bar of its own and marks the stretch its items take.
        const block = drawnAppItems
            .filter(isAppBlock)
            .find(
                ({ blockItems }) =>
                    blockItems.length === barCluster.length &&
                    blockItems[0]?.id === barCluster[0]?.id &&
                    blockItems[blockItems.length - 1]?.id === barCluster[barCluster.length - 1]?.id,
            );
        const [from, to] = block ? [block.beginDate, block.endDate] : clusterSpan;
        laneMarks.push({ key: 'list', from, to, ...appLane });
    }
    if (selectedTimelineItem && !selectedTask) {
        const { beginDate: from, endDate: to } = selectedTimelineItem;
        laneMarks.push(
            selectedTimelineItem.taskName === TrackItemType.StatusTrackItem
                ? { key: 'selected', from, to, laneCentre: STATUS_LANE_CENTRE, laneHeight: STATUS_BAR_WIDTH }
                : { key: 'selected', from, to, ...appLane },
        );
    }
    // The item opened from a search result, unless it is also the selected one.
    const openedItem =
        focusedItemId != null && focusedItemId !== selectedTimelineItem?.id
            ? appItems.find((item) => item.id === focusedItemId)
            : undefined;
    if (openedItem) {
        laneMarks.push({ key: 'opened', from: openedItem.beginDate, to: openedItem.endDate, ...appLane });
    }

    const axisStyle = {
        grid: { strokeWidth: 0 },
        ticks: { strokeWidth: 0, size: 0 },
    };

    return (
        <Box
            ref={ref}
            // The bar under the pointer is outlined, so it is clear which one the card describes.
            css={{
                '& path[role="button"]:hover': {
                    stroke: 'var(--chakra-colors-fg) !important',
                    strokeWidth: '1.5px !important',
                },
                // The mark round a selected task reaches a few pixels above the plot, into the well's padding.
                '& svg': { overflow: 'visible' },
            }}
        >
            {tooltip}
            <VisuallyHidden id={chartNameId}>Timeline of the visible range</VisuallyHidden>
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
                        // Named by a hidden heading, not an SVG title: a title is shown by the browser as a
                        // tooltip of its own wherever the pointer rests, over the card of the bar under it.
                        aria-labelledby={chartNameId}
                        desc={`Three rows of bars: logged tasks, online status, and the app in use. ${summary} Tab to the first bar, move between bars with the arrow keys, and press Enter to open one. The table below lists the tasks and the app items; status periods are in the chart only.`}
                    />
                }
                domain={{
                    y: rangeToDomain(visibleTimerange || timerange),
                    x: [1, 3],
                }}
            >
                <VictoryAxis
                    dependentAxis
                    tickValues={timeAxisTicks([rangeStart, rangeEnd], plotWidth)}
                    tickFormat={(timestamp: number) =>
                        // The end of a single day reads 24:00, as in the day overview, not as the next day's 00:00.
                        timerange[0].hasSame(timerange[1], 'day') &&
                        Number(timestamp) > rangeStart.toMillis() &&
                        Number(timestamp) === timerange[0].startOf('day').plus({ days: 1 }).toMillis()
                            ? '24:00'
                            : getDynamicTimeFormat(timestamp, visibleTimerange)
                    }
                />

                <VictoryBar
                    style={barStyle(chartTheme.isDark, keyword)}
                    x={getTrackItemOrderFn}
                    // Bars stop at the edges of the visible range, so the plot shows the same span as the table.
                    y={(d) => Math.max(d.beginDate, rangeStart.toMillis())}
                    y0={(d) => Math.min(d.endDate, rangeEnd.toMillis())}
                    data={timelineData.filter(inView)}
                    barWidth={laneWidth}
                    // Tasks are rounded and recorded items square, so the lanes differ by more than colour.
                    cornerRadius={{ top: taskCorner, bottom: taskCorner }}
                    horizontal={true}
                    dataComponent={
                        <BarWithTooltip
                            draws="bar"
                            getTooltipLabel={getTooltipLabel}
                            getBarLabel={getBarLabel}
                            getLabelSpan={(d) => labelSpans.get(spanKey(d))}
                            getLabelInset={(d) => (isSelectedTask(d) && clippedNotes.start ? CLIPPED_MARK_ROOM : 0)}
                            getAriaLabel={getAriaLabel}
                            isDimmed={(d) => !!keyword && !matchesTitleKeyword(d, keyword)}
                            isIconOnly={isMixedBlock}
                            // Victory hands the bars copies of the items, so compare by identity fields.
                            isTabStop={(d) => d.id === tabStop?.id && d.taskName === tabStop?.taskName}
                            onHoverChange={onHoverChange}
                            onClickBarItem={handleSelectionChanged}
                        />
                    }
                />
                {/* The same bars again for their labels only: drawn last, so no bar covers a label. */}
                <VictoryBar
                    style={barStyle(chartTheme.isDark, keyword)}
                    x={getTrackItemOrderFn}
                    // Bars stop at the edges of the visible range, so the plot shows the same span as the table.
                    y={(d) => Math.max(d.beginDate, rangeStart.toMillis())}
                    y0={(d) => Math.min(d.endDate, rangeEnd.toMillis())}
                    data={timelineData.filter(inView)}
                    barWidth={laneWidth}
                    // Tasks are rounded and recorded items square, so the lanes differ by more than colour.
                    cornerRadius={{ top: taskCorner, bottom: taskCorner }}
                    horizontal={true}
                    dataComponent={
                        <BarWithTooltip
                            draws="label"
                            getLayers={getBlockLayers}
                            laneHeight={BAR_WIDTH}
                            getTooltipLabel={getTooltipLabel}
                            getBarLabel={getBarLabel}
                            getLabelSpan={(d) => labelSpans.get(spanKey(d))}
                            getLabelInset={(d) => (isSelectedTask(d) && clippedNotes.start ? CLIPPED_MARK_ROOM : 0)}
                            getAriaLabel={getAriaLabel}
                            isDimmed={(d) => !!keyword && !matchesTitleKeyword(d, keyword)}
                            isIconOnly={isMixedBlock}
                            // Victory hands the bars copies of the items, so compare by identity fields.
                            isTabStop={(d) => d.id === tabStop?.id && d.taskName === tabStop?.taskName}
                            onHoverChange={onHoverChange}
                            onClickBarItem={handleSelectionChanged}
                        />
                    }
                />
                {showsNow && (
                    <NowLine
                        now={nowMs}
                        top={-2}
                        bottom={82}
                        draftEnd={
                            selectedTimelineItem?.taskName === TrackItemType.LogTrackItem
                                ? selectedTimelineItem.endDate
                                : undefined
                        }
                    />
                )}
                {unrecorded.length > 0 && <Unrecorded spans={unrecorded} />}
                {laneMarks.map(({ key, ...mark }) => (
                    <LaneMark key={key} isDark={chartTheme.isDark} {...mark} />
                ))}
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
                                fill:
                                    selectedTimelineItem?.color || (chartTheme.isDark ? BRAND_COLOR : MAIN_THEME_COLOR),
                                // The selection mark is its outline, as for every other selected bar.
                                stroke: 'none',
                                fillOpacity: 0.55,
                                cursor: 'move',
                            }}
                            // Recorded items cannot be resized, so they get no draft over their bar. A task
                            // outside the visible range has nothing to draw: Victory would pin it to an edge.
                            brushComponent={
                                <DraftBrush
                                    shown={
                                        !!selectedTask &&
                                        selectedTask.endDate > rangeStart.toMillis() &&
                                        selectedTask.beginDate < rangeEnd.toMillis()
                                    }
                                    isDark={chartTheme.isDark}
                                    startNote={clippedNotes.start}
                                    endNote={clippedNotes.end}
                                />
                            }
                            handleComponent={
                                <BrushHandle
                                    smaller={true}
                                    hideBeforeX={startsBeforeView ? EDGE_HANDLE_MARGIN : undefined}
                                    hideAfterX={endsAfterView ? (width ?? 0) - EDGE_HANDLE_MARGIN : undefined}
                                />
                            }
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
                {selectedTimelineItem?.taskName === TrackItemType.LogTrackItem && !selectedTimelineItem.id && (
                    <DraftLabel
                        from={selectedTimelineItem.beginDate}
                        to={selectedTimelineItem.endDate}
                        inset={clippedNotes.start ? CLIPPED_MARK_ROOM : 0}
                    />
                )}
            </VictoryChart>
            <MixedBlocksKeySource hasMixedBlocks={hasMixedBlocks} />
        </Box>
    );
});
