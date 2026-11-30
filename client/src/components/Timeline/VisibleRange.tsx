import { Box, Button, ButtonGroup, Flex, HStack, IconButton, Input, Text } from '@chakra-ui/react';
import { RxZoomIn, RxZoomOut } from 'react-icons/rx';
import { NativeSelect } from '../ui/native-select';
import { Tooltip } from '../ui/tooltip';
import { DateTime } from 'luxon';
import { memo, useEffect, useMemo, useState } from 'react';
import { TIME_FORMAT_SHORT } from '../../constants';
import { useStoreState } from '../../store/easyPeasy';
import { useSetVisibleRange } from './useSetVisibleRange';

// The chart cannot show less than five minutes.
const MINUTE_MS = 60 * 1000;
const MIN_TIMERANGE_DURATION_MS = 5 * MINUTE_MS;

// Range types to identify different visible range options
export enum RangeType {
    ALL_DAY = 'ALL_DAY',
    AM = 'AM',
    PM = 'PM',
    EVENING = 'EVENING',
    HOUR = 'HOUR',
    CUSTOM = 'CUSTOM',
}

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

    // Determine which range type is currently active based on the visible timerange
    const activeRange = useMemo(() => {
        if (!visibleTimerange || visibleTimerange.length !== 2) {
            return null;
        }

        const [start, end] = visibleTimerange;
        const dayStart = timerange[0].startOf('day');
        const dayEnd = timerange[0].endOf('day');
        const noon = dayStart.set({ hour: 12 });
        const evening = dayStart.set({ hour: 17 });

        // Check if it's the whole day
        if (start.hasSame(dayStart, 'minute') && end.hasSame(dayEnd, 'minute')) {
            return RangeType.ALL_DAY;
        }

        // Check if it's AM
        if (start.hasSame(dayStart, 'minute') && end.hasSame(noon, 'minute')) {
            return RangeType.AM;
        }

        // Check if it's PM
        if (start.hasSame(noon, 'minute') && end.hasSame(dayEnd, 'minute')) {
            return RangeType.PM;
        }

        // Check if it's Evening
        if (start.hasSame(evening, 'minute') && end.hasSame(dayEnd, 'minute')) {
            return RangeType.EVENING;
        }

        const diff = end.diff(start);

        // Check if it's an hourly view (one hour duration)
        if (Math.abs(diff.as('hours') - 1) < 0.05) {
            return RangeType.HOUR;
        }

        return RangeType.CUSTOM;
    }, [visibleTimerange, timerange]);

    const showDay = () => {
        const beginDate = timerange[0].startOf('day');
        const endDate = timerange[0].endOf('day');
        setVisibleRange([beginDate, endDate], { pinsPosition: false });
    };

    const showHour = () => {
        const beginDate = visibleTimerange[0].startOf('hour');
        const endDate = beginDate.plus({ hours: 1 });
        setVisibleRange([beginDate, endDate], { pinsPosition: false });
    };

    const showAM = () => {
        const beginDate = timerange[0].startOf('day');
        const endDate = timerange[0].startOf('day').set({ hour: 12 });
        setVisibleRange([beginDate, endDate], { pinsPosition: true });
    };

    const showPM = () => {
        const beginDate = timerange[0].startOf('day').set({ hour: 12 });
        const endDate = timerange[0].endOf('day');
        setVisibleRange([beginDate, endDate], { pinsPosition: true });
    };

    const showEvening = () => {
        const beginDate = timerange[0].startOf('day').set({ hour: 17 });
        const endDate = timerange[0].endOf('day');
        setVisibleRange([beginDate, endDate], { pinsPosition: true });
    };

    // Apply the custom time range
    const updateCustomTimeRange = (newStartTime, newEndTime) => {
        if (!newStartTime || !newEndTime) return;

        try {
            const [startHours, startMinutes] = newStartTime.split(':').map(Number);
            const [endHours, endMinutes] = newEndTime.split(':').map(Number);

            if (isNaN(startHours) || isNaN(startMinutes) || isNaN(endHours) || isNaN(endMinutes)) {
                return;
            }

            const beginDate = timerange[0].startOf('day').set({
                hour: startHours,
                minute: startMinutes || 0,
            });

            const endDate = timerange[0].startOf('day').set({
                hour: endHours,
                minute: endMinutes || 0,
            });

            // Only one day is loaded, so an end before the start can't be shown; the inputs flag it instead.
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

    // "HH:mm" strings compare correctly as text.
    const isInvertedRange = !!startTime && !!endTime && endTime <= startTime;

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

    const presets: { type: RangeType; label: string; hint: string; onClick: () => void }[] = [
        { type: RangeType.ALL_DAY, label: 'All day', hint: '00:00 to 24:00', onClick: showDay },
        { type: RangeType.AM, label: 'AM', hint: '00:00 to 12:00', onClick: showAM },
        { type: RangeType.PM, label: 'PM', hint: '12:00 to 24:00', onClick: showPM },
        { type: RangeType.EVENING, label: 'Evening', hint: '17:00 to 24:00', onClick: showEvening },
        {
            type: RangeType.HOUR,
            label: 'Hour',
            hint: 'One hour from the start of the visible range',
            onClick: showHour,
        },
    ];

    return (
        <Flex alignItems="center" gap={2} flexWrap="wrap" role="group" aria-label="Visible range">
            <Text textStyle="sm" color="fg.muted" pr={1} whiteSpace="nowrap">
                Visible range
            </Text>
            <HStack gap={1.5}>
                <Input
                    type="time"
                    width="6.5rem"
                    aria-label="Visible range start"
                    value={startTime}
                    aria-invalid={isInvertedRange || undefined}
                    onChange={handleTimeChange('start')}
                />
                <Text color="fg.subtle" aria-hidden>
                    –
                </Text>
                <Input
                    type="time"
                    width="6.5rem"
                    aria-label="Visible range end"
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
                    value={activeRange && activeRange !== RangeType.CUSTOM ? activeRange : ''}
                    onChange={(event) => presets.find(({ type }) => type === event.target.value)?.onClick()}
                >
                    <option value="">Custom</option>
                    {presets.map(({ type, label }) => (
                        <option key={type} value={type}>
                            {label}
                        </option>
                    ))}
                </NativeSelect>
            </Box>
            <ButtonGroup attached variant="outline" display={{ base: 'none', lg: 'inline-flex' }}>
                {presets.map(({ type, label, hint, onClick }) => (
                    <Tooltip key={type} content={hint}>
                        <Button
                            onClick={onClick}
                            variant={activeRange === type ? 'subtle' : 'outline'}
                            aria-pressed={activeRange === type}
                            // The chosen option sits above its neighbours so its border is not covered.
                            zIndex={activeRange === type ? 1 : undefined}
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
