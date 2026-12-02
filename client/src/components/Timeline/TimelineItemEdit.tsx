import { Box, Button, Field, Flex, Heading, IconButton, Input, Text } from '@chakra-ui/react';

import { toaster } from '../ui/toaster';
import { DateTime } from 'luxon';
import randomcolor from 'randomcolor';
import { memo, useEffect, useRef, useState } from 'react';
import { AiOutlineClose } from 'react-icons/ai';
import { TIME_FORMAT, TIME_FORMAT_SHORT } from '../../constants';
import { Logger } from '../../logger';
import { ColorPicker } from './ColorPicker';
import { TimelineItemEditDeleteButton } from './TimelineItemEditDeleteButton';

import { HStack } from '@chakra-ui/react';
import { ITrackItem, SelectedTrackItem } from '../../@types/ITrackItem';
import { TrackItemType } from '../../enum/TrackItemType';
import { changeColorForApp } from '../../services/appSettings.api';
import { deleteByIds, saveTrackItem, updateTrackItemColor } from '../../services/trackItem.api';
import { useStoreActions, useStoreState } from '../../store/easyPeasy';
import { clockDuration, formatDurationInternal, ITEM_TYPES } from '../../utils';
import { NativeSelect } from '../ui/native-select';
import { useSetVisibleRange } from './useSetVisibleRange';

// A new task's start is its neighbour's end rounded up to a second; its end is the current minute.
const DRAFT_SNAP_MS = 1500;
const DRAFT_NOW_MS = 90 * 1000;
// What is shown either side of a task when the range is set to show all of it.
const VIEW_MARGIN_MS = 5 * 60 * 1000;

const formatTime = (date: number, format: string) => DateTime.fromMillis(date).toFormat(format);

const ReadOnlyRow = ({ label, value }: { label: string; value: string }) => (
    <>
        <Text as="dt" color="fg.muted">
            {label}
        </Text>
        <Text as="dd" m={0} wordBreak="break-word">
            {value}
        </Text>
    </>
);

const NO_ITEMS: ITrackItem[] = [];

type ColorScope = 'ONLY_THIS' | 'NEW_ITEMS' | 'ALL_ITEMS';

const COLOR_SCOPE_ONLY_THIS: ColorScope = 'ONLY_THIS';

