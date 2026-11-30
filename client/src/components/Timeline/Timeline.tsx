import { Box, Button, Flex, Popover, Text } from '@chakra-ui/react';
import { DateTime } from 'luxon';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { TrackItemType } from '../../enum/TrackItemType';
import { useStoreActions, useStoreState } from '../../store/easyPeasy';
import { Loader } from './Loader';
import { MainTimelineChart } from './MainTimelineChart';
import { SmallTimelineChart } from './SmallTimelineChart';
import { TimelineItemEdit } from './TimelineItemEdit';
import { getTodayTimerange } from './timeline.utils';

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
    const timeItems = useStoreState((state) => state.timeItems);
    const timerange = useStoreState((state) => state.timerange);

    const loadTimerange = useStoreActions((actions) => actions.loadTimerange);
    const setLiveView = useStoreActions((actions) => actions.setLiveView);
    const isToday = timerange[0].hasSame(DateTime.now(), 'day');
    const goToToday = () => {
        loadTimerange(getTodayTimerange());
        setLiveView(true);
    };

    const statusItems = timeItems[TrackItemType.StatusTrackItem] ?? [];
    const isEmptyDay =
        !isLoading &&
        statusItems.length === 0 &&
        (timeItems[TrackItemType.AppTrackItem] ?? []).length === 0 &&
        (timeItems[TrackItemType.LogTrackItem] ?? []).length === 0;
    // Status colours can be changed by the user, so the key reads them from the day's items.
    const statusKey = STATUS_KEY.map((entry) => ({
        ...entry,
        color: statusItems.find((item) => item.app === entry.app)?.color ?? entry.color,
    }));

    const selectedTimelineItem = useStoreState((state) => state.selectedTimelineItem);
    const setSelectedTimelineItem = useStoreActions((actions) => actions.setSelectedTimelineItem);

    // Horizontal position of the popover anchor; undefined centres it (e.g. "New task", which has no clicked bar).
    const containerRef = useRef<HTMLDivElement>(null);
    const [anchorX, setAnchorX] = useState<number | undefined>(undefined);
    const handleBarClick = useCallback((clientX: number) => {
        const left = containerRef.current?.getBoundingClientRect().left ?? 0;
        setAnchorX(clientX - left);
    }, []);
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
                    </Flex>
                )}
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
            <Flex as="ul" listStyleType="none" gap={4} mt={2} pl={LABEL_GUTTER} aria-label="Status colours">
                {statusKey.map(({ app, label, color }) => (
                    <Flex as="li" key={app} alignItems="center" gap={1.5} textStyle="xs" color="fg.muted">
                        <Box w="8px" h="8px" borderRadius="2px" bg={color} aria-hidden />
                        {label}
                    </Flex>
                ))}
            </Flex>
        </Box>
    );
});
