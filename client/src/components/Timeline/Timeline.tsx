import { Box, Button, chakra, Flex, Text } from '@chakra-ui/react';
import { DateTime } from 'luxon';
import { useMediaQuery } from '@uidotdev/usehooks';
import { memo, useEffect, useRef, useState } from 'react';
import { LuArrowLeft, LuArrowRight, LuChevronRight, LuInfo, LuZoomIn } from 'react-icons/lu';
import { ITrackItem } from '../../@types/ITrackItem';
import { COLORS, displayColor, TIME_FORMAT } from '../../constants';
import { TrackItemType } from '../../enum/TrackItemType';
import { findNeighbourDays, NeighbourDays } from '../../services/recordedDays';
import { useStoreActions, useStoreState } from '../../store/easyPeasy';
import { clockDuration, formatDurationInternal } from '../../utils';
import { AppIcon } from '../AppIcon';
import { Tooltip } from '../ui/tooltip';
import { Loader } from './Loader';
import { MainTimelineChart } from './MainTimelineChart';
import { useCreateNewTask } from './NewLogButton';
import { SmallTimelineChart } from './SmallTimelineChart';
import { TimelineItemEdit } from './TimelineItemEdit';
import { useHasMixedBlocks } from './groupedKey';
import { coversWholeRange } from './timeline.utils';
import { IDLE_PATTERN_ID } from './titleSearch.utils';
import { ColorSwatch } from '../ColorSwatch';

// Both charts start after this gutter, so their time axes line up and the row labels have a place.
const LABEL_GUTTER = '4rem';
const WELL_PADDING_Y = 8;

// Vertical centres of the three bar rows inside the main chart's SVG.
const ROWS = [
    { label: 'Task', centre: 10 },
    { label: 'Status', centre: 40 },
    { label: 'App', centre: 70 },
];

// The Status row's colours.
const STATUS_KEY = [
    { app: 'ONLINE', label: 'Online', color: COLORS.green },
    { app: 'IDLE', label: 'Idle', color: '#f5a623' },
    { app: 'OFFLINE', label: 'Offline', color: '#f31b1b' },
];

// The key repeats the bars' look: solid for online, stripes for idle, an outline for offline.
const statusSwatch = (app: string, color: string) =>
    app === 'IDLE'
        ? {
              background: `repeating-linear-gradient(135deg, ${color} 0 2px, transparent 2px 4px)`,
              // Amber on white is too faint to make out a 12px mark: the light theme darkens its edge.
              outline: `1px solid color-mix(in srgb, ${color} 60%, black)`,
              _dark: { outline: `1px solid ${color}` },
          }
        : app === 'OFFLINE'
          ? { background: 'transparent', boxShadow: `inset 0 0 0 1.5px ${color}` }
          : { background: color };

const NO_ITEMS: ITrackItem[] = [];

// Up to the height of the default window, 720px, the overview is a track: the list under the charts gets the
// rows that saves. 800x600 is the smallest window people use.
const SHORTEST_WINDOW_QUERY = '(max-height: 760px)';

/** True when nothing at all was recorded or logged in the loaded day. */
export const useIsEmptyDay = () => {
    const isLoading = useStoreState((state) => state.isLoading);
    const timeItems = useStoreState((state) => state.timeItems);
    return (
        !isLoading &&
        (timeItems[TrackItemType.StatusTrackItem] ?? NO_ITEMS).length === 0 &&
        (timeItems[TrackItemType.AppTrackItem] ?? NO_ITEMS).length === 0 &&
        (timeItems[TrackItemType.LogTrackItem] ?? NO_ITEMS).length === 0
    );
};

// Status colours can be changed by the user, so the key reads them from the day's items.
const useStatusKey = () => {
    const statusItems = useStoreState((state) => state.timeItems[TrackItemType.StatusTrackItem]) ?? NO_ITEMS;
    return STATUS_KEY.map((entry) => ({
        ...entry,
        // The colour the user's status items carry, drawn the same way as in the chart.
        color: displayColor(statusItems.find((item) => item.app === entry.app)?.color) || entry.color,
    }));
};

