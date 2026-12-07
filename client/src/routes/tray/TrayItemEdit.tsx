import { useState, useEffect, useRef } from 'react';
import { ITrackItem } from '../../@types/ITrackItem';
import { Logger } from '../../logger';
import { newTaskColor } from '../../theme/theme.utils';
import { Box, Text } from '@chakra-ui/react';
import { Field, Input } from '@chakra-ui/react';
import { Button } from '@chakra-ui/react';
import { FaPlay } from 'react-icons/fa';
import { HStack } from '@chakra-ui/react';
import { ColorPicker } from '../../components/Timeline/ColorPicker';
import { useWindowFocused } from '../../hooks/windowFocusedHook';

const COLOR_SCOPE_ONLY_THIS = 'ONLY_THIS';
const EMPTY_SELECTED_ITEM = { app: '', title: '', color: newTaskColor() };

interface TrayItemEditProps {
    // The tray starts tasks from a name, description and colour; the page fills in the rest.
    saveTimelineItem: (item: any, colorScope: string) => void;
    /** Tasks worked on before. A task typed again starts with the colour it already has. */
    knownTasks?: Pick<ITrackItem, 'app' | 'color'>[];
    /** Puts the cursor in the name field when the form opens. */
    autoFocus?: boolean;
    /** Called on Escape. Without it the key does nothing here. */
    onCancel?: () => void;
}

export const TrayItemEdit = ({ saveTimelineItem, knownTasks = [], autoFocus, onCancel }: TrayItemEditProps) => {
    const { windowIsActive } = useWindowFocused();
    const [trackItem, setTrackItem] = useState(EMPTY_SELECTED_ITEM);
    // Set by a press of Start without a name; typing a name clears it.
    const [nameMissing, setNameMissing] = useState(false);
    const nameRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (windowIsActive) {
            setTrackItem((oldItem) => ({ ...oldItem, color: newTaskColor(knownTasks.map((task) => task.color)) }));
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
        setNameMissing(false);
    };

    const changeAppTitle = (e) => {
        const { value } = e.target;

        setTrackItem((oldItem) => ({ ...oldItem, title: value }));
    };

    const onSubmit = (event) => {
        event.preventDefault();

        // The button stays enabled, like Send on the Support page: a press says what is missing.
        if (!trackItem.app.trim()) {
            setNameMissing(true);
            nameRef.current?.focus();
            return;
        }

        saveTimelineItem(trackItem, COLOR_SCOPE_ONLY_THIS);
        setTrackItem((oldItem) => ({
            ...oldItem,
            app: '',
            title: '',
            color: newTaskColor(knownTasks.map((task) => task.color)),
        }));
    };

    return (
        <form
            onSubmit={onSubmit}
            onKeyDown={(event) => {
                // The colour picker's menu is inside the form. Escape there closes only the menu.
                const inMenu = event.target instanceof Element && event.target.closest('[role="dialog"]') !== null;
                if (event.key === 'Escape' && onCancel && !inMenu) {
                    event.preventDefault();
                    onCancel();
                }
            }}
            aria-label="Start a task"
            noValidate
        >
            {/* Two rows: the name has the popup's whole width, and the description has what the colour and
                Start leave of the second, so a sentence fits while it is typed. */}
            <Field.Root required invalid={nameMissing}>
                <Field.Label mb={1} textStyle="xs">
                    Task
                    <Field.RequiredIndicator />
                </Field.Label>
                <Input
                    ref={nameRef}
                    autoFocus={autoFocus}
                    value={trackItem.app}
                    placeholder="e.g. Client project"
                    aria-describedby={nameMissing ? 'tray-task-name-error' : undefined}
                    onChange={changeAppName}
                />
            </Field.Root>
            <HStack gap={2} alignItems="flex-end" mt={2}>
                <Field.Root flex="1">
                    <Field.Label mb={1} textStyle="xs">
                        Description
                    </Field.Label>
                    <Input value={trackItem.title} placeholder="Optional" onChange={changeAppTitle} />
                </Field.Root>
                {/* Labelled like the field beside it. */}
                <Box>
                    <Text textStyle="xs" fontWeight="medium" mb={1} aria-hidden>
                        Colour
                    </Text>
                    <ColorPicker color={trackItem.color} onChange={changeColorHandler} label="Task colour" />
                </Box>
                <Button type="submit">
                    <FaPlay size="0.75em" />
                    Start
                </Button>
            </HStack>
            {nameMissing && (
                <Text id="tray-task-name-error" role="alert" color="fg.error" textStyle="xs" mt={1}>
                    Enter a task name to start it.
                </Text>
            )}
        </form>
    );
};
