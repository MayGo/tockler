import { Box, Button, Flex, Table, Text } from '@chakra-ui/react';
import { DateTime } from 'luxon';
import { useEffect, useState } from 'react';
import { LuList } from 'react-icons/lu';
import { DATE_TIME_DISPLAY_FORMAT_SHORT } from '../../constants';
import { TrackItemType } from '../../enum/TrackItemType';
import { Logger } from '../../logger';
import { groupItems, ItemGroup, ItemGroupKey, ItemGroupsResult } from '../../services/trackItem.api';
import { formatDurationCompact } from '../../utils';
import { AppIcon } from '../AppIcon';
import { OverflowTextCell } from '../TrackItemTable/OverflowText';
import { TriangleDownIcon } from '../ui/icons';
import { Tooltip } from '../ui/tooltip';
import { SHORT_WINDOW } from '../../theme/theme.utils';

/** The most groups listed. Groups are sorted by time, so what is left out is the short tail. */
const GROUP_LIMIT = 100;

const COLUMN_NAMES: Record<string, { name: string; title: string; groups: string }> = {
    [TrackItemType.AppTrackItem]: { name: 'App', title: 'Title', groups: 'apps' },
    [TrackItemType.LogTrackItem]: { name: 'Task', title: 'Description', groups: 'tasks' },
    [TrackItemType.StatusTrackItem]: { name: 'Status', title: 'Title', groups: 'statuses' },
};

// Columns that only a wide window has room for: the titles need the space first.
const WIDE_ONLY = { base: 'none', xl: 'table-cell' };

const formatShare = (share: number) => (share > 0 && share < 0.01 ? '<1%' : `${Math.round(share * 100)}%`);

interface SearchGroupsProps {
    timerange: DateTime[];
    taskName: string;
    searchText: string;
    groupBy: ItemGroupKey;
    /** The time of every result together; each group's share is of this. */
    totalDuration: number;
    /** Lists the items of one group. */
    onOpenGroup: (group: ItemGroup) => void;
}

const EMPTY: ItemGroupsResult = { groups: [], groupCount: 0 };