const MIXED_HELP =
    'A block with a strip along its foot stands for short items of several apps. Its colour is the app with the most time in it, and the strip shows how much the others took. Open a block to list its items, or zoom in.';

/** What the Status lane's three looks mean and, while the App lane is grouped, what a block is. */
export const StatusKey = () => {
    const statusKey = useStatusKey();
    const hasMixedBlocks = useHasMixedBlocks();
    return (
        <Flex as="ul" listStyleType="none" gap={2} aria-label="Chart key" flexShrink={0} ml="auto">
            {statusKey.map(({ app, label, color }) => (
                <Flex as="li" key={app} alignItems="center" gap="5px" textStyle="xs" color="fg.muted">
                    <Box w="12px" h="8px" borderRadius="2px" aria-hidden css={statusSwatch(app, color)} />
                    {label}
                </Flex>
            ))}
            {hasMixedBlocks && (
                <Box as="li" display="flex">
                    <Tooltip content={MIXED_HELP} positioning={{ placement: 'bottom-end' }}>
                        <chakra.button
                            type="button"
                            display="inline-flex"
                            alignItems="center"
                            gap={1.5}
                            textStyle="xs"
                            color="fg.muted"
                            cursor="help"
                            borderRadius="sm"
                            _focusVisible={{
                                outline: '2px solid',
                                outlineColor: 'brand.focusRing',
                                outlineOffset: '2px',
                            }}
                        >
                            {/* A small block as the chart draws one, in the page's own grey: no app has this
                                colour. */}
                            <Flex
                                aria-hidden
                                direction="column"
                                flexShrink={0}
                                w="14px"
                                borderRadius="2px"
                                overflow="hidden"
                            >
                                <Box h="7px" bg="fg.muted" />
                                <Flex h="3px" mt="1px">
                                    <Box flex="3" bg="fg.muted" />
                                    <Box flex="2" bg="fg.muted" opacity={0.55} />
                                    <Box flex="1" bg="fg.muted" opacity={0.3} />
                                </Flex>
                            </Flex>
                            Several apps: main app above, others in the strip
                            <LuInfo aria-hidden />
                        </chakra.button>
                    </Tooltip>
                </Box>
            )}
        </Flex>
    );
};

const ChartWell = ({ children, ...rest }) => (
    // The grey panel is drawn once, round the overview and the chart together, by the page.
    <Box position="relative" borderRadius="md" pl={LABEL_GUTTER} pr={3} py={`${WELL_PADDING_Y}px`} {...rest}>
        {children}
    </Box>
);

const NO_NEIGHBOURS: NeighbourDays = { previous: null, next: null };

/** The nearest recorded days either side of an empty day, so stepping out of it takes one click. */
const useNeighbourDays = (day: DateTime, enabled: boolean): NeighbourDays => {
    const [found, setFound] = useState<{ dayMs: number; days: NeighbourDays } | null>(null);
    const dayMs = day.startOf('day').toMillis();
    useEffect(() => {
        if (!enabled) {
            return undefined;
        }
        let isCurrent = true;
        findNeighbourDays(DateTime.fromMillis(dayMs))
            .then((days) => {
                if (isCurrent) {
                    setFound({ dayMs, days });
                }
            })
            .catch(() => {
                // Without an answer the day arrows above still work.
            });
        return () => {
            isCurrent = false;
        };
    }, [dayMs, enabled]);
    return enabled && found?.dayMs === dayMs ? found.days : NO_NEIGHBOURS;
};

