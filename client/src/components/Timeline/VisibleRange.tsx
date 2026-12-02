import { Box, Button, ButtonGroup, Flex, HStack, IconButton, Input, Menu, Portal, Text } from '@chakra-ui/react';
import { LuCheck, LuChevronDown } from 'react-icons/lu';
import { RxZoomIn, RxZoomOut } from 'react-icons/rx';
import { NativeSelect } from '../ui/native-select';
import { Tooltip } from '../ui/tooltip';
import { DateTime } from 'luxon';
import { memo, useEffect, useState } from 'react';
import { ITrackItem } from '../../@types/ITrackItem';
import { TIME_FORMAT_SHORT } from '../../constants';
import { useStoreActions, useStoreState } from '../../store/easyPeasy';
import { TIMERANGE_MODE_TODAY } from '../../store/mainStore';
import { getCenteredTimerange, getRecordedRange } from './timeline.utils';
import { useSetVisibleRange } from './useSetVisibleRange';

// The chart cannot show less than five minutes.
const MINUTE_MS = 60 * 1000;
const MIN_TIMERANGE_DURATION_MS = 5 * MINUTE_MS;

interface Preset {
    id: string;
    label: string;
    hint: string;
    /** The range the preset shows. Left out for the one preset that depends on where the view is now. */
    range?: [DateTime, DateTime];
    onClick: () => void;
}

const DAY_FORMAT = 'ccc d LLL';
const BUTTONS_WITHOUT_ROOM = '@media (min-width: 1064px) and (max-width: 1279.98px)';

// Presets offered in the "More" menu of a wide window.
const MORE_PRESETS = new Set(['AM', 'PM', 'EVENING', 'HOUR']);
// One outline around a row of options, like the other switches between views.
const JOINED = {
    '& > button': { borderRadius: 0 },
    '& > button:first-of-type': {
        borderStartStartRadius: 'var(--chakra-radii-md)',
        borderEndStartRadius: 'var(--chakra-radii-md)',
    },
    '& > button:last-of-type': {
        borderStartEndRadius: 'var(--chakra-radii-md)',
        borderEndEndRadius: 'var(--chakra-radii-md)',
    },
    '& > button + button': { marginInlineStart: '-1px' },
};
// From this window width the presets fit as buttons on one line with the status key; under it they are a select.
const WIDE_ENOUGH_FOR_BUTTONS = '@media (min-width: 1064px)';
// The length of the range the app opens with, which follows the clock.
const RECENT_HOURS = 2;

/** "08:00 to 18:00" for a range; the last minute of an hour or of the day reads as the hour it leads to. */
const clockSpan = ([start, end]: [DateTime, DateTime]) => {
    const roundedEnd = end.plus({ minutes: 1 }).startOf('minute');
    const endsOnTheHour = end.second === 59 && end.minute === 59;
    const endText = !endsOnTheHour
        ? end.toFormat(TIME_FORMAT_SHORT)
        : roundedEnd.hasSame(start, 'day')
          ? roundedEnd.toFormat(TIME_FORMAT_SHORT)
          : '24:00';
    return `${start.toFormat(TIME_FORMAT_SHORT)} to ${endText}`;
};

