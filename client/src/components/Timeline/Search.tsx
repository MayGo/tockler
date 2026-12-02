import { Box, Button, HStack, IconButton, VisuallyHidden } from '@chakra-ui/react';

import { Switch } from '../ui/switch';
import { toaster } from '../ui/toaster';
import { Tooltip } from '../ui/tooltip';
import { OnDatesChangeProps } from '@datepicker-react/hooks';
import { DateTime } from 'luxon';
import { memo, useEffect, useRef, useState } from 'react';
import { AiOutlineLeft, AiOutlineRight } from 'react-icons/ai';
import { LuPause } from 'react-icons/lu';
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

    // The switch and the button take each other's place; focus follows, so a keyboard press is not left on nothing.
    const liveControlRef = useRef<HTMLDivElement>(null);
    const refocusLiveControlRef = useRef(false);
    useEffect(() => {
        if (refocusLiveControlRef.current) {
            refocusLiveControlRef.current = false;
            liveControlRef.current?.querySelector<HTMLElement>('input, button')?.focus();
        }
    }, [liveView]);

    const toggleLiveView = () => {
        const newLiveView = !liveView;
        toggledByButtonRef.current = true;
        refocusLiveControlRef.current = liveControlRef.current?.contains(document.activeElement) ?? false;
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
            {/* One control for one job. While the chart follows the clock it is a switch; once it stops, by the
                switch or by itself (a row ticked, an item opened), the switch gives way to a button that says
                since when and is the way back. */}
            {showLiveViewButton && (
                <Box ref={liveControlRef} display="inline-flex" alignItems="center">
                    {liveView ? (
                        <Tooltip
                            positioning={{ placement: 'top' }}
                            content="The chart moves with the clock. Recording is not affected. Click to hold the chart still."
                        >
                            <Box>
                                <Switch checked onChange={toggleLiveView}>
                                    Follow now
                                </Switch>
                            </Box>
                        </Tooltip>
                    ) : (
                        // The browser's own hint: the button appears under the pointer that paused the view, and
                        // a card would open at once, over the day's title.
                        <Button
                            variant="outline"
                            onClick={toggleLiveView}
                            title="The chart stays where it is while you look around. Recording continues. Click to follow the current time again."
                        >
                            <LuPause />
                            {/* "Paused" is the chart's view; the hint says recording goes on. */}
                            Paused at {(pausedAt ?? DateTime.now()).toFormat('HH:mm')} · Resume
                        </Button>
                    )}
                </Box>
            )}
            {/* For screen readers, when the view stops without the control being pressed. */}
            {showLiveViewButton && !liveView && (
                <VisuallyHidden role="status">
                    View paused at {(pausedAt ?? DateTime.now()).toFormat('HH:mm')}. Recording continues.
                </VisuallyHidden>
            )}
        </HStack>
    );
});