export const Timeline = memo(() => {
    const isLoading = useStoreState((state) => state.isLoading);
    const timerange = useStoreState((state) => state.timerange);
    const loadTimerange = useStoreActions((actions) => actions.loadTimerange);

    const isEmptyDay = useIsEmptyDay();
    const neighbours = useNeighbourDays(timerange[0], isEmptyDay);
    const goToDay = (day: DateTime) => loadTimerange([day.startOf('day'), day.endOf('day')]);
    const statusKey = useStatusKey();
    const createNewTask = useCreateNewTask();

    const containerRef = useRef<HTMLDivElement>(null);
    const idleColor = statusKey.find((entry) => entry.app === 'IDLE')?.color ?? '#f5a623';
    return (
        <Box ref={containerRef} minW={0} scrollMarginTop="7rem">
            {/* The stripes for idle time, shared by both charts. */}
            <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
                <defs>
                    <pattern
                        id={IDLE_PATTERN_ID}
                        width="4"
                        height="4"
                        patternUnits="userSpaceOnUse"
                        patternTransform="rotate(45)"
                    >
                        <rect width="4" height="4" fill={idleColor} opacity="0.25" />
                        <rect width="2" height="4" fill={idleColor} />
                    </pattern>
                </defs>
            </svg>
            <ChartWell>
                {ROWS.map(({ label, centre }) => (
                    <Text
                        key={label}
                        position="absolute"
                        left={3}
                        top={`${WELL_PADDING_Y + centre}px`}
                        transform="translateY(-50%)"
                        textStyle="xs"
                        fontWeight="medium"
                        color="fg.muted"
                    >
                        {label}
                    </Text>
                ))}
                {isLoading && <Loader />}
                <MainTimelineChart />
                {/* The key stands under the chart it explains, at every width. */}
                {!isEmptyDay && (
                    <Flex justifyContent="flex-end" mt={1}>
                        <StatusKey />
                    </Flex>
                )}
                {isEmptyDay && (
                    <Flex
                        position="absolute"
                        inset={0}
                        bottom={0}
                        direction="column"
                        alignItems="center"
                        justifyContent="center"
                        gap={3}
                        bg="bg.subtle"
                        borderRadius="md"
                    >
                        <Text fontWeight="medium" textAlign="center">
                            Nothing was recorded on {timerange[0].toFormat('cccc, d MMMM')}
                        </Text>
                        <Text color="fg.muted" textAlign="center" mt={-2}>
                            Tockler may not have been running, or the computer was off.
                        </Text>
                        <Flex gap={2} flexWrap="wrap" justifyContent="center">
                            {neighbours.previous && (
                                <Button
                                    variant="outline"
                                    onClick={() => neighbours.previous && goToDay(neighbours.previous)}
                                    aria-label={`Go to the last recorded day before this one, ${neighbours.previous.toFormat('cccc d MMMM')}`}
                                >
                                    <LuArrowLeft />
                                    Last recorded: {neighbours.previous.toFormat('ccc d MMM')}
                                </Button>
                            )}
                            <Button onClick={createNewTask}>Log a task for this day</Button>
                            {neighbours.next && (
                                <Button
                                    variant="outline"
                                    onClick={() => neighbours.next && goToDay(neighbours.next)}
                                    aria-label={`Go to the next recorded day after this one, ${neighbours.next.toFormat('cccc d MMMM')}`}
                                >
                                    Next recorded: {neighbours.next.toFormat('ccc d MMM')}
                                    <LuArrowRight />
                                </Button>
                            )}
                        </Flex>
                    </Flex>
                )}
            </ChartWell>
        </Box>
    );
});

/**
 * The whole loaded day (or days) in one strip. The marked part is the visible range, which the chart under it
 * shows in detail; dragging here moves or resizes it.
 */
export const DayOverview = () => {
    const isLoading = useStoreState((state) => state.isLoading);
    const timerange = useStoreState((state) => state.timerange);
    const visibleTimerange = useStoreState((state) => state.visibleTimerange);
    // A window of the smallest height people use gets the overview as a track, and its rows to the table.
    const isShortestWindow = useMediaQuery(SHORTEST_WINDOW_QUERY);
    // With everything in view the chart below shows the same bars at the same scale, hour for hour: the overview
    // would only repeat it. The range controls above it stay where they are, so nothing moves under the pointer.
    if (coversWholeRange(timerange, visibleTimerange)) {
        return null;
    }
    return (
        <ChartWell
            py="6px"
            overflow="hidden"
            borderBottomWidth="1px"
            borderColor="border"
            borderBottomRadius={0}
            style={{ height: isShortestWindow ? '51px' : '63px' }}
        >
            <Text
                position="absolute"
                left={3}
                top={isShortestWindow ? '15px' : '18px'}
                transform="translateY(-50%)"
                textStyle="xs"
                fontWeight="medium"
                color="fg.muted"
            >
                {timerange[0].hasSame(timerange[1], 'day') ? 'Day' : 'Days'}
            </Text>
            {isLoading && <Loader />}
            <SmallTimelineChart slim={isShortestWindow} />
        </ChartWell>
    );
};