export const VisibleRange = memo(() => {
    const timerange = useStoreState((state) => state.timerange);
    const visibleTimerange = useStoreState((state) => state.visibleTimerange);
    const timeItems = useStoreState((state) => state.timeItems);
    const timerangeMode = useStoreState((state) => state.timerangeMode);
    const setLiveView = useStoreActions((actions) => actions.setLiveView);
    const setVisibleTimerange = useStoreActions((actions) => actions.setVisibleTimerange);
    const setVisibleRange = useSetVisibleRange();

    // State for time inputs
    const [startTime, setStartTime] = useState('');
    const [endTime, setEndTime] = useState('');

    // Flag to prevent infinite update loops
    const [updatingFromTimerange, setUpdatingFromTimerange] = useState(false);

    // Update time inputs when visibleTimerange changes
    useEffect(() => {
        if (visibleTimerange && visibleTimerange.length === 2) {
            setUpdatingFromTimerange(true);
            setStartTime(visibleTimerange[0].toFormat(TIME_FORMAT_SHORT));
            setEndTime(visibleTimerange[1].toFormat(TIME_FORMAT_SHORT));
            // Reset the flag after state updates
            setTimeout(() => setUpdatingFromTimerange(false), 0);
        }
    }, [visibleTimerange]);

    // Several days are loaded when the date range is longer than a day. Times alone no longer say which day they
    // belong to, and "AM" or "Evening" has no single meaning, so the fields name their day and the presets change.
    const isMultiDay = !timerange[0].hasSame(timerange[1], 'day');
    const dayStart = timerange[0].startOf('day');
    const dayEnd = timerange[0].endOf('day');

    const show = (range: [DateTime, DateTime], pinsPosition: boolean) => () => setVisibleRange(range, { pinsPosition });

    const rangePreset = (
        id: string,
        label: string,
        hint: string,
        range: [DateTime, DateTime],
        pinsPosition = true,
    ): Preset => ({ id, label, hint, range, onClick: show(range, pinsPosition) });

    const showHour = () => {
        const beginDate = visibleTimerange[0].startOf('hour');
        setVisibleRange([beginDate, beginDate.plus({ hours: 1 })], { pinsPosition: false });
    };

    // "Active hours" are the hours with something in them: a day of office hours drawn across 24 leaves two
    // thirds of the chart empty. "All day" is the whole 24.
    const allItems: ITrackItem[] = Object.values(timeItems).flatMap((items) => items ?? []);
    const wholeDay: [DateTime, DateTime] = [dayStart, dayEnd];
    const recorded = isMultiDay ? null : getRecordedRange(allItems, wholeDay, DateTime.now());
    const recordedIsWholeDay = !recorded || (recorded[0].hasSame(dayStart, 'minute') && recorded[1] >= dayEnd);

    // The range the app opens with: the last two hours, moving with the clock.
    const isToday = timerangeMode === TIMERANGE_MODE_TODAY;
    const visibleHours = visibleTimerange[1].diff(visibleTimerange[0]).as('hours');
    const showRecent = () => {
        const now = DateTime.now();
        setLiveView(true);
        setVisibleTimerange(getCenteredTimerange(timerange, [now.minus({ hours: RECENT_HOURS }), now], now));
    };

    const lastDayStart = timerange[1].startOf('day');
    const presets: Preset[] = isMultiDay
        ? [
              rangePreset(
                  'ALL',
                  'All days',
                  `${timerange[0].toFormat(DAY_FORMAT)} to ${timerange[1].toFormat(DAY_FORMAT)}`,
                  [dayStart, timerange[1].endOf('day')],
                  false,
              ),
              rangePreset('FIRST', 'First day', `${dayStart.toFormat(DAY_FORMAT)}, 00:00 to 24:00`, [dayStart, dayEnd]),
              rangePreset('LAST', 'Last day', `${lastDayStart.toFormat(DAY_FORMAT)}, 00:00 to 24:00`, [
                  lastDayStart,
                  timerange[1].endOf('day'),
              ]),
          ]
        : [
              ...(isToday
                  ? [
                        {
                            id: 'RECENT',
                            label: `Last ${RECENT_HOURS} hours`,
                            hint: `The ${RECENT_HOURS} hours up to now. With Follow now on, the range moves with the clock.`,
                            onClick: showRecent,
                        },
                    ]
                  : []),
              ...(recordedIsWholeDay
                  ? []
                  : [
                        rangePreset(
                            'ACTIVE',
                            'Active hours',
                            `${clockSpan(recorded)}: the hours with anything recorded`,
                            recorded,
                            false,
                        ),
                    ]),
              rangePreset('ALL', 'All day', '00:00 to 24:00', wholeDay, false),
              rangePreset('AM', 'AM', '00:00 to 12:00', [dayStart, dayStart.set({ hour: 12 })]),
              rangePreset('PM', 'PM', '12:00 to 24:00', [dayStart.set({ hour: 12 }), dayEnd]),
              rangePreset('EVENING', 'Evening', '17:00 to 24:00', [dayStart.set({ hour: 17 }), dayEnd]),
              {
                  id: 'HOUR',
                  label: '1 hour',
                  hint: 'One hour, starting at the hour the visible range starts in',
                  onClick: showHour,
              },
          ];

    // The preset the visible range matches, if any. The last two hours stay marked when following stops, for as
    // long as the range still ends at the current time.
    const endsNow = Math.abs(visibleTimerange[1].diffNow().as('seconds')) < 90;
    const showsRecent = isToday && endsNow && Math.abs(visibleHours - RECENT_HOURS) < 0.05;
    const isHours = (hours: number) => Math.abs(visibleHours - hours) < 0.05;
    const activePreset = presets.find(({ id, range }) => {
        if (range) {
            return visibleTimerange[0].hasSame(range[0], 'minute') && visibleTimerange[1].hasSame(range[1], 'minute');
        }
        return id === 'RECENT' ? showsRecent : !showsRecent && isHours(1);
    })?.id;
    // The presets that get a button of their own. The others open from the last segment of the same control,
    // so the row is not a line of eight buttons.
    const mainPresets = presets.filter(({ id }) => !MORE_PRESETS.has(id));
    const morePresets = presets.filter(({ id }) => MORE_PRESETS.has(id));
    const activeMore = morePresets.find(({ id }) => id === activePreset)?.id;
    const activeMoreLabel = morePresets.find(({ id }) => id === activePreset)?.label;

    // Apply the custom time range
    const updateCustomTimeRange = (newStartTime, newEndTime) => {
        if (!newStartTime || !newEndTime) return;

        try {
            const [startHours, startMinutes] = newStartTime.split(':').map(Number);
            const [endHours, endMinutes] = newEndTime.split(':').map(Number);

            if (isNaN(startHours) || isNaN(startMinutes) || isNaN(endHours) || isNaN(endMinutes)) {
                return;
            }

            // With several days loaded, each time stays on the day its field names.
            const beginDate = (isMultiDay ? visibleTimerange[0] : timerange[0]).startOf('day').set({
                hour: startHours,
                minute: startMinutes || 0,
            });

            const endDate = (isMultiDay ? visibleTimerange[1] : timerange[0]).startOf('day').set({
                hour: endHours,
                minute: endMinutes || 0,
            });

            // An end before the start can't be shown; the inputs flag it instead.
            if (endDate <= beginDate) {
                return;
            }

            setVisibleRange([beginDate, endDate], { pinsPosition: true });
        } catch (err) {
            console.error('Error parsing time inputs:', err);
        }
    };

    // Handler for time input changes - directly updates the timerange
    const handleTimeChange = (timeType) => (e) => {
        const timeStr = e.target.value;

        // Don't update if we're currently syncing from timerange changes
        if (updatingFromTimerange) return;

        if (timeType === 'start') {
            setStartTime(timeStr);
            updateCustomTimeRange(timeStr, endTime);
        } else {
            setEndTime(timeStr);
            updateCustomTimeRange(startTime, timeStr);
        }
    };

    // "HH:mm" strings compare correctly as text. Times on different days cannot be the wrong way round.
    const endsOnStartDay = visibleTimerange[0].hasSame(visibleTimerange[1], 'day');
    const isInvertedRange = !!startTime && !!endTime && endsOnStartDay && endTime <= startTime;
    const startDay = visibleTimerange[0].toFormat(DAY_FORMAT);
    const endDay = visibleTimerange[1].toFormat(DAY_FORMAT);

    // Zoom keeps the middle of the range where it is and lands on whole minutes.
    const zoomTo = (durationMs: number) => {
        const [start, end] = visibleTimerange;
        const midpoint = start.toMillis() + end.diff(start).milliseconds / 2;
        const toMinute = (ms: number) => DateTime.fromMillis(Math.round(ms / MINUTE_MS) * MINUTE_MS);
        setVisibleRange([toMinute(midpoint - durationMs / 2), toMinute(midpoint + durationMs / 2)], {
            pinsPosition: false,
        });
    };

    const zoomIn = () => {
        const currentDuration = visibleTimerange[1].diff(visibleTimerange[0]).milliseconds;
        zoomTo(Math.max(currentDuration / 2, MIN_TIMERANGE_DURATION_MS));
    };

    const zoomOut = () => {
        const currentDuration = visibleTimerange[1].diff(visibleTimerange[0]).milliseconds;
        const maxDuration = timerange[1].diff(timerange[0]).milliseconds;
        zoomTo(Math.min(currentDuration * 2, maxDuration));
    };

    const visibleDuration = visibleTimerange[1].diff(visibleTimerange[0]).milliseconds;
    const canZoomIn = visibleDuration > MIN_TIMERANGE_DURATION_MS;
    const canZoomOut = visibleDuration < timerange[1].diff(timerange[0]).milliseconds - 60_000;

    return (
        <Flex alignItems="center" gap={2} flexWrap="wrap" role="group" aria-label="Visible range">
            {/* With the presets as buttons, a window under 1280px has room for the short form only; the fields
                and the group keep the full name for screen readers. */}
            <Text textStyle="sm" color="fg.muted" pr={1} whiteSpace="nowrap" aria-hidden>
                <Box as="span" css={{ [BUTTONS_WITHOUT_ROOM]: { display: 'none' } }}>
                    Visible range
                </Box>
                {/* Several days put a date beside each time field, which leaves no room for the short form either. */}
                {!isMultiDay && (
                    <Box as="span" display="none" css={{ [BUTTONS_WITHOUT_ROOM]: { display: 'inline' } }}>
                        Range
                    </Box>
                )}
            </Text>
            <HStack gap={1.5}>
                {isMultiDay && (
                    <Text textStyle="sm" whiteSpace="nowrap" aria-hidden>
                        {startDay}
                    </Text>
                )}
                <Input
                    type="time"
                    width="5.75rem"
                    aria-label={isMultiDay ? `Visible range start, time on ${startDay}` : 'Visible range start'}
                    value={startTime}
                    aria-invalid={isInvertedRange || undefined}
                    onChange={handleTimeChange('start')}
                />
                <Text color="fg.subtle" aria-hidden>
                    –
                </Text>
                {isMultiDay && (
                    <Text textStyle="sm" whiteSpace="nowrap" aria-hidden>
                        {endDay}
                    </Text>
                )}
                <Input
                    type="time"
                    width="5.75rem"
                    aria-label={isMultiDay ? `Visible range end, time on ${endDay}` : 'Visible range end'}
                    value={endTime}
                    aria-invalid={isInvertedRange || undefined}
                    onChange={handleTimeChange('end')}
                />
            </HStack>
            {/* In a narrow window the presets are one select, so the row and the status key share a line. */}
            <Box css={{ [WIDE_ENOUGH_FOR_BUTTONS]: { display: 'none' } }}>
                <NativeSelect
                    w="8.25rem"
                    aria-label="Range preset"
                    value={activePreset ?? ''}
                    onChange={(event) => presets.find(({ id }) => id === event.target.value)?.onClick()}
                >
                    {!activePreset && <option value="">Custom</option>}
                    {presets.map(({ id, label }) => (
                        <option key={id} value={id}>
                            {label}
                        </option>
                    ))}
                </NativeSelect>
            </Box>
            <ButtonGroup
                variant="outline"
                gap={0}
                display="none"
                css={{ [WIDE_ENOUGH_FOR_BUTTONS]: { display: 'inline-flex' }, ...JOINED }}
            >
                {mainPresets.map(({ id, label, hint, onClick }) => (
                    <Tooltip key={id} content={hint}>
                        <Button
                            onClick={onClick}
                            variant={activePreset === id ? 'subtle' : 'outline'}
                            aria-pressed={activePreset === id}
                            // The chosen option sits above its neighbours so its border is not covered.
                            zIndex={activePreset === id ? 1 : undefined}
                        >
                            {label}
                        </Button>
                    </Tooltip>
                ))}
                {/* The other presets open from the last segment, so every preset is in the one control. When
                    one of them is in effect the segment carries its name and is drawn pressed. */}
                {morePresets.length > 0 && (
                    <Menu.Root positioning={{ placement: 'bottom-end' }}>
                        <Menu.Trigger asChild>
                            <Button
                                variant={activeMore ? 'subtle' : 'outline'}
                                zIndex={activeMore ? 1 : undefined}
                                aria-label={activeMoreLabel ? `More ranges, ${activeMoreLabel} chosen` : 'More ranges'}
                            >
                                {activeMoreLabel ?? 'More'}
                                <LuChevronDown />
                            </Button>
                        </Menu.Trigger>
                        <Portal>
                            <Menu.Positioner>
                                <Menu.Content minW="10rem">
                                    {morePresets.map(({ id, label, hint, onClick }) => (
                                        <Menu.Item key={id} value={id} onSelect={onClick}>
                                            <Box flex="1">{label}</Box>
                                            <Text color="fg.muted" textStyle="xs">
                                                {hint}
                                            </Text>
                                            <Box w="1rem" color="brand.fg" aria-hidden>
                                                {activeMore === id && <LuCheck />}
                                            </Box>
                                        </Menu.Item>
                                    ))}
                                </Menu.Content>
                            </Menu.Positioner>
                        </Portal>
                    </Menu.Root>
                )}
            </ButtonGroup>
            {/* Zooming is the least used way to change the range: quieter than the presets beside it. */}
            <HStack gap={0} css={{ '& svg': { width: '1rem', height: '1rem' } }}>
                <Tooltip content="Zoom out">
                    <IconButton variant="ghost" aria-label="Zoom out" onClick={zoomOut} disabled={!canZoomOut}>
                        <RxZoomOut />
                    </IconButton>
                </Tooltip>
                <Tooltip content="Zoom in">
                    <IconButton variant="ghost" aria-label="Zoom in" onClick={zoomIn} disabled={!canZoomIn}>
                        <RxZoomIn />
                    </IconButton>
                </Tooltip>
            </HStack>
        </Flex>
    );
});