export const TimelineItemEdit = memo(() => {
    const selectedTimelineItem = useStoreState((state) => state.selectedTimelineItem);
    const setSelectedTimelineItem = useStoreActions((actions) => actions.setSelectedTimelineItem);
    const fetchTimerange = useStoreActions((actions) => actions.fetchTimerange);
    const logItems = useStoreState((state) => state.timeItems[TrackItemType.LogTrackItem]) ?? NO_ITEMS;
    const statusItems = useStoreState((state) => state.timeItems[TrackItemType.StatusTrackItem]) ?? NO_ITEMS;
    const visibleTimerange = useStoreState((state) => state.visibleTimerange);
    const setVisibleRange = useSetVisibleRange();
    const showError = (title: string, error: unknown) =>
        toaster.create({
            title,
            description: error instanceof Error ? error.message : String(error),
            type: 'error',
            closable: true,
        });

    const [state, setState] = useState<{
        trackItem: SelectedTrackItem | null;
        colorScope: ColorScope;
    }>({
        trackItem: selectedTimelineItem,
        colorScope: COLOR_SCOPE_ONLY_THIS,
    });

    const { trackItem, colorScope } = state;

    const deleteTimelineItem = async () => {
        const id = trackItem?.id;
        Logger.debug('Delete timeline trackItem', id);

        if (id) {
            try {
                await deleteByIds([id]);
            } catch (error) {
                showError('Could not delete item', error);
                return;
            }
            Logger.debug('Deleted timeline items', id);
            fetchTimerange();
            setSelectedTimelineItem(null);
        } else {
            Logger.error('No ids, not deleting from DB');
        }
    };

    const readOnly = selectedTimelineItem?.taskName !== TrackItemType.LogTrackItem;

    const saveTimelineItem = async () => {
        Logger.debug('Updating color for trackItem', trackItem, colorScope);
        if (!trackItem) {
            Logger.error('No trackItem');
            return;
        }
        try {
            const color = trackItem.color || randomcolor();
            if (colorScope === 'ALL_ITEMS') {
                await changeColorForApp(trackItem.app, color);
                await updateTrackItemColor(trackItem.app, color);
            } else if (colorScope === 'NEW_ITEMS') {
                await changeColorForApp(trackItem.app, color);
                await saveTrackItem(trackItem as ITrackItem);
            } else {
                await saveTrackItem(trackItem as ITrackItem);
            }
        } catch (error) {
            Logger.error('Saving track item failed', error);
            // Keep the editor open so the changes aren't lost.
            showError('Could not save item', error);
            return;
        }

        setSelectedTimelineItem(null);
        fetchTimerange();
    };

    const clearTimelineItem = () => setSelectedTimelineItem(null);

    useEffect(() => {
        Logger.debug('Selected timelineitem changed:', selectedTimelineItem);

        setState({
            trackItem: selectedTimelineItem,
            colorScope: COLOR_SCOPE_ONLY_THIS,
        });
    }, [selectedTimelineItem]);

    const changeColorHandler = (color) => {
        Logger.debug('Changed color:', color);

        setState((oldState) => {
            if (!oldState.trackItem) return oldState;
            return {
                ...oldState,
                trackItem: {
                    ...oldState.trackItem,
                    color,
                } as ITrackItem,
            };
        });
    };

    const changeAppName = (e) => {
        const { value }: { value: string } = e.target;
        Logger.debug('Changed app name:', value);
        setNameMissing(false);

        setState((oldState) => {
            if (!oldState.trackItem) return oldState;
            return {
                ...oldState,
                trackItem: {
                    ...oldState.trackItem,
                    app: value,
                } as ITrackItem,
            };
        });
    };

    const changeTime = (attr) => (timeStr: string) => {
        Logger.debug('Changed app time:', timeStr);
        const [hours, minutes, seconds = 0] = timeStr.split(':').map(Number);
        if (Number.isNaN(hours) || Number.isNaN(minutes)) {
            return;
        }
        const oldDate = DateTime.fromJSDate(new Date(state.trackItem?.[attr] || 0));
        const newDate = oldDate.startOf('day').set({ hour: hours, minute: minutes, second: seconds });

        setState((oldState) => {
            if (!oldState.trackItem) return oldState;
            return {
                ...oldState,
                trackItem: {
                    ...oldState.trackItem,
                    [attr]: newDate.toMillis(),
                } as ITrackItem,
            };
        });
    };

    const changeAppTitle = (e) => {
        const { value } = e.target;
        Logger.debug('Changed app title:', value);

        setState((oldState) => {
            if (!oldState.trackItem) return oldState;
            return {
                ...oldState,
                trackItem: {
                    ...oldState.trackItem,
                    title: value,
                } as ITrackItem,
            };
        });
    };

    const closeEdit = () => {
        Logger.debug('Close TimelineItem');
        clearTimelineItem();
    };

    const changeColorScopeHandler = (e) => {
        const { value } = e.target;
        Logger.debug('Changed color scope:', value);

        setState((oldState) => ({
            ...oldState,
            colorScope: value,
        }));
    };

    // Keyboard focus moves into the editor when it opens.
    const firstFieldRef = useRef<HTMLInputElement>(null);
    const openedKey = selectedTimelineItem
        ? `${selectedTimelineItem.id ?? 'new'}-${selectedTimelineItem.taskName}`
        : null;
    useEffect(() => {
        if (openedKey) {
            firstFieldRef.current?.focus({ preventScroll: true });
        }
    }, [openedKey]);

    const [isSaving, setIsSaving] = useState(false);
    // Set by a press of the save button without a task name; typing a name clears it.
    const [nameMissing, setNameMissing] = useState(false);
    useEffect(() => {
        setNameMissing(false);
    }, [openedKey]);
    const saveBasedOnColorOptionHandler = async () => {
        // The button stays enabled, like Send on the Support page: a press says what is missing.
        if (!readOnly && !state.trackItem?.app.trim()) {
            setNameMissing(true);
            firstFieldRef.current?.focus();
            return;
        }
        setIsSaving(true);
        try {
            await saveTimelineItem();
        } finally {
            setIsSaving(false);
        }
    };

    if (!selectedTimelineItem || !trackItem) {
        Logger.debug('No trackItem');
        return null;
    }

    const colorChanged = selectedTimelineItem.color !== trackItem.color;
    const isCreating = !selectedTimelineItem.id;
    const isInvalidRange = !readOnly && trackItem.endDate <= trackItem.beginDate;
    const typeLabel = (trackItem.taskName && ITEM_TYPES[trackItem.taskName]) || 'Task';

    const heading = isCreating ? 'New task' : readOnly ? `${typeLabel} item` : 'Edit task';
    const durationText = `Duration ${formatDurationInternal(clockDuration(trackItem.beginDate, trackItem.endDate))}`;
    const endsInFuture = trackItem.endDate > Date.now() + 60_000;
    // A bar cut off by the range has no handle on that side: say so, and offer the range that shows all of it.
    const startsBeforeView = trackItem.beginDate < visibleTimerange[0].toMillis();
    const endsAfterView = trackItem.endDate > visibleTimerange[1].toMillis();
    const edgeOutOfView =
        startsBeforeView && endsAfterView
            ? 'The task starts before the visible range and ends after it.'
            : startsBeforeView
              ? 'The task starts before the visible range.'
              : endsAfterView
                ? 'The task ends after the visible range.'
                : null;
    // What a new task's times were taken from, in the words of what is on screen.
    const startsAtTaskEnd = logItems.some((item) => Math.abs(trackItem.beginDate - item.endDate) < DRAFT_SNAP_MS);
    const endsNow = Math.abs(trackItem.endDate - Date.now()) < DRAFT_NOW_MS;
    const draftOrigin = `It starts ${startsAtTaskEnd ? 'where the last task in view ended' : 'where the visible range starts'} and runs to ${endsNow ? 'now' : 'the end of the visible range'}.`;
    const showWholeTask = () => {
        setVisibleRange(
            [
                DateTime.fromMillis(trackItem.beginDate - VIEW_MARGIN_MS),
                DateTime.fromMillis(trackItem.endDate + VIEW_MARGIN_MS),
            ],
            { pinsPosition: true },
        );
    };
    // A task may be logged for a time when Tockler was not running; the chart shows that in another lane, so the
    // panel says it beside the times it concerns.
    const nothingRecorded =
        !readOnly &&
        !isInvalidRange &&
        !endsInFuture &&
        !statusItems.some((item) => item.beginDate < trackItem.endDate && item.endDate > trackItem.beginDate);
    const overlapping = readOnly
        ? undefined
        : logItems.find(
              (item) =>
                  item.id !== trackItem.id && item.beginDate < trackItem.endDate && item.endDate > trackItem.beginDate,
          );

    // Times recorded to the second are shown and edited to the second, so the duration always adds up.
    const hasSeconds = (date: number) => DateTime.fromMillis(date).second !== 0;
    const showSeconds = hasSeconds(trackItem.beginDate) || hasSeconds(trackItem.endDate);
    const timeFormat = showSeconds ? TIME_FORMAT : TIME_FORMAT_SHORT;
    const timeProps = { type: 'time', step: showSeconds ? 1 : 60 } as const;
    // One width with and without seconds, so the fields sit in the same place in both forms.
    const timeWidth = '8rem';

    const colourControls = (
        <HStack flexWrap="wrap">
            <ColorPicker
                color={trackItem.color}
                onChange={changeColorHandler}
                label={readOnly ? `Colour of ${trackItem.app}` : 'Colour'}
            />
            {colorChanged && (
                <NativeSelect
                    value={colorScope}
                    onChange={changeColorScopeHandler}
                    aria-label="Apply the new colour to"
                    w="15rem"
                >
                    <option value="ONLY_THIS">Apply to this item only</option>
                    <option value="NEW_ITEMS">Apply to this and future items</option>
                    <option value="ALL_ITEMS">Apply to all items of “{trackItem.app}”</option>
                </NativeSelect>
            )}
        </HStack>
    );
    const colourField = (
        <Field.Root w="auto">
            <Field.Label>Colour</Field.Label>
            {colourControls}
        </Field.Root>
    );

    return (
        <Box>
            <Flex alignItems="center" justifyContent="space-between" gap={3} mb={3}>
                <Flex alignItems="baseline" gap={2} flexWrap="wrap">
                    <Heading as="h2" size="md">
                        {heading}
                    </Heading>
                    {readOnly && (
                        <Text color="fg.muted" textStyle="xs">
                            Recorded automatically. You can change its colour or delete it.
                        </Text>
                    )}
                </Flex>
                <IconButton variant="ghost" size="xs" aria-label="Close editor" onClick={closeEdit}>
                    <AiOutlineClose />
                </IconButton>
            </Flex>
            {readOnly ? (
                <Box
                    as="dl"
                    display="grid"
                    gridTemplateColumns="max-content minmax(0, 1fr)"
                    alignItems="center"
                    columnGap={4}
                    rowGap={1.5}
                    m={0}
                >
                    <ReadOnlyRow label={typeLabel} value={trackItem.app} />
                    {trackItem.title && trackItem.title !== trackItem.app && (
                        <ReadOnlyRow label="Window title" value={trackItem.title} />
                    )}
                    {trackItem.url && <ReadOnlyRow label="URL" value={trackItem.url} />}
                    <ReadOnlyRow
                        label="Time"
                        value={`${formatTime(trackItem.beginDate, TIME_FORMAT)}–${formatTime(trackItem.endDate, TIME_FORMAT)} (${durationText})`}
                    />
                    {/* The one thing that can be changed is a row of the same list, under the others. */}
                    <Text as="dt" color="fg.muted">
                        Colour
                    </Text>
                    <Box as="dd" m={0}>
                        {colourControls}
                    </Box>
                </Box>
            ) : (
                <>
                    <Flex gap={3} flexWrap="wrap" alignItems="flex-start">
                        <Field.Root flex="1 1 11rem" required invalid={nameMissing}>
                            <Field.Label>
                                Task
                                <Field.RequiredIndicator />
                            </Field.Label>
                            <Input
                                ref={firstFieldRef}
                                value={trackItem.app}
                                placeholder="e.g. Client project"
                                onChange={changeAppName}
                            />
                            <Field.ErrorText>Enter a task name.</Field.ErrorText>
                        </Field.Root>
                        <Field.Root flex="2 1 14rem">
                            <Field.Label>Description</Field.Label>
                            <Input value={trackItem.title} placeholder="What you worked on" onChange={changeAppTitle} />
                        </Field.Root>
                        <Field.Root w={timeWidth} invalid={isInvalidRange}>
                            <Field.Label>Start</Field.Label>
                            <Input
                                {...timeProps}
                                value={formatTime(trackItem.beginDate, timeFormat)}
                                onChange={(e) => changeTime('beginDate')(e.target.value)}
                            />
                        </Field.Root>
                        <Field.Root w={timeWidth} invalid={isInvalidRange}>
                            <Field.Label>End</Field.Label>
                            <Input
                                {...timeProps}
                                value={formatTime(trackItem.endDate, timeFormat)}
                                onChange={(e) => changeTime('endDate')(e.target.value)}
                            />
                        </Field.Root>
                        {colourField}
                    </Flex>
                    {isInvalidRange ? (
                        <Text color="fg.error" textStyle="xs" role="alert" mt={2}>
                            The end time must be after the start time.
                        </Text>
                    ) : (
                        <Text color="fg.muted" textStyle="xs" mt={2}>
                            {durationText}
                            {endsInFuture ? '. The end time is later than now.' : ''}
                            {/* Where a new task's times come from, so the filled-in fields are not a riddle. */}
                            {isCreating
                                ? `. ${draftOrigin} Change the times here, or drag the bar’s edges in the chart.`
                                : edgeOutOfView
                                  ? `. ${edgeOutOfView} Change the times in the fields here.`
                                  : '. Drag the bar’s edges in the chart to adjust the times.'}
                            {/* After the sentences, not inside one. */}
                            {!isCreating && edgeOutOfView && (
                                <Button variant="outline" size="sm" ml={2} color="fg" onClick={showWholeTask}>
                                    Show the whole task
                                </Button>
                            )}
                            {overlapping &&
                                ` Overlaps “${overlapping.app}” (${formatTime(overlapping.beginDate, TIME_FORMAT_SHORT)}–${formatTime(overlapping.endDate, TIME_FORMAT_SHORT)}); both are kept if you save.`}
                            {/* On a line of its own, after the line that says where the times came from: a note,
                                not a warning about a range the form picked itself. */}
                            {nothingRecorded && (
                                <Box as="span" display="block" mt={0.5}>
                                    No activity was recorded during these times.
                                </Box>
                            )}
                        </Text>
                    )}
                </>
            )}

            <Flex gap={2} mt={4} alignItems="center">
                {!isCreating && <TimelineItemEditDeleteButton deleteItem={deleteTimelineItem} />}
                <Box flex={1} />
                {readOnly && !colorChanged && (
                    <Text color="fg.muted" textStyle="xs">
                        Choose another colour to save it.
                    </Text>
                )}
                <Button variant="outline" onClick={closeEdit}>
                    Cancel
                </Button>
                <Button
                    onClick={saveBasedOnColorOptionHandler}
                    disabled={isInvalidRange || (readOnly && !colorChanged)}
                    loading={isSaving}
                >
                    {isCreating ? 'Create task' : readOnly ? 'Save colour' : 'Save'}
                </Button>
            </Flex>
        </Box>
    );
});