/**
 * The editor for the selected or new item. It sits right under the chart, so the bar being edited stays in sight.
 * Opening it from the table further down brings it into view.
 */
export const ItemEditorPanel = () => {
    const selectedTimelineItem = useStoreState((state) => state.selectedTimelineItem);
    const setSelectedTimelineItem = useStoreActions((actions) => actions.setSelectedTimelineItem);
    const editorRef = useRef<HTMLDivElement>(null);
    const hasSelection = !!selectedTimelineItem;
    useEffect(() => {
        if (hasSelection) {
            editorRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
    }, [hasSelection]);

    if (!selectedTimelineItem) {
        return null;
    }

    return (
        <Box
            ref={editorRef}
            as="section"
            aria-label="Item editor"
            mt={3}
            p={4}
            borderWidth="1px"
            borderColor="brand.muted"
            borderRadius="md"
            bg="bg"
            scrollMarginTop="14rem"
            scrollMarginBottom="1rem"
            onKeyDown={(event) => {
                if (event.key === 'Escape') {
                    setSelectedTimelineItem(null);
                }
            }}
        >
            <TimelineItemEdit />
        </Box>
    );
};

// The list shows this many rows before it scrolls.
const CLUSTER_ROWS_SHOWN = 6;
// Zooming in on a cluster leaves at least this much time in view.
const MIN_ZOOM_MS = 2 * 60 * 1000;

/**
 * Bars too small to pick on the chart, as a list. Shown in the editor's place after a click on one of them:
 * choosing a row opens that item, and the range can be zoomed to the group instead.
 */
export const BarClusterPanel = () => {
    const barCluster = useStoreState((state) => state.barCluster);
    const selectedTimelineItem = useStoreState((state) => state.selectedTimelineItem);
    const visibleTimerange = useStoreState((state) => state.visibleTimerange);
    const setBarCluster = useStoreActions((actions) => actions.setBarCluster);
    const setSelectedTimelineItem = useStoreActions((actions) => actions.setSelectedTimelineItem);
    const setVisibleTimerange = useStoreActions((actions) => actions.setVisibleTimerange);
    const setLiveView = useStoreActions((actions) => actions.setLiveView);
    const panelRef = useRef<HTMLDivElement>(null);

    const isOpen = !!barCluster && !selectedTimelineItem;
    useEffect(() => {
        if (isOpen) {
            panelRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
            panelRef.current?.querySelector<HTMLElement>('li button')?.focus({ preventScroll: true });
        }
    }, [isOpen, barCluster]);

    // The list belongs to the zoom it was opened at: after any change of range the bars may be pickable.
    const rangeKey = `${visibleTimerange[0].toMillis()}-${visibleTimerange[1].toMillis()}`;
    const openedAtRange = useRef(rangeKey);
    useEffect(() => {
        if (!barCluster) {
            openedAtRange.current = rangeKey;
        } else if (openedAtRange.current !== rangeKey) {
            setBarCluster(null);
        }
    }, [barCluster, rangeKey, setBarCluster]);

    // An item opened some other way (a table row, a new task) takes the list's place for good.
    useEffect(() => {
        if (barCluster && selectedTimelineItem) {
            setBarCluster(null);
        }
    }, [barCluster, selectedTimelineItem, setBarCluster]);

    if (!barCluster || !isOpen) {
        return null;
    }

    const first = barCluster[0];
    const last = barCluster[barCluster.length - 1];
    if (!first || !last) {
        return null;
    }
    const begin = Math.min(...barCluster.map((item) => item.beginDate));
    const end = Math.max(...barCluster.map((item) => item.endDate));
    const clock = (ms: number) => DateTime.fromMillis(ms).toFormat(TIME_FORMAT);

    const zoomIn = () => {
        const padding = Math.max((end - begin) * 0.1, (MIN_ZOOM_MS - (end - begin)) / 2, 0);
        setLiveView(false);
        setBarCluster(null);
        setVisibleTimerange([DateTime.fromMillis(begin - padding), DateTime.fromMillis(end + padding)]);
    };

    return (
        <Box
            ref={panelRef}
            as="section"
            aria-label="Items too close together to pick on the chart"
            mt={3}
            borderWidth="1px"
            borderColor="brand.muted"
            borderRadius="md"
            bg="bg"
            scrollMarginTop="14rem"
            scrollMarginBottom="1rem"
            onKeyDown={(event) => {
                if (event.key === 'Escape') {
                    setBarCluster(null);
                }
            }}
        >
            <Flex alignItems="center" gap={3} flexWrap="wrap" px={4} py={2.5}>
                <Box flex="1" minW="14rem">
                    <Text as="h3" fontWeight="semibold">
                        {barCluster.length} items between {clock(begin)} and {clock(end)}
                    </Text>
                    <Text color="fg.muted" textStyle="xs">
                        They are too close together to pick on the chart at this zoom. Choose one here, or zoom in.
                    </Text>
                </Box>
                <Button variant="outline" onClick={zoomIn}>
                    <LuZoomIn />
                    Zoom in on these
                </Button>
                <Button variant="outline" onClick={() => setBarCluster(null)}>
                    Close
                </Button>
            </Flex>
            <Box
                as="ul"
                listStyleType="none"
                m={0}
                p={0}
                borderTopWidth="1px"
                borderColor="border"
                maxH={`${CLUSTER_ROWS_SHOWN * 36}px`}
                overflowY="auto"
            >
                {barCluster.map((item) => (
                    <Box
                        as="li"
                        key={item.id}
                        css={{ '&:not(:first-of-type)': { borderTopWidth: '1px' } }}
                        borderColor="border"
                    >
                        <chakra.button
                            type="button"
                            display="flex"
                            alignItems="center"
                            gap={2}
                            w="100%"
                            h="35px"
                            px={4}
                            textAlign="left"
                            cursor="pointer"
                            outline="0"
                            _hover={{ bg: 'bg.subtle' }}
                            _focusVisible={{
                                outline: '2px solid',
                                outlineColor: 'brand.focusRing',
                                outlineOffset: '-2px',
                            }}
                            onClick={() => {
                                setBarCluster(null);
                                setSelectedTimelineItem(item);
                            }}
                        >
                            <ColorSwatch color={item.color} />
                            <AppIcon app={item.app} color={item.color} />
                            <Text flexShrink={0} w={{ base: '8rem', lg: '11rem' }} truncate>
                                {item.app}
                            </Text>
                            <Text flex="1" minW={0} truncate color="fg.muted">
                                {item.title}
                            </Text>
                            <Text flexShrink={0} whiteSpace="nowrap" fontVariantNumeric="tabular-nums" color="fg.muted">
                                {clock(item.beginDate)}–{clock(item.endDate)}
                            </Text>
                            <Text
                                flexShrink={0}
                                w="4.5rem"
                                textAlign="right"
                                whiteSpace="nowrap"
                                fontVariantNumeric="tabular-nums"
                            >
                                {formatDurationInternal(clockDuration(item.beginDate, item.endDate))}
                            </Text>
                            {/* Each row opens its item, and looks like it does. */}
                            <Box color="fg.muted" flexShrink={0} display="inline-flex" aria-hidden>
                                <LuChevronRight />
                            </Box>
                        </chakra.button>
                    </Box>
                ))}
            </Box>
        </Box>
    );
};
