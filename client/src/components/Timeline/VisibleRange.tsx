import { Box, Button, ButtonGroup, Flex, HStack, IconButton, Input, Text } from '@chakra-ui/react';
import { RxZoomIn, RxZoomOut } from 'react-icons/rx';
import { NativeSelect } from '../ui/native-select';
import { Tooltip } from '../ui/tooltip';
import { DateTime } from 'luxon';
import { memo, useEffect, useState } from 'react';
import { TIME_FORMAT_SHORT } from '../../constants';
import { useStoreState } from '../../store/easyPeasy';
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

export const VisibleRange = memo(() => {
    const timerange = useStoreState((state) => state.timerange);
    const visibleTimerange = useStoreState((state) => state.visibleTimerange);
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
              rangePreset('ALL', 'All day', '00:00 to 24:00', [dayStart, dayEnd], false),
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

    // The preset the visible range matches, if any.
    const activePreset = presets.find(({ id, range }) =>
        range
            ? visibleTimerange[0].hasSame(range[0], 'minute') && visibleTimerange[1].hasSame(range[1], 'minute')
            : id === 'HOUR' && Math.abs(visibleTimerange[1].diff(visibleTimerange[0]).as('hours') - 1) < 0.05,
    )?.id;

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
            <Text textStyle="sm" color="fg.muted" pr={1} whiteSpace="nowrap">
                Visible range
            </Text>
            <HStack gap={1.5}>
                {isMultiDay && (
                    <Text textStyle="sm" whiteSpace="nowrap" aria-hidden>
                        {startDay}
                    </Text>
                )}
                <Input
                    type="time"
                    width="6.5rem"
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
                    width="6.5rem"
                    aria-label={isMultiDay ? `Visible range end, time on ${endDay}` : 'Visible range end'}
                    value={endTime}
                    aria-invalid={isInvertedRange || undefined}
                    onChange={handleTimeChange('end')}
                />
            </HStack>
            {/* In a narrow window the presets are one select, so the row and the status key share a line. */}
            <Box display={{ base: 'block', lg: 'none' }}>
                <NativeSelect
                    w="6.75rem"
                    aria-label="Range preset"
                    value={activePreset ?? ''}
                    onChange={(event) => presets.find(({ id }) => id === event.target.value)?.onClick()}
                >
                    <option value="">Custom</option>
                    {presets.map(({ id, label }) => (
                        <option key={id} value={id}>
                            {label}
                        </option>
                    ))}
                </NativeSelect>
            </Box>
            <ButtonGroup attached variant="outline" display={{ base: 'none', lg: 'inline-flex' }}>
                {presets.map(({ id, label, hint, onClick }) => (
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
            </ButtonGroup>
            <ButtonGroup attached variant="outline" css={{ '& svg': { width: '1rem', height: '1rem' } }}>
                <Tooltip content="Zoom out">
                    <IconButton aria-label="Zoom out" onClick={zoomOut} disabled={!canZoomOut}>
                        <RxZoomOut />
                    </IconButton>
                </Tooltip>
                <Tooltip content="Zoom in">
                    <IconButton aria-label="Zoom in" onClick={zoomIn} disabled={!canZoomIn}>
                        <RxZoomIn />
                    </IconButton>
                </Tooltip>
            </ButtonGroup>
        </Flex>
    );
});
