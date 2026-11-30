import { Box, Button, Field, Flex, Heading, IconButton, Input, Text } from '@chakra-ui/react';

import { toaster } from '../ui/toaster';
import { DateTime } from 'luxon';
import randomcolor from 'randomcolor';
import { memo, useEffect, useState } from 'react';
import { AiOutlineClose } from 'react-icons/ai';
import { TIME_FORMAT_SHORT } from '../../constants';
import { Logger } from '../../logger';
import { ColorPicker } from './ColorPicker';
import { TimelineItemEditDeleteButton } from './TimelineItemEditDeleteButton';

import { HStack, VStack } from '@chakra-ui/react';
import { ITrackItem, SelectedTrackItem } from '../../@types/ITrackItem';
import { TrackItemType } from '../../enum/TrackItemType';
import { changeColorForApp } from '../../services/appSettings.api';
import { deleteByIds, saveTrackItem, updateTrackItemColor } from '../../services/trackItem.api';
import { useStoreActions, useStoreState } from '../../store/easyPeasy';
import { ITEM_TYPES } from '../../utils';
import { NativeSelect } from '../ui/native-select';

type ColorScope = 'ONLY_THIS' | 'NEW_ITEMS' | 'ALL_ITEMS';

const COLOR_SCOPE_ONLY_THIS: ColorScope = 'ONLY_THIS';

export const TimelineItemEdit = memo(() => {
    const selectedTimelineItem = useStoreState((state) => state.selectedTimelineItem);
    const setSelectedTimelineItem = useStoreActions((actions) => actions.setSelectedTimelineItem);
    const fetchTimerange = useStoreActions((actions) => actions.fetchTimerange);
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
    const nameLabel = readOnly ? typeLabel : 'Task';

    return (
        <Box>
            <Flex alignItems="flex-start" justifyContent="space-between" gap={3} mb={3}>
                <Box>
                    <Heading as="h2" size="md">
                        {heading}
                    </Heading>
                    {readOnly && (
                        <Text color="fg.muted" textStyle="xs" mt={0.5}>
                            Recorded automatically. Only the colour can be changed.
                        </Text>
                    )}
                </Box>
                <IconButton variant="ghost" size="xs" aria-label="Close" onClick={closeEdit} mr={-1} mt={-1}>
                    <AiOutlineClose />
                </IconButton>
            </Flex>
            <VStack alignItems="stretch" gap={3}>
                <Flex gap={3} flexWrap="wrap">
                    <Field.Root flex="1 1 12rem">
                        <Field.Label>{nameLabel}</Field.Label>
                        <Input
                            value={trackItem.app}
                            placeholder="For example, Client project"
                            onChange={changeAppName}
                            readOnly={readOnly}
                        />
                    </Field.Root>
                    <Field.Root w="6.5rem" invalid={isInvalidRange}>
                        <Field.Label>Start</Field.Label>
                        <Input
                            type="time"
                            value={DateTime.fromJSDate(new Date(trackItem.beginDate)).toFormat(TIME_FORMAT_SHORT)}
                            onChange={(e) => changeTime('beginDate')(e.target.value)}
                            readOnly={readOnly}
                        />
                    </Field.Root>
                    <Field.Root w="6.5rem" invalid={isInvalidRange}>
                        <Field.Label>End</Field.Label>
                        <Input
                            type="time"
                            value={DateTime.fromJSDate(new Date(trackItem.endDate)).toFormat(TIME_FORMAT_SHORT)}
                            onChange={(e) => changeTime('endDate')(e.target.value)}
                            readOnly={readOnly}
                        />
                    </Field.Root>
                </Flex>
                {isInvalidRange && (
                    <Text color="fg.error" textStyle="xs" role="alert" mt={-1}>
                        The end time must be after the start time.
                    </Text>
                )}
                <Field.Root>
                    <Field.Label>{readOnly ? 'Window title' : 'Description'}</Field.Label>
                    <Input
                        value={trackItem.title}
                        placeholder="What you worked on"
                        onChange={changeAppTitle}
                        readOnly={readOnly}
                    />
                </Field.Root>
                <Field.Root>
                    <Field.Label>Colour</Field.Label>
                    <HStack>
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
                <Button onClick={saveBasedOnColorOptionHandler} disabled={isInvalidRange} loading={isSaving}>
                    {isCreating ? 'Create task' : 'Save'}
                </Button>
            </Flex>
        </Box>
    );
});
