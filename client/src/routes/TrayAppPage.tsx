import { Box, Button, Flex, Separator, Text } from '@chakra-ui/react';
import { LuChevronDown, LuChevronUp, LuPlus, LuX } from 'react-icons/lu';
import { memo, useEffect, useRef, useState } from 'react';
import { ITrackItem } from '../@types/ITrackItem';
import { LoadingLine } from '../components/LoadingLine';
import { OnlineChart, OnlineSummary } from '../components/TrayLayout/OnlineChart';
import { LIST_SCROLLBAR, LIST_SCROLLBAR_WIDTH_PX, useIsScrolling } from '../components/TrayList/listScrollbar';
import { AggregatedTrackItem, TrayList } from '../components/TrayList/TrayList';
import { useTrayData } from '../hooks/useTrayData';
import { useWindowFocused } from '../hooks/windowFocusedHook';
import { Logger } from '../logger';
import { startNewLogItem, stopRunningLogItem } from '../services/trackItem.api';
import { TrayItemEdit } from './tray/TrayItemEdit';

const EMPTY_ARRAY = [];
const DIAL_STORAGE_KEY = 'tockler_tray_dial';
const NEW_TASK_FORM_ID = 'tray-new-task';

const TrayAppPageTemp = () => {
    const { isLoading, statusItems, logItems, refreshData, runningLogItem, setRunningLogItem } = useTrayData();
    const { windowIsActive } = useWindowFocused();
    const { isScrolling, onScroll } = useIsScrolling();

    // The popup opens on the task list with the day's two figures on one line. The dial is one click away,
    // and the choice is remembered.
    const [showDial, setShowDial] = useState(() => localStorage.getItem(DIAL_STORAGE_KEY) === 'shown');
    const toggleDial = () => {
        setShowDial((shown) => {
            localStorage.setItem(DIAL_STORAGE_KEY, shown ? 'hidden' : 'shown');
            return !shown;
        });
    };

    // The form for a new task opens from a button above the list: most starts are a press on a recent task's
    // row, and the closed form leaves that list room under the dial. With no tasks yet the form is all there is
    // to do, so it is open and has no button.
    const [formOpen, setFormOpen] = useState(false);
    const noTasks = logItems?.length === 0;
    const showForm = formOpen || noTasks;
    const newTaskButtonRef = useRef<HTMLButtonElement>(null);
    const closeForm = () => {
        setFormOpen(false);
        // The button stays where it was, so focus goes back to it rather than to the page.
        newTaskButtonRef.current?.focus();
    };

    // Refresh data when window becomes active
    useEffect(() => {
        if (windowIsActive) {
            Logger.debug('Window active, refreshing data');
            void refreshData();
        }
        // Intentionally omitting refreshData from dependencies as it would cause a refresh loop
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [windowIsActive]);

    function startNewLogItemEvent(trackItem: ITrackItem) {
        void startNewLogItem(trackItem);
        void refreshData();
    }

    function stopRunningLogItemEvent() {
        if (runningLogItem) {
            setRunningLogItem(undefined);
            stopRunningLogItem(runningLogItem.id);
        } else {
            Logger.error('No running log trackItem to stop');
        }
    }

    return (
        <>
            <Box position="relative" overflow="hidden" width="100%" height="2px">
                {isLoading && <LoadingLine />}
            </Box>

            <Box px={4} pt={2} pb={2} position="relative">
                <Flex alignItems="center" justifyContent="space-between" gap={2} minH={6}>
                    <Button
                        variant="ghost"
                        size="xs"
                        ml={-2}
                        position={showDial ? 'absolute' : 'static'}
                        left={5}
                        top={2}
                        zIndex={1}
                        aria-expanded={showDial}
                        _expanded={{ bg: 'transparent' }}
                        onClick={toggleDial}
                    >
                        {showDial ? <LuChevronUp /> : <LuChevronDown />}
                        {showDial ? 'Hide dial' : 'Show dial'}
                    </Button>
                    {!showDial && <OnlineSummary items={statusItems || EMPTY_ARRAY} />}
                </Flex>
                {showDial && <OnlineChart items={statusItems || EMPTY_ARRAY} />}
            </Box>
            <Separator borderColor="border" />
            {/* Only the list scrolls: the button and form to start a task stay in reach however far down it is. */}
            <Box px={4} pt={showForm ? 3 : 2} pb={showForm ? 3 : 1}>
                {!noTasks && (
                    <Flex alignItems="center" justifyContent="space-between" gap={2} minH={8}>
                        {/* With the form open the line below it sets the list apart, so the heading names the form. */}
                        <Text as="h2" textStyle="xs" fontWeight="medium" color="fg.muted">
                            {formOpen ? 'New task' : 'Recent tasks'}
                        </Text>
                        <Button
                            ref={newTaskButtonRef}
                            variant="outline"
                            size="xs"
                            aria-expanded={formOpen}
                            aria-controls={formOpen ? NEW_TASK_FORM_ID : undefined}
                            onClick={() => (formOpen ? closeForm() : setFormOpen(true))}
                        >
                            {formOpen ? <LuX /> : <LuPlus />}
                            {formOpen ? 'Cancel' : 'New task'}
                        </Button>
                    </Flex>
                )}
                {showForm && (
                    <Box id={NEW_TASK_FORM_ID} mt={noTasks ? 0 : 2}>
                        <TrayItemEdit
                            knownTasks={logItems}
                            autoFocus={formOpen}
                            onCancel={noTasks ? undefined : closeForm}
                            saveTimelineItem={(trackItem: ITrackItem) => {
                                void startNewLogItem(trackItem);
                                void refreshData();
                                closeForm();
                            }}
                        />
                    </Box>
                )}
            </Box>
            {/* An open form is a step apart from the list: a line keeps its last field from reading as a row. */}
            {showForm && <Separator borderColor="border" />}
            <Box position="relative" flex="1" minH={0}>
                <Box
                    h="100%"
                    overflowY="auto"
                    onScroll={onScroll}
                    data-scrolling={isScrolling || undefined}
                    css={LIST_SCROLLBAR}
                >
                    <TrayList
                        lastLogItems={(logItems ?? EMPTY_ARRAY) as AggregatedTrackItem[]}
                        runningLogItem={runningLogItem}
                        stopRunningLogItem={stopRunningLogItemEvent}
                        startNewLogItem={startNewLogItemEvent}
                    />
                </Box>
                {/* The list fades out at the window's edge, where a row cut in half read as a fault. */}
                <Box
                    position="absolute"
                    left={0}
                    // Not over the scrollbar: its thumb keeps a clean end at the bottom of the list.
                    right={`${LIST_SCROLLBAR_WIDTH_PX}px`}
                    bottom={0}
                    h="28px"
                    pointerEvents="none"
                    bgGradient="to-b"
                    gradientFrom="transparent"
                    gradientTo="bg"
                    aria-hidden
                />
            </Box>
        </>
    );
};

export const TrayAppPage = memo(TrayAppPageTemp);
