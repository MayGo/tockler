import { useState, useEffect } from 'react';
import { ITrackItem } from '../../@types/ITrackItem';
import { Logger } from '../../logger';
import { newTaskColor } from '../../theme/theme.utils';
import { Box } from '@chakra-ui/react';
import { Field, Input } from '@chakra-ui/react';
import { Button } from '@chakra-ui/react';
import { FaPlay } from 'react-icons/fa';
import { HStack } from '@chakra-ui/react';
import { ColorPicker } from '../../components/Timeline/ColorPicker';
import { Tooltip } from '../../components/ui/tooltip';
import { useWindowFocused } from '../../hooks/windowFocusedHook';

const COLOR_SCOPE_ONLY_THIS = 'ONLY_THIS';
const EMPTY_SELECTED_ITEM = { app: '', title: '', color: newTaskColor() };

interface TrayItemEditProps {
    // The tray starts tasks from a name, description and colour; the page fills in the rest.
    saveTimelineItem: (item: any, colorScope: string) => void;
    /** Tasks worked on before. A task typed again starts with the colour it already has. */
    knownTasks?: Pick<ITrackItem, 'app' | 'color'>[];
}

export const TrayItemEdit = ({ saveTimelineItem, knownTasks = [] }: TrayItemEditProps) => {
    const { windowIsActive } = useWindowFocused();
    const [trackItem, setTrackItem] = useState(EMPTY_SELECTED_ITEM);

    useEffect(() => {
        if (windowIsActive) {
            setTrackItem((oldItem) => ({ ...oldItem, color: newTaskColor(knownTasks.length) }));
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [windowIsActive]);

    const changeColorHandler = (color) => {
        Logger.debug('Changed color:', color);

        setTrackItem((oldItem) => ({ ...oldItem, color }));
    };

    const changeAppName = (e) => {
        const { value } = e.target;
        const known = knownTasks.find((task) => task.app.toLowerCase() === value.trim().toLowerCase());
        setTrackItem((oldItem) => ({ ...oldItem, app: value, color: known?.color ?? oldItem.color }));
    };

    const changeAppTitle = (e) => {
        const { value } = e.target;

        setTrackItem((oldItem) => ({ ...oldItem, title: value }));
    };

    const onSubmit = (event) => {
        event.preventDefault();

        saveTimelineItem(trackItem, COLOR_SCOPE_ONLY_THIS);
        setTrackItem((oldItem) => ({ ...oldItem, app: '', title: '', color: newTaskColor(knownTasks.length) }));
    };

    const canStart = trackItem.app.trim().length > 0;

    return (
        <form onSubmit={onSubmit} aria-label="Start a task">
            <HStack gap={2} alignItems="flex-end">
                <Field.Root width="30%" required>
                    <Field.Label mb={1} textStyle="xs">
                        Task
                        <Field.RequiredIndicator />
                    </Field.Label>
                    <Input value={trackItem.app} placeholder="Name" onChange={changeAppName} />
                </Field.Root>
                <Field.Root flex="1">
                    <Field.Label mb={1} textStyle="xs">
                        Description
                    </Field.Label>
                    <Input value={trackItem.title} placeholder="Optional" onChange={changeAppTitle} />
                </Field.Root>
                <ColorPicker color={trackItem.color} onChange={changeColorHandler} compact />
                <Tooltip content="Enter a task name first" disabled={canStart}>
                    <Box>
                        <Button type="submit" disabled={!canStart}>
                            <FaPlay size="0.75em" />
                            Start
                        </Button>
                    </Box>
                </Tooltip>
            </HStack>
        </form>
    );
};
