import { Box, Button, Flex, Grid, Heading, Text } from '@chakra-ui/react';
import { useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { TrackItemType } from '../../enum/TrackItemType';
import { Logger } from '../../logger';
import { groupItems, ItemGroup } from '../../services/trackItem.api';
import { SummaryContext } from '../../SummaryContext';
import { CALENDAR_MODE } from '../../SummaryContext.util';
import { formatDurationCompact } from '../../utils';
import { themedColor } from '../../color.util';
import { AppIcon } from '../AppIcon';
import { ColorSwatch } from '../ColorSwatch';
import { useColorMode } from '../ui/color-mode';
import { RestoreSearchState } from '../SearchResults/searchReturn';
import { RowChevron, ShowItemsName } from '../SearchResults/ShowItemsRow';
import { SHOW_ITEMS_ROW } from '../SearchResults/showItemsRowStyle';

/** Rows shown per list. The rest is one search away. */
const TOP_COUNT = 6;
/** Enough groups to add up the period's total; a period rarely has more apps than this. */
const GROUP_LIMIT = 500;

const formatShare = (share: number) => (share > 0 && share < 0.01 ? '<1%' : `${Math.round(share * 100)}%`);

interface TopListProps {
    title: string;
    /** The plural noun for the rows, as in "4 more apps". */
    noun: string;
    emptyText: string;
    taskName: TrackItemType;
    groups: ItemGroup[];
    onSearch: (taskName: TrackItemType, text: string) => void;
    /** Opens the whole ranking in Search, grouped the same way. */
    onShowAll: (taskName: TrackItemType) => void;
}

const TopList = ({ title, noun, emptyText, taskName, groups, onSearch, onShowAll }: TopListProps) => {
    const total = groups.reduce((sum, group) => sum + group.duration, 0);
    const isDark = useColorMode().colorMode === 'dark';
    const shown = groups.slice(0, TOP_COUNT);
    const hidden = groups.length - shown.length;

    return (
        <Box as="section" aria-label={title} minW={0}>
            <Flex alignItems="baseline" justifyContent="space-between" gap={3} mb={2}>
                <Heading as="h2" size="md">
                    {title}
                </Heading>
                {total > 0 && (
                    <Text textStyle="xs" color="fg.muted" whiteSpace="nowrap">
                        {formatDurationCompact(total)} in total
                    </Text>
                )}
            </Flex>
            {shown.length === 0 ? (
                <Text color="fg.muted">{emptyText}</Text>
            ) : (
                <Box as="ol" listStyleType="none" m={0} p={0}>
                    {shown.map((group) => (
                        <Grid
                            as="li"
                            key={group.app}
                            // Rows as tall as they were with a button at their end, so the two lists fill the card
                            // beside the charts.
                            py="9px"
                            // The fill under the pointer and the focus ring reach a little past the text on
                            // both sides, and the text keeps its place under the heading.
                            px={2}
                            mx={-2}
                            borderRadius="md"
                            // Name, time, share and the mark that the row opens. The bar under them spans
                            // the first three, so it ends where the share ends.
                            templateColumns="minmax(0, 1fr) auto 2.25rem 1rem"
                            columnGap={2}
                            rowGap={1}
                            alignItems="center"
                            css={SHOW_ITEMS_ROW}
                            // The same as choosing a group in Search, where this leads.
                            onClick={() => onSearch(taskName, group.app)}
                        >
                            <Flex alignItems="center" gap={2} minW={0}>
                                <ColorSwatch color={group.color} />
                                {taskName === TrackItemType.AppTrackItem && (
                                    <AppIcon app={group.app} color={group.color} />
                                )}
                                <ShowItemsName label={group.app} flex="1" truncate title={group.app}>
                                    {group.app}
                                </ShowItemsName>
                            </Flex>
                            <Text whiteSpace="nowrap" fontVariantNumeric="tabular-nums" fontWeight="medium">
                                {formatDurationCompact(group.duration)}
                            </Text>
                            <Text textAlign="right" textStyle="xs" color="fg.muted" fontVariantNumeric="tabular-nums">
                                {formatShare(total > 0 ? group.duration / total : 0)}
                            </Text>
                            {/* Level with the middle of the row, bar and all. */}
                            <RowChevron gridColumn="4" gridRow="1 / span 2" />
                            {/* The bar is the row's share of the total, the same scale as in Search. It starts
                                under the name, past the colour square. */}
                            <Box
                                gridColumn="1 / 4"
                                gridRow="2"
                                h="4px"
                                ml="18px"
                                borderRadius="full"
                                bg="bg.muted"
                                aria-hidden
                            >
                                <Box
                                    h="100%"
                                    borderRadius="full"
                                    bg={group.color ? themedColor(group.color, isDark) : 'fg.subtle'}
                                    style={{ width: `${total > 0 ? Math.max((group.duration / total) * 100, 1) : 0}%` }}
                                />
                            </Box>
                        </Grid>
                    ))}
                </Box>
            )}
            {hidden > 0 && (
                <Button variant="outline" mt={2} onClick={() => onShowAll(taskName)}>
                    Show all {groups.length} {noun}
                </Button>
            )}
        </Box>
    );
};

/** The apps and tasks with the most time in the month or year the calendar shows. */
export const PeriodTopList = () => {
    const { selectedDate, selectedMode } = useContext(SummaryContext);
    const navigate = useNavigate();
    const [apps, setApps] = useState<ItemGroup[]>([]);
    const [tasks, setTasks] = useState<ItemGroup[]>([]);

    const unit = selectedMode === CALENDAR_MODE.MONTH ? 'month' : 'year';
    const from = selectedDate.startOf(unit);
    const to = selectedDate.endOf(unit);
    const fromMs = from.toMillis();
    const toMs = to.toMillis();

    useEffect(() => {
        let isCurrent = true;
        const load = (taskName: TrackItemType) =>
            groupItems({ from, to, taskName, searchStr: '', groupBy: 'app', limit: GROUP_LIMIT });

        Promise.all([load(TrackItemType.AppTrackItem), load(TrackItemType.LogTrackItem)])
            .then(([appGroups, taskGroups]) => {
                if (isCurrent) {
                    setApps(appGroups.groups);
                    setTasks(taskGroups.groups);
                }
            })
            .catch((error) => {
                Logger.error('Loading the most used apps and tasks failed', error);
                if (isCurrent) {
                    setApps([]);
                    setTasks([]);
                }
            });

        return () => {
            isCurrent = false;
        };
        // The range is fully described by its two ends.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [fromMs, toMs]);

    const openSearch = (taskName: TrackItemType, text: string, view?: 'app') => {
        const state: RestoreSearchState = {
            restoreSearch: { searchText: text, taskName, from: fromMs, to: toMs, pageIndex: 0, view },
        };
        void navigate('/app/search', { state });
    };
    const showAll = (taskName: TrackItemType) => openSearch(taskName, '', 'app');

    const period = selectedDate.toFormat(unit === 'month' ? 'MMMM yyyy' : 'yyyy');

    return (
        <Grid
            // Side by side, except in the narrow column the month view gives the lists in a wide window.
            templateColumns={{
                base: 'minmax(0, 1fr)',
                md: 'repeat(2, minmax(0, 1fr))',
                xl: unit === 'month' ? 'minmax(0, 1fr)' : 'repeat(2, minmax(0, 1fr))',
            }}
            columnGap={10}
            rowGap={6}
        >
            <TopList
                title="Most used apps"
                noun="apps"
                emptyText={`No app activity was recorded in ${period}.`}
                taskName={TrackItemType.AppTrackItem}
                groups={apps}
                onSearch={openSearch}
                onShowAll={showAll}
            />
            <TopList
                title="Tasks with the most time"
                noun="tasks"
                emptyText={`No tasks were logged in ${period}.`}
                taskName={TrackItemType.LogTrackItem}
                groups={tasks}
                onSearch={openSearch}
                onShowAll={showAll}
            />
        </Grid>
    );
};
