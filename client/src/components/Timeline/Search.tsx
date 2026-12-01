import { Box, Button, HStack, IconButton, Text } from '@chakra-ui/react';

import { Switch } from '../ui/switch';
import { toaster } from '../ui/toaster';
import { Tooltip } from '../ui/tooltip';
import { OnDatesChangeProps } from '@datepicker-react/hooks';
import { DateTime } from 'luxon';
import { memo, useEffect, useRef, useState } from 'react';
import { AiOutlineLeft, AiOutlineRight } from 'react-icons/ai';
import { Logger } from '../../logger';
import { useStoreActions, useStoreState } from '../../store/easyPeasy';
import { TIMERANGE_MODE_TODAY } from '../../store/mainStore';
import { DateRangeInput } from '../Datepicker';
import { consumeQuietPause } from './liveViewNotice';
import { getTodayTimerange } from './timeline.utils';

const getDayBefore = (d: DateTime) => d.minus({ days: 1 });
const getDayAfter = (d: DateTime) => d.plus({ days: 1 });

export const Search = memo(() => {
    const timerange = useStoreState((state) => state.timerange);
    const timerangeMode = useStoreState((state) => state.timerangeMode);
    const liveView = useStoreState((state) => state.liveView);
    const setLiveView = useStoreActions((actions) => actions.setLiveView);
    const loadTimerange = useStoreActions((actions) => actions.loadTimerange);

    // The Live button shows the state. A notice is only needed when live view changes without the button being
    // pressed (dragging the range or working in the table pauses it), and never for the state at launch.
    const toggledByButtonRef = useRef(false);
    const previousLiveViewRef = useRef(liveView);
    // When following stopped, for the note beside the switch.
    // A view that opens paused (from a search result, or after coming back to the page) was paused just now.
    const [pausedAt, setPausedAt] = useState<DateTime | null>(() => (liveView ? null : DateTime.now()));
    useEffect(() => {
        if (previousLiveViewRef.current === liveView) {
            return;
        }
        previousLiveViewRef.current = liveView;
        setPausedAt(liveView ? null : DateTime.now());
        if (toggledByButtonRef.current) {
            toggledByButtonRef.current = false;
            return;
        }
        if (!liveView && consumeQuietPause()) {
            return;
        }
        if (timerangeMode === TIMERANGE_MODE_TODAY) {
            if (liveView) {
                toaster.create({
                    title: 'Following the current time again',
                    type: 'info',
                    duration: 3000,
                    closable: true,
                });
            } else {
                toaster.create({
                    title: 'No longer following the current time',
                    description: 'The chart stays still while you look around. Recording continues.',
                    type: 'info',
                    duration: 6000,
                    closable: true,
                    action: { label: 'Follow now', onClick: () => setLiveView(true) },
                });
            }
        }
    }, [liveView, timerangeMode, setLiveView]);

    const showLiveViewButton = timerangeMode === TIMERANGE_MODE_TODAY;

    const toggleLiveView = () => {
        const newLiveView = !liveView;
        toggledByButtonRef.current = true;
        setLiveView(newLiveView);

        // Log the user action
        Logger.debug(`User toggled live view to: ${newLiveView ? 'enabled' : 'disabled'}`);
    };

    const handleOnDatesChange = (data: OnDatesChangeProps) => {
        Logger.debug('TIMERANGE:', data);

        const { startDate, endDate } = data;

        if (!startDate || !endDate) {
            console.error('NO startDate or endDate');
            return;
        }
        const newTimerange = [DateTime.fromJSDate(startDate).startOf('day'), DateTime.fromJSDate(endDate).endOf('day')];
        loadTimerange(newTimerange);
    };

    const selectToday = () => {
        loadTimerange(getTodayTimerange());
        setLiveView(true);
    };

    const selectYesterday = () => {
        const beginDate = getDayBefore(DateTime.now().startOf('day'));
        const endDate = getDayBefore(DateTime.now().endOf('day'));
        loadTimerange([beginDate, endDate]);
    };

    const goBackOneDay = () => {
        const beginDate = getDayBefore(timerange[0]);
        const endDate = getDayBefore(timerange[1]);
        loadTimerange([beginDate, endDate]);
    };

    const goForwardOneDay = () => {
        const beginDate = getDayAfter(timerange[0]);
        const endDate = getDayAfter(timerange[1]);
        loadTimerange([beginDate, endDate]);
    };

    const isOneDay = timerange[0].hasSame(timerange[1], 'day');
    const showsToday = isOneDay && timerange[0].hasSame(DateTime.now(), 'day');
    const showsYesterday = isOneDay && timerange[0].hasSame(getDayBefore(DateTime.now()), 'day');

    return (
        <HStack gap={2} flexWrap="wrap" role="group" aria-label="Date">
            <HStack gap={1.5}>
                <Tooltip content="Previous day">
                    <IconButton onClick={goBackOneDay} variant="outline" aria-label="Previous day">
                        <AiOutlineLeft />
                    </IconButton>
                </Tooltip>
                <DateRangeInput
                    startDate={timerange[0].toJSDate()}
                    endDate={timerange[1].toJSDate()}
                    onDatesChange={handleOnDatesChange}
                    maxBookingDate={new Date()}
                />
                <Tooltip content="Next day">
                    <IconButton onClick={goForwardOneDay} variant="outline" aria-label="Next day">
                        <AiOutlineRight />
                    </IconButton>
                </Tooltip>
            </HStack>
            <HStack gap={1.5}>
                {/* In a narrow window the arrow beside the dates does the same. */}
                {/* Like the range presets, the button for the day on show is drawn pressed. */}
                <Button
                    onClick={selectYesterday}
                    variant={showsYesterday ? 'subtle' : 'outline'}
                    aria-pressed={showsYesterday}
                    // Always there in a wide window, so the row of controls is the same on every day.
                    display={{ base: 'none', lg: 'inline-flex' }}
                >
                    Yesterday
                </Button>
                {/* Pressed already says "showing today"; a tooltip there would only cover the chart. */}
                <Tooltip content="Go to today" disabled={showsToday} positioning={{ placement: 'bottom' }}>
                    <Button onClick={selectToday} variant={showsToday ? 'subtle' : 'outline'} aria-pressed={showsToday}>
                        Today
                    </Button>
                </Tooltip>
            </HStack>
            {showLiveViewButton && (
                <Tooltip
                    positioning={{ placement: 'top' }}
                    content={
                        liveView
                            ? 'On: the chart moves with the clock. Recording is not affected. Click to hold the chart still.'
                            : 'Off: the chart stays where it is. Recording continues. Click to follow the current time.'
                    }
                >
                    <Box>
                        <Switch checked={liveView} onChange={toggleLiveView}>
                            Follow now
                        </Switch>
                    </Box>
                </Tooltip>
            )}
            {/* The switch also goes off by itself, when a row is ticked or an item opened: the words say what
                state the view is in, whoever changed it. */}
            {showLiveViewButton && !liveView && (
                <Text
                    textStyle="xs"
                    color="fg.muted"
                    whiteSpace="nowrap"
                    // Only where the row has room for it beside the filter field.
                    display={{ base: 'none', xl: 'block' }}
                    role="status"
                >
                    View paused at {(pausedAt ?? DateTime.now()).toFormat('HH:mm')}
                </Text>
            )}
        </HStack>
    );
});
