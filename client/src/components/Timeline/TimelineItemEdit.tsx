import { Box, Button, Heading, Input, Text, Separator } from '@chakra-ui/react';

import { toaster } from '../ui/toaster';
import { Tooltip } from '../ui/tooltip';
import { DateTime } from 'luxon';
import randomcolor from 'randomcolor';
import { memo, useEffect, useState } from 'react';
import { AiOutlineClose, AiOutlineSave } from 'react-icons/ai';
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

    return (
        <Box width={600}>
            <VStack alignItems="flex-start" gap={4}>
                <Heading fontSize="xl" pb={2}>
                    {trackItem.id && trackItem.taskName ? ITEM_TYPES[trackItem.taskName] : 'New Task'}
                </Heading>
                <HStack width="100%" gap={4}>
                    <Box flex="2">
                        <Input value={trackItem.app} placeholder="App" onChange={changeAppName} readOnly={readOnly} />
                    </Box>
                    <Box flex="1" maxWidth="120px">
                        <Input
                            type="time"
                            value={DateTime.fromJSDate(new Date(trackItem.beginDate)).toFormat(TIME_FORMAT_SHORT)}
                            onChange={(e) => changeTime('beginDate')(e.target.value)}
                            readOnly={readOnly}
                            aria-invalid={isInvalidRange || undefined}
                            aria-label="Start time"
                        />
                    </Box>
                    <Text fontSize="md">➜</Text>
                    <Box flex="1" maxWidth="120px">
                        <Input
                            type="time"
                            value={DateTime.fromJSDate(new Date(trackItem.endDate)).toFormat(TIME_FORMAT_SHORT)}
                            onChange={(e) => changeTime('endDate')(e.target.value)}
                            readOnly={readOnly}
                            aria-invalid={isInvalidRange || undefined}
                            aria-label="End time"
                        />
                    </Box>
                </HStack>
                {isInvalidRange && (
                    <Text color="red.400" fontSize="sm">
                        End time must be after the start time.
                    </Text>
                )}
                <Box w="100%">
                    <Input value={trackItem.title} placeholder="Title" onChange={changeAppTitle} readOnly={readOnly} />
                </Box>
                <HStack>
                    <Box>
                        <ColorPicker color={trackItem.color} onChange={changeColorHandler} />
                    </Box>
                    {colorChanged && (
                        <Tooltip
                            content="Can also change color for all items or all future items"
                            positioning={{
                                placement: 'left',
                            }}
                        >
                            <NativeSelect value={colorScope} onChange={changeColorScopeHandler}>
                                <option value="ONLY_THIS">This trackItem</option>
                                <option value="NEW_ITEMS">Future items</option>
                                <option value="ALL_ITEMS">All items</option>
                            </NativeSelect>
                        </Tooltip>
                    )}
                </HStack>
            </VStack>

            <Box py={4}>
                <Separator />
            </Box>
            <HStack gap={4}>
                {!isCreating && (
                    <Box>
                        <TimelineItemEditDeleteButton deleteItem={deleteTimelineItem} />
                    </Box>
                )}
                <Box flex={1}></Box>

                <Button variant="outline" onClick={closeEdit}>
                    <AiOutlineClose />
                    Cancel
                </Button>

                <Button onClick={saveBasedOnColorOptionHandler} disabled={isInvalidRange} loading={isSaving}>
                    <AiOutlineSave />
                    {isCreating ? 'Create' : 'Update'}
                </Button>
            </HStack>
        </Box>
    );
});