/** Search results added up per app, or per app and title, longest first. */
export const SearchGroups = ({
    timerange,
    taskName,
    searchText,
    groupBy,
    totalDuration,
    onOpenGroup,
}: SearchGroupsProps) => {
    const [result, setResult] = useState<ItemGroupsResult>(EMPTY);
    const [isLoaded, setIsLoaded] = useState(false);
    const from = timerange[0].toMillis();
    const to = timerange[1].toMillis();

    useEffect(() => {
        let isCurrent = true;
        // Typing should not send a query per key.
        const timer = setTimeout(() => {
            groupItems({
                from: DateTime.fromMillis(from),
                to: DateTime.fromMillis(to),
                taskName,
                searchStr: searchText,
                groupBy,
                limit: GROUP_LIMIT,
            })
                .then((groups) => {
                    if (isCurrent) {
                        setResult(groups);
                        setIsLoaded(true);
                    }
                })
                .catch((error) => {
                    Logger.error('Grouping the search results failed', error);
                    if (isCurrent) {
                        setResult(EMPTY);
                        setIsLoaded(true);
                    }
                });
        }, 300);

        return () => {
            isCurrent = false;
            clearTimeout(timer);
        };
    }, [from, to, taskName, searchText, groupBy]);

    const names = COLUMN_NAMES[taskName] ?? COLUMN_NAMES[TrackItemType.AppTrackItem];
    const byTitle = groupBy === 'title';
    const { groups, groupCount } = result;
    const groupNoun = byTitle ? 'titles' : names.groups;

    return (
        <>
            <Box overflowX="auto" borderTopWidth="1px" borderColor="border">
                <Table.Root size="md" minW={byTitle ? '46rem' : '34rem'}>
                    <Table.Header>
                        <Table.Row>
                            {/* Capped, so a name is never a long way from its numbers. */}
                            <Table.ColumnHeader w={byTitle ? '14rem' : { base: undefined, xl: '22rem' }}>
                                {names.name}
                            </Table.ColumnHeader>
                            {byTitle && <Table.ColumnHeader>{names.title}</Table.ColumnHeader>}
                            <Table.ColumnHeader w="5.5rem" textAlign="right">
                                Items
                            </Table.ColumnHeader>
                            <Table.ColumnHeader w="10rem" display={WIDE_ONLY}>
                                Last seen
                            </Table.ColumnHeader>
                            {/* The groups come longest first; the mark says so, as in the list of items. */}
                            <Table.ColumnHeader w="7rem" textAlign="right" aria-sort="descending">
                                Total time <TriangleDownIcon boxSize={2.5} aria-hidden />
                            </Table.ColumnHeader>
                            <Table.ColumnHeader
                                w={
                                    byTitle
                                        ? { base: '5rem', lg: '10rem', xl: '14rem' }
                                        : { base: '5rem', lg: '10rem', xl: 'auto' }
                                }
                            >
                                Share
                            </Table.ColumnHeader>
                            {/* Not "Items" again: that heads the count. */}
                            <Table.ColumnHeader w={{ base: '3.5rem', lg: '8rem' }}>View</Table.ColumnHeader>
                        </Table.Row>
                    </Table.Header>
                    <Table.Body>
                        {groups.length === 0 && (
                            <Table.Row>
                                <Table.Cell colSpan={byTitle ? 7 : 6} textAlign="center" py={10}>
                                    <Text fontWeight="medium">
                                        {!isLoaded
                                            ? 'Adding up…'
                                            : searchText
                                              ? `No results for “${searchText}”`
                                              : 'No results'}
                                    </Text>
                                    {isLoaded && (
                                        <Text color="fg.muted" mt={1}>
                                            Try other words, another item type, or a longer date range.
                                        </Text>
                                    )}
                                </Table.Cell>
                            </Table.Row>
                        )}
                        {groups.map((group) => {
                            const share = totalDuration > 0 ? Math.min(group.duration / totalDuration, 1) : 0;
                            const label = byTitle ? `${group.app}: ${group.title || 'no title'}` : group.app;
                            return (
                                <Table.Row key={`${group.app}\u0000${group.title ?? ''}`} _hover={{ bg: 'bg.subtle' }}>
                                    <Table.Cell whiteSpace="nowrap">
                                        <Flex alignItems="center" gap={2} minW={0}>
                                            <Box
                                                w="10px"
                                                h="10px"
                                                borderRadius="2px"
                                                flexShrink={0}
                                                bg={group.color || 'border.emphasized'}
                                                aria-hidden
                                            />
                                            {taskName === TrackItemType.AppTrackItem && <AppIcon app={group.app} />}
                                            <OverflowTextCell value={group.app} />
                                        </Flex>
                                    </Table.Cell>
                                    {byTitle && (
                                        <Table.Cell whiteSpace="nowrap">
                                            <OverflowTextCell
                                                value={group.title ?? ''}
                                                highlight={searchText}
                                                lines={1}
                                            />
                                        </Table.Cell>
                                    )}
                                    <Table.Cell textAlign="right" fontVariantNumeric="tabular-nums">
                                        {group.count.toLocaleString('en-GB')}
                                    </Table.Cell>
                                    <Table.Cell
                                        whiteSpace="nowrap"
                                        fontVariantNumeric="tabular-nums"
                                        color="fg.muted"
                                        display={WIDE_ONLY}
                                    >
                                        {DateTime.fromMillis(group.lastEndDate).toFormat(
                                            DATE_TIME_DISPLAY_FORMAT_SHORT,
                                        )}
                                    </Table.Cell>
                                    <Table.Cell
                                        textAlign="right"
                                        whiteSpace="nowrap"
                                        fontVariantNumeric="tabular-nums"
                                        fontWeight="medium"
                                    >
                                        {formatDurationCompact(group.duration)}
                                    </Table.Cell>
                                    <Table.Cell>
                                        {/* The figure first, beside the time it is a share of; the bar then
                                            takes the rest of the row and ends at the row's action. */}
                                        <Flex alignItems="center" gap={3}>
                                            <Text
                                                w="2.5rem"
                                                textAlign="right"
                                                flexShrink={0}
                                                color="fg.muted"
                                                fontVariantNumeric="tabular-nums"
                                            >
                                                {formatShare(share)}
                                            </Text>
                                            <Box
                                                flex="1"
                                                h="6px"
                                                borderRadius="full"
                                                bg="bg.muted"
                                                overflow="hidden"
                                                display={{ base: 'none', lg: 'block' }}
                                                aria-hidden
                                            >
                                                <Box
                                                    h="100%"
                                                    borderRadius="full"
                                                    bg={group.color || 'fg.subtle'}
                                                    style={{ width: `${Math.max(share * 100, 1)}%` }}
                                                />
                                            </Box>
                                        </Flex>
                                    </Table.Cell>
                                    <Table.Cell py={1}>
                                        {/* With room, the action says what it does; an icon alone left that
                                            to a tooltip. */}
                                        <Tooltip
                                            content="Show these items in the list"
                                            positioning={{ placement: 'left' }}
                                        >
                                            <Button
                                                variant="ghost"
                                                size="xs"
                                                h={7}
                                                minW={7}
                                                px={{ base: 0, lg: 2 }}
                                                // The size of the row's own text: smaller, it was the smallest
                                                // words on the page.
                                                textStyle="sm"
                                                // A short window has 32px rows; the button shrinks with them.
                                                // Quiet in a column of twenty; full ink on the row being pointed at and on focus.
                                                color="fg.muted"
                                                _hover={{ color: 'fg' }}
                                                _focusVisible={{ color: 'fg' }}
                                                css={{
                                                    '& svg': { width: '1rem', height: '1rem' },
                                                    [SHORT_WINDOW]: { height: '1.5rem', minWidth: '1.5rem' },
                                                }}
                                                aria-label={`Show items: ${label}`}
                                                onClick={() => onOpenGroup(group)}
                                            >
                                                <LuList />
                                                <Box as="span" display={{ base: 'none', lg: 'inline' }}>
                                                    Show items
                                                </Box>
                                            </Button>
                                        </Tooltip>
                                    </Table.Cell>
                                </Table.Row>
                            );
                        })}
                    </Table.Body>
                </Table.Root>
            </Box>
            {groups.length > 0 && (
                <Text color="fg.muted" px={4} py={3}>
                    {groupCount > groups.length
                        ? `The ${groups.length} ${groupNoun} with the most time, of ${groupCount.toLocaleString('en-GB')}`
                        : `${groupCount.toLocaleString('en-GB')} ${groupCount === 1 ? groupNoun.replace(/(es|s)$/, '') : groupNoun}`}
                    {' · '}Share is of the time of all results
                </Text>
            )}
        </>
    );
};
