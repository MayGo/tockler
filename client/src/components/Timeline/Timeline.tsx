import { Box, Button, Flex, Popover, Text } from '@chakra-ui/react';
import { DateTime } from 'luxon';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { ITrackItem } from '../../@types/ITrackItem';
import { TrackItemType } from '../../enum/TrackItemType';
import { useStoreActions, useStoreState } from '../../store/easyPeasy';
import { Loader } from './Loader';
import { MainTimelineChart } from './MainTimelineChart';
import { SmallTimelineChart } from './SmallTimelineChart';
import { TimelineItemEdit } from './TimelineItemEdit';
import { getTodayTimerange } from './timeline.utils';
import { IDLE_PATTERN_ID } from './titleSearch.utils';

// Both charts start after this gutter, so their time axes line up and the row labels have a place.
const LABEL_GUTTER = '4rem';
const WELL_PADDING_Y = 10;

// Vertical centres of the three bar rows inside the main chart's SVG.
const ROWS = [
    { label: 'Task', centre: 10 },
    { label: 'Status', centre: 40 },
    { label: 'App', centre: 70 },
];

// The Status row's colours.
const STATUS_KEY = [
    { app: 'ONLINE', label: 'Online', color: '#7ed321' },
    { app: 'IDLE', label: 'Idle', color: '#f5a623' },
    { app: 'OFFLINE', label: 'Offline', color: '#f31b1b' },
];

// The key repeats the bars' look: solid for online, stripes for idle, an outline for offline.
const statusSwatch = (app: string, color: string) =>
    app === 'IDLE'
        ? {
              background: `repeating-linear-gradient(135deg, ${color} 0 2px, transparent 2px 4px)`,
              outline: `1px solid ${color}`,
          }
        : app === 'OFFLINE'
          ? { background: 'transparent', boxShadow: `inset 0 0 0 1.5px ${color}` }
          : { background: color };

const NO_ITEMS: ITrackItem[] = [];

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
        color: statusItems.find((item) => item.app === entry.app)?.color ?? entry.color,
    }));
};

/** What the Status lane's three looks mean. */
export const StatusKey = () => (
    <Flex as="ul" listStyleType="none" gap={4} aria-label="Status key" flexShrink={0}>
        {useStatusKey().map(({ app, label, color }) => (
            <Flex as="li" key={app} alignItems="center" gap={1.5} textStyle="xs" color="fg.muted">
                <Box w="12px" h="8px" borderRadius="2px" aria-hidden css={statusSwatch(app, color)} />
                {label}
            </Flex>
        ))}
    </Flex>
);

const ChartWell = ({ children, ...rest }) => (
    <Box
        position="relative"
        bg="bg.subtle"
        borderRadius="md"
        pl={LABEL_GUTTER}
        pr={3}
        py={`${WELL_PADDING_Y}px`}
        {...rest}
    >
        {children}
    </Box>
);

export const Timeline = memo(() => {
    const popoverTriggerRef = useRef<HTMLDivElement>(null);

    const isLoading = useStoreState((state) => state.isLoading);
    const timerange = useStoreState((state) => state.timerange);

    const loadTimerange = useStoreActions((actions) => actions.loadTimerange);
    const setLiveView = useStoreActions((actions) => actions.setLiveView);
    const isToday = timerange[0].hasSame(DateTime.now(), 'day');
    const goToToday = () => {
        loadTimerange(getTodayTimerange());
        setLiveView(true);
    };

    const isEmptyDay = useIsEmptyDay();
    const statusKey = useStatusKey();

    const selectedTimelineItem = useStoreState((state) => state.selectedTimelineItem);
    const setSelectedTimelineItem = useStoreActions((actions) => actions.setSelectedTimelineItem);

    // Horizontal position of the popover anchor; undefined centres it (e.g. "New task", which has no clicked bar).
    const containerRef = useRef<HTMLDivElement>(null);
    const [anchorX, setAnchorX] = useState<number | undefined>(undefined);
    const handleBarClick = useCallback((clientX: number) => {
        const left = containerRef.current?.getBoundingClientRect().left ?? 0;
        setAnchorX(clientX - left);
    }, []);
    const idleColor = statusKey.find((entry) => entry.app === 'IDLE')?.color ?? '#f5a623';
    const hasSelection = !!selectedTimelineItem;
    useEffect(() => {
        if (!hasSelection) {
            setAnchorX(undefined);
        } else {
            // The editor opens under the chart; bring it into view when it was opened from the table below.
            containerRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
    }, [hasSelection]);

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
                <MainTimelineChart onBarClick={handleBarClick} />
                {isEmptyDay && (
                    <Flex
                        position="absolute"
                        inset={0}
                        bottom={0}
                        alignItems="center"
                        justifyContent="center"
                        gap={3}
                        bg="bg.subtle"
                        borderRadius="md"
                    >
                        <Text color="fg.muted" textAlign="center">
                            Nothing was recorded on {timerange[0].toFormat('cccc, d MMMM')}.
                        </Text>
                        {!isToday && (
                            <Button variant="outline" size="xs" onClick={goToToday}>
                                Go to today
                            </Button>
                        )}
                        <Text color="fg.muted" textStyle="xs">
                            Use “New task” to log time for this day by hand.
                        </Text>
                    </Flex>
                )}
            </ChartWell>
            <ChartWell mt={2} py="6px">
                <Text
                    position="absolute"
                    left={3}
                    top="18px"
                    transform="translateY(-50%)"
                    textStyle="xs"
                    fontWeight="medium"
                    color="fg.muted"
                >
                    Day
                </Text>
                {isLoading && <Loader />}
                <SmallTimelineChart />
            </ChartWell>
            <Box position="relative" h={0}>
                <Popover.Root
                    open={!!selectedTimelineItem}
                    // Dragging the item's edges in the chart happens outside the popover, so only Escape closes it.
                    closeOnInteractOutside={false}
                    onOpenChange={(event) => {
                        if (!event.open) {
                            setSelectedTimelineItem(null);
                        }
                    }}
                >
                    <Popover.Anchor asChild>
                        <Box
                            ref={popoverTriggerRef}
                            position="absolute"
                            top={0}
                            left={anchorX === undefined ? '50%' : `${anchorX}px`}
                            w="1px"
                            h="1px"
                        />
                    </Popover.Anchor>
                    <Popover.Positioner>
                        <Popover.Content p={4} w="min(34rem, calc(100vw - 3rem))" boxShadow="xl">
                            <Popover.Arrow>
                                <Popover.ArrowTip />
                            </Popover.Arrow>
                            <Popover.Body p={0}>
                                <TimelineItemEdit />
                            </Popover.Body>
                        </Popover.Content>
                    </Popover.Positioner>
                </Popover.Root>
            </Box>
        </Box>
    );
});
