import { Box, Flex, Grid, IconButton, Text, useMediaQuery } from '@chakra-ui/react';
import { useState } from 'react';
import { LuChevronDown, LuChevronUp } from 'react-icons/lu';
import { formatDurationCompact } from '../utils';
import { CardBox } from './CardBox';
import { AppUsageChart } from './PieCharts/AppUsageChart';
import { TaskList, useTaskTotals } from './TaskList';
import { useTitleSearchMatches } from './Timeline/useTitleSearchMatches';
import { Tooltip } from './ui/tooltip';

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
    const { keyword } = useTitleSearchMatches();

    const toggle = () => {
        const next = !expanded;
        setChoice(next);
        try {
            localStorage.setItem(STORAGE_KEY, next ? 'expanded' : 'collapsed');
        } catch {
            // The preference just lasts for this session.
        }
    };

    const toggleButton = (
        <Tooltip content={expanded ? 'Collapse to one line' : 'Show app usage and tasks in full'}>
            <IconButton
                variant="ghost"
                size="xs"
                aria-expanded={expanded}
                aria-label={expanded ? 'Collapse the summary' : 'Expand the summary'}
                onClick={toggle}
            >
                {expanded ? <LuChevronUp /> : <LuChevronDown />}
            </IconButton>
        </Tooltip>
    );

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
                py={2}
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
        <Grid templateColumns={{ base: 'minmax(0, 1fr)', lg: 'minmax(0, 2fr) minmax(0, 1fr)' }} gap={4}>
            <AppUsageChart />
            <CardBox
                title="Tasks"
                subtitle={keyword ? 'Visible range, matching titles' : 'Visible range'}
                extra={toggleButton}
                h="100%"
            >
                <TaskList />
            </CardBox>
        </Grid>
    );
};
