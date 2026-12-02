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

// The note is on the line from the `lg` width. Where the range controls share that line and leave it little
// room (the default window), it loses its first word.
const ROOM_FOR_PAUSE_NOTE = '@media (min-width: 992px)';
const ROOM_FOR_WHOLE_NOTE = '@media (min-width: 992px) and (max-width: 1079px), (min-width: 1160px)';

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
    const endsToday = timerange[1].startOf('day') >= DateTime.now().startOf('day');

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
                <Tooltip content={endsToday ? 'No later days recorded' : 'Next day'}>
                    <IconButton
                        onClick={goForwardOneDay}
                        variant="outline"
                        aria-label="Next day"
                        // Nothing is recorded after today, and the date picker does not offer those days either.
                        disabled={endsToday}
                    >
                        <AiOutlineRight />
                    </IconButton>
                </Tooltip>
            </HStack>
            <HStack gap={1.5}>
                {/* The arrow beside the date goes back a day; "Today" is the one day worth a button of its own.
                    It is a command, not a state: with today on show there is nowhere for it to go, and it rests. */}
                <Tooltip
                    content={showsToday ? 'Already showing today' : 'Go to today'}
                    positioning={{ placement: 'bottom' }}
                >
                    <Button onClick={selectToday} variant="outline" disabled={showsToday}>
                        Today
                    </Button>
                </Tooltip>
            </HStack>
            {/* One control, the switch, in both states. A second control beside it said the same thing twice,
                and a button in its place changed shape under the pointer; each was tried and sent back. */}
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
                state the view is in, whoever changed it. "View", because recording goes on. */}
            {showLiveViewButton && !liveView && (
                <Text
                    textStyle="xs"
                    color="fg.muted"
                    whiteSpace="nowrap"
                    // Shown where the line has room for it: not in a narrow window, and not at the widths where
                    // the range controls have just joined this line.
                    css={{ display: 'none', [ROOM_FOR_PAUSE_NOTE]: { display: 'block' } }}
                    role="status"
                >
                    <Box as="span" css={{ display: 'none', [ROOM_FOR_WHOLE_NOTE]: { display: 'inline' } }}>
                        View paused
                    </Box>
                    <Box as="span" css={{ [ROOM_FOR_WHOLE_NOTE]: { display: 'none' } }}>
                        Paused
                    </Box>{' '}
                    at {(pausedAt ?? DateTime.now()).toFormat('HH:mm')}
                </Text>
            )}
        </HStack>
    );
});
