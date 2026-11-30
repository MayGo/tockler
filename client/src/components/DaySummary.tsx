import { Box, Button, Flex, Grid, Text, useMediaQuery } from '@chakra-ui/react';
import { useState } from 'react';
import { LuChevronDown, LuChevronUp } from 'react-icons/lu';
import { formatDurationCompact } from '../utils';
import { CardBox } from './CardBox';
import { AppUsageChart } from './PieCharts/AppUsageChart';
import { useStoreState } from '../store/easyPeasy';
import { TaskList, useTaskTotals } from './TaskList';
import { filterItems } from './Timeline/timeline.utils';
import { useTitleSearchMatches } from './Timeline/useTitleSearchMatches';

const STORAGE_KEY = 'tockler_day_summary';

const readChoice = (): boolean | null => {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        return stored === null ? null : stored === 'expanded';
    } catch {
        return null;
    }
};

/**
 * App usage and tasks for the day. In a short window they start as one line, so the list of items below is on the
 * first screen; the choice to expand or collapse is remembered.
 */
export const DaySummary = () => {
    const [isShortWindow] = useMediaQuery(['(max-height: 820px)']);
    const [choice, setChoice] = useState<boolean | null>(readChoice);
    const expanded = choice ?? !isShortWindow;
    const taskTotals = useTaskTotals();
    const { keyword, matchedItems } = useTitleSearchMatches();
    const visibleTimerange = useStoreState((state) => state.visibleTimerange);
    const matchesInView = filterItems(matchedItems, visibleTimerange).length;

    const toggle = () => {
        const next = !expanded;
        setChoice(next);
        try {
            localStorage.setItem(STORAGE_KEY, next ? 'expanded' : 'collapsed');
        } catch {
            // The preference just lasts for this session.
        }
    };

    // One control for both cards, with its label in words: it sits in the first card's header when open.
    const toggleButton = (
        <Button
            variant="ghost"
            size="xs"
            h={7}
            flexShrink={0}
            aria-expanded={expanded}
            // Open is this control's normal state; it should not look pressed.
            _expanded={{ bg: 'transparent' }}
            aria-label={expanded ? 'Collapse app usage and tasks to one line' : 'Show app usage and tasks in full'}
            onClick={toggle}
        >
            {expanded ? 'Collapse' : 'Details'}
            {expanded ? <LuChevronUp /> : <LuChevronDown />}
        </Button>
    );

    // A filter that matches nothing here says so once, not in each card.
    if (keyword && taskTotals.length === 0 && matchesInView === 0) {
        return (
            <Box
                as="section"
                aria-label="App usage and tasks"
                borderWidth="1px"
                borderColor="border"
                borderRadius="lg"
                bg="bg"
                px={4}
                py={2}
                color="fg.muted"
            >
                Nothing in the visible range matches “{keyword}”.
            </Box>
        );
    }

    if (!expanded) {
        const tasksMs = taskTotals.reduce((total, task) => total + task.timeDiffInMs, 0);
        return (
            <Box
                as="section"
                aria-label="App usage and tasks"
                borderWidth="1px"
                borderColor="border"
                borderRadius="lg"
                bg="bg"
                px={4}
                py={1.5}
            >
                <Flex alignItems="center" gap={5}>
                    <AppUsageChart compact />
                    <Flex alignItems="baseline" gap={1.5} whiteSpace="nowrap" flexShrink={0}>
                        <Text fontWeight="semibold">Tasks</Text>
                        <Text fontVariantNumeric="tabular-nums">{formatDurationCompact(tasksMs)}</Text>
                        <Text color="fg.muted" textStyle="xs">
                            {taskTotals.length === 1 ? '1 task' : `${taskTotals.length} tasks`}
                        </Text>
                    </Flex>
                    {toggleButton}
                </Flex>
            </Box>
        );
    }

    return (
        <Grid
            templateColumns={{ base: 'minmax(0, 1fr)', lg: 'minmax(0, 2fr) minmax(0, 1fr)' }}
            gap={3}
            // Each card is as tall as its own content.
            alignItems="start"
        >
            <AppUsageChart headerExtra={toggleButton} />
            <CardBox title="Tasks" subtitle={keyword ? 'Visible range, matching titles' : 'Visible range'}>
                <TaskList />
            </CardBox>
        </Grid>
    );
};
