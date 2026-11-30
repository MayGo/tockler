import { Box, Button, Field, Flex, Heading, IconButton, Input, Text } from '@chakra-ui/react';

import { toaster } from '../ui/toaster';
import { DateTime } from 'luxon';
import randomcolor from 'randomcolor';
import { memo, useEffect, useState } from 'react';
import { AiOutlineClose } from 'react-icons/ai';
import { TIME_FORMAT, TIME_FORMAT_SHORT } from '../../constants';
import { Logger } from '../../logger';
import { ColorPicker } from './ColorPicker';
import { TimelineItemEditDeleteButton } from './TimelineItemEditDeleteButton';

import { HStack, VStack } from '@chakra-ui/react';
import { ITrackItem, SelectedTrackItem } from '../../@types/ITrackItem';
import { TrackItemType } from '../../enum/TrackItemType';
import { changeColorForApp } from '../../services/appSettings.api';
import { deleteByIds, saveTrackItem, updateTrackItemColor } from '../../services/trackItem.api';
import { useStoreActions, useStoreState } from '../../store/easyPeasy';
import { formatDurationInternal, ITEM_TYPES } from '../../utils';
import { NativeSelect } from '../ui/native-select';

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
        const [hours, minutes] = timeStr.split(':').map(Number);
        const oldDate = DateTime.fromJSDate(new Date(state.trackItem?.[attr] || 0));
        const newDate = oldDate.startOf('day').set({ hour: hours, minute: minutes });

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

    const [isSaving, setIsSaving] = useState(false);
    const saveBasedOnColorOptionHandler = async () => {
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
    const durationText = `Duration ${formatDurationInternal(Math.max(trackItem.endDate - trackItem.beginDate, 0))}`;
    const endsInFuture = trackItem.endDate > Date.now() + 60_000;
    const overlapping = readOnly
        ? undefined
        : logItems.find(
              (item) =>
                  item.id !== trackItem.id && item.beginDate < trackItem.endDate && item.endDate > trackItem.beginDate,
          );

    return (
        <Box>
            <Flex alignItems="flex-start" justifyContent="space-between" gap={3} mb={3}>
                <Box>
                    <Heading as="h2" size="md">
                        {heading}
                    </Heading>
                    {readOnly && (
                        <Text color="fg.muted" textStyle="xs" mt={0.5}>
                            Recorded automatically. You can change its colour or delete it.
                        </Text>
                    )}
                </Box>
                <IconButton variant="ghost" size="xs" aria-label="Close" onClick={closeEdit} mr={-1} mt={-1}>
                    <AiOutlineClose />
                </IconButton>
            </Flex>
            <VStack alignItems="stretch" gap={3}>
                {readOnly ? (
                    <Box
                        as="dl"
                        display="grid"
                        gridTemplateColumns="max-content minmax(0, 1fr)"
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
                            value={`${formatTime(trackItem.beginDate, TIME_FORMAT)} – ${formatTime(trackItem.endDate, TIME_FORMAT)} (${durationText})`}
                        />
                    </Box>
                ) : (
                    <>
                        <Flex gap={3} flexWrap="wrap">
                            <Field.Root flex="1 1 12rem">
                                <Field.Label>Task</Field.Label>
                                <Input
                                    value={trackItem.app}
                                    placeholder="For example, Client project"
                                    onChange={changeAppName}
                                />
                            </Field.Root>
                            <Field.Root w="6.5rem" invalid={isInvalidRange}>
                                <Field.Label>Start</Field.Label>
                                <Input
                                    type="time"
                                    value={formatTime(trackItem.beginDate, TIME_FORMAT_SHORT)}
                                    onChange={(e) => changeTime('beginDate')(e.target.value)}
                                />
                            </Field.Root>
                            <Field.Root w="6.5rem" invalid={isInvalidRange}>
                                <Field.Label>End</Field.Label>
                                <Input
                                    type="time"
                                    value={formatTime(trackItem.endDate, TIME_FORMAT_SHORT)}
                                    onChange={(e) => changeTime('endDate')(e.target.value)}
                                />
                            </Field.Root>
                        </Flex>
                        {isInvalidRange ? (
                            <Text color="fg.error" textStyle="xs" role="alert" mt={-1}>
                                The end time must be after the start time.
                            </Text>
                        ) : (
                            <Text color="fg.muted" textStyle="xs" mt={-1}>
                                {durationText}
                                {endsInFuture ? '. The end time is later than now.' : ''}
                                {'. Drag the bar’s edges in the chart to adjust the times.'}
                            </Text>
                        )}
                        {!isInvalidRange && overlapping && (
                            <Text color="fg.muted" textStyle="xs" mt={-2} role="status">
                                Overlaps “{overlapping.app}” ({formatTime(overlapping.beginDate, TIME_FORMAT_SHORT)}–
                                {formatTime(overlapping.endDate, TIME_FORMAT_SHORT)}). Both are kept if you save.
                            </Text>
                        )}
                        <Field.Root>
                            <Field.Label>Description</Field.Label>
                            <Input value={trackItem.title} placeholder="What you worked on" onChange={changeAppTitle} />
                        </Field.Root>
                    </>
                )}
                <Field.Root>
                    <Field.Label>{readOnly ? `Colour of ${trackItem.app}` : 'Colour'}</Field.Label>
                    <HStack flexWrap="wrap">
                        <ColorPicker color={trackItem.color} onChange={changeColorHandler} />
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
                </Field.Root>
            </VStack>

            <Flex gap={2} mt={5} alignItems="center">
                {!isCreating && <TimelineItemEditDeleteButton deleteItem={deleteTimelineItem} />}
                <Box flex={1} />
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
