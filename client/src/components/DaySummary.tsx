import { Box, Button, Flex, Grid, Text, useMediaQuery, VStack } from '@chakra-ui/react';
import { useState } from 'react';
import { LuChevronDown, LuChevronUp } from 'react-icons/lu';
import { formatDurationTotal } from '../utils';
import { CardBox } from './CardBox';
import { AppUsageChart } from './PieCharts/AppUsageChart';
import { TaskList, useTaskTotals } from './TaskList';
import { useTitleSearchMatches } from './Timeline/useTitleSearchMatches';
import { SHORT_WINDOW, SHORT_WINDOW_QUERY } from '../theme/theme.utils';
import { ColorSwatch } from './ColorSwatch';

const STORAGE_KEY = 'tockler_day_summary';

/** Tasks named in the folded strip; the rest are counted. */
const TASKS_NAMED = 2;

const readChoice = (): boolean | null => {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        return stored === null ? null : stored === 'expanded';
    } catch {
        return null;
    }
};

interface DaySummaryProps {
    /**
     * The two cards stand one over the other in a column beside the list of items, in a window wide enough for
     * both. They are always open there: the column costs the list no rows.
     */
    rail?: boolean;
    /** In the column, the Tasks card is left out while the list beside it shows the same tasks. */
    hideTasks?: boolean;
}

/**
 * App usage and tasks for the day. In a short window they start as one line, so the list of items below is on the
 * first screen; the choice to expand or collapse is remembered.
 */
export const DaySummary = ({ rail = false, hideTasks = false }: DaySummaryProps) => {
    const [isShortWindow] = useMediaQuery([SHORT_WINDOW_QUERY]);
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

    // One control for both cards, with its label in words: it sits in the first card's header when open.
    const toggleButton = (
        <Button
            variant="ghost"
            h={7}
            px={2}
            flexShrink={0}
            css={{ [SHORT_WINDOW]: { height: '1.5rem' } }}
            aria-expanded={expanded}
            // Open is this control's normal state; it should not look pressed.
            _expanded={{ bg: 'transparent' }}
            // Starts with the visible words, so speech input can name the button as it reads.
            aria-label={expanded ? 'Hide details of app usage and tasks' : 'Show details of app usage and tasks'}
            onClick={toggle}
        >
            {expanded ? 'Hide details' : 'Show details'}
            {expanded ? <LuChevronUp /> : <LuChevronDown />}
        </Button>
    );

    if (rail) {
        return (
            <VStack gap={3} alignItems="stretch">
                <AppUsageChart rail />
                {!hideTasks && (
                    <CardBox
                        title="Tasks"
                        subtitle={keyword ? 'Visible range, matching titles' : 'Visible range'}
                        stackedTitle
                    >
                        <TaskList />
                    </CardBox>
                )}
            </VStack>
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
                css={{ [SHORT_WINDOW]: { paddingBlock: 'var(--chakra-spacing-1)' } }}
            >
                <Flex alignItems="center" gap={5}>
                    {/* The same wording as "Whole day:" in the header, so the two sets of figures are told apart. */}
                    <Text fontWeight="medium" color="fg.muted" whiteSpace="nowrap" flexShrink={0} mr={-2}>
                        Visible range:
                    </Text>
                    <AppUsageChart compact />
                    {/* A rule and its padding keep the two summaries apart at any width. */}
                    <Flex
                        alignItems="baseline"
                        gap={1.5}
                        whiteSpace="nowrap"
                        flexShrink={0}
                        pl={5}
                        borderLeftWidth="1px"
                        borderColor="border"
                    >
                        <Text fontWeight="semibold">Tasks</Text>
                        {/* The same figure as the card's Total when the strip is opened. */}
                        <Text fontVariantNumeric="tabular-nums">
                            {formatDurationTotal(
                                tasksMs,
                                taskTotals.map((task) => task.timeDiffInMs),
                            )}
                        </Text>
                        {/* The tasks by name and colour, as the apps are beside them: the key to the Task lane
                            while the full list is folded away. */}
                        <Flex
                            as="ul"
                            listStyleType="none"
                            alignItems="center"
                            gap={3}
                            ml={1.5}
                            display={{ base: 'none', lg: 'flex' }}
                            aria-label="Tasks in the visible range"
                        >
                            {taskTotals.slice(0, TASKS_NAMED).map((task) => (
                                <Flex as="li" key={task.app} alignItems="center" gap={1.5} minW={0}>
                                    <ColorSwatch color={task.color} />
                                    <Text maxW="7rem" truncate>
                                        {task.app}
                                    </Text>
                                </Flex>
                            ))}
                            {taskTotals.length > TASKS_NAMED && (
                                <Text as="li" color="fg.muted">
                                    +{taskTotals.length - TASKS_NAMED} more
                                </Text>
                            )}
                        </Flex>
                    </Flex>
                    {toggleButton}
                </Flex>
            </Box>
        );
    }

    return (
        <Grid templateColumns={{ base: 'minmax(0, 1fr)', lg: 'minmax(0, 2fr) minmax(0, 1fr)' }} gap={3}>
            <AppUsageChart headerExtra={toggleButton} />
            <CardBox title="Tasks" subtitle={keyword ? 'Visible range, matching titles' : 'Visible range'} h="100%">
                <TaskList />
            </CardBox>
        </Grid>
    );
};
