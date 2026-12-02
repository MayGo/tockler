import { DateTime } from 'luxon';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { SearchOptions } from '../components/SearchResults/SearchOptions';
import { SearchGroups } from '../components/SearchResults/SearchGroups';
import { SearchResults } from '../components/SearchResults/SearchResults';
import { RestoreSearchState, SearchSnapshot, SearchSnapshotContext } from '../components/SearchResults/searchReturn';
import { TrackItemType } from '../enum/TrackItemType';
import { exportFromItems, ItemGroup, ItemGroupKey, searchFromItems, SearchResultI } from '../services/trackItem.api';
import { Box, Button, ButtonGroup, Flex, IconButton, Input, InputGroup, Menu, Portal, Text } from '@chakra-ui/react';
import { AiOutlineSearch } from 'react-icons/ai';
import { LuChevronLeft, LuChevronRight, LuX } from 'react-icons/lu';
import { useDebouncedCallback } from 'use-debounce';
import { CardBox } from '../components/CardBox';
import { Tooltip } from '../components/ui/tooltip';
import { LoadingLine } from '../components/LoadingLine';
import { TypeSelect } from '../components/TypeSelect';
import { Logger } from '../logger';
import { formatDurationCompact } from '../utils';
import { ChevronDownIcon } from '../components/ui/icons';

/** How the results are shown: every item, or added up per app or per title. */
type ResultView = 'list' | ItemGroupKey;

const RESULT_VIEWS: { value: ResultView; label: string }[] = [
    { value: 'list', label: 'Items' },
    { value: 'app', label: 'By app' },
    { value: 'title', label: 'By title' },
];

const VIEW_LABELS: Record<string, Partial<Record<ResultView, string>>> = {
    [TrackItemType.LogTrackItem]: { app: 'By task', title: 'By description' },
    [TrackItemType.StatusTrackItem]: { app: 'By status' },
};

interface SearchPagingState {
    pageSize: number;
    pageIndex: number;
    sortByKey?: string;
    sortByOrder?: 'asc' | 'desc';
}

export function SearchPage() {
    const resetButtonsRef = useRef<HTMLDivElement>(null) as React.RefObject<HTMLDivElement>;
    const fetchIdRef = useRef(0);

    // Coming back from the timeline restores the search that was left.
    const { state } = useLocation();
    const restored = (state as RestoreSearchState | null)?.restoreSearch;

    const [searchText, setSearchText] = useState(restored?.searchText ?? '');
    const [taskName, setTaskName] = useState(restored?.taskName ?? TrackItemType.AppTrackItem);
    const [isLoading, setIsLoading] = useState(false);
    const [resultView, setResultView] = useState<ResultView>(restored?.view ?? 'list');
    const [searchPaging, setSearchPaging] = useState<SearchPagingState>({
        pageSize: 20,
        pageIndex: restored?.pageIndex ?? 0,
        sortByKey: 'endDate',
        sortByOrder: 'desc',
    });

    const [searchResult, setSearchResult] = useState<SearchResultI>({ data: [], total: 0 });

    const [timerange, setTimerange] = useState<DateTime[]>(
        restored
            ? [DateTime.fromMillis(restored.from), DateTime.fromMillis(restored.to)]
            : [DateTime.now().startOf('day').minus({ days: 6 }), DateTime.now().endOf('day')],
    );

    const snapshot = useMemo<SearchSnapshot>(
        () => ({
            searchText,
            taskName,
            from: timerange[0].toMillis(),
            to: timerange[1].toMillis(),
            pageIndex: searchPaging.pageIndex,
        }),
        [searchText, taskName, timerange, searchPaging.pageIndex],
    );

    const loadItems = async (searchStr: string) => {
        const fetchId = ++fetchIdRef.current;
        setIsLoading(true);
        const [from, to] = timerange;

        const pagingParams = {
            limit: searchPaging.pageSize,
            offset: searchPaging.pageIndex * searchPaging.pageSize,
            sortByKey: searchPaging.sortByKey || 'endDate',
            sortByOrder: searchPaging.sortByOrder || 'desc',
        };

        try {
            const results = await searchFromItems({
                from,
                to,
                taskName,
                searchStr,
                paging: pagingParams,
                sumTotal: true,
            });

            // Ignore responses to searches that have since been replaced.
            if (fetchId === fetchIdRef.current) {
                setSearchResult(results);
            }
        } catch (error) {
            Logger.error('Search failed', error);
        } finally {
            if (fetchId === fetchIdRef.current) {
                setIsLoading(false);
            }
        }
    };

    const debouncedLoadItems = useDebouncedCallback(loadItems, 300);

    const fetchData = useCallback(
        ({
            pageSize,
            pageIndex,
            sortBy,
        }: {
            pageSize: number;
            pageIndex: number;
            sortBy: { id: string; desc: boolean }[];
        }) => {
            const pageProps: SearchPagingState = { pageSize, pageIndex };
            if (sortBy && sortBy.length > 0) {
                const [sort] = sortBy;
                pageProps.sortByKey = sort.id;
                pageProps.sortByOrder = sort.desc ? 'desc' : 'asc';
            } else {
                pageProps.sortByKey = 'endDate';
                pageProps.sortByOrder = 'desc';
            }

            setSearchPaging(pageProps);
        },
        [],
    );

    const exportItems = async (searchStr, format = 'csv') => {
        setIsLoading(true);
        const [from, to] = timerange;
        try {
            await exportFromItems({
                from,
                to,
                taskName,
                searchStr,
                format,
            });
        } catch (error) {
            Logger.error('Export failed', error);
        } finally {
            setIsLoading(false);
        }
    };

    const refreshData = useCallback(() => {
        // Reset to first page and reload items
        setSearchPaging({ ...searchPaging, pageIndex: 0 });
        // loadItems will be called via the useEffect that depends on searchPaging
    }, [searchPaging]);

    useEffect(() => {
        void debouncedLoadItems(searchText);
    }, [debouncedLoadItems, searchPaging, searchText, timerange, taskName]);

    // A new query has its own pages; staying on e.g. page 4 would show an empty table.
    const resetToFirstPage = () => setSearchPaging((prev) => ({ ...prev, pageIndex: 0 }));
    const changeTimerange = (range: DateTime[]) => {
        setTimerange(range);
        resetToFirstPage();
    };

    // A group's items are found by its text: the title when there is one, the app otherwise.
    const openGroup = (group: ItemGroup) => {
        setSearchText(group.title || group.app);
        setResultView('list');
        resetToFirstPage();
    };

    const hasResults = searchResult.total > 0;
    const pageCount = Math.max(Math.ceil(searchResult.total / searchPaging.pageSize), 1);
    const goToPage = (pageIndex: number) => setSearchPaging((prev) => ({ ...prev, pageIndex }));
    const searchInputRef = useRef<HTMLInputElement>(null);
    const clearSearchText = () => {
        setSearchText('');
        resetToFirstPage();
        searchInputRef.current?.focus();
    };

    // Status items have no titles worth adding up.
    const isStatusSearch = taskName === TrackItemType.StatusTrackItem;
    const resultViews = isStatusSearch ? RESULT_VIEWS.filter((view) => view.value !== 'title') : RESULT_VIEWS;
    const shownView: ResultView = isStatusSearch && resultView === 'title' ? 'app' : resultView;

    const onSubmit = (event) => {
        event.preventDefault();
        setSearchPaging((prev) => ({ ...prev, pageIndex: 0 }));
    };

    return (
        <form onSubmit={onSubmit} role="search" aria-label="Search recorded items">
            <Flex p={4} flexDirection="column">
                <CardBox position="relative" p={0} overflow="hidden">
                    {isLoading && <LoadingLine />}
                    <Flex gap={2} p={4} pb={3} flexWrap="wrap">
                        <TypeSelect
                            value={taskName}
                            onChange={(event) => {
                                setTaskName(event.target.value);
                                resetToFirstPage();
                            }}
                        />
                        <InputGroup
                            flex="1 1 16rem"
                            startElement={<AiOutlineSearch />}
                            startElementProps={{ color: 'fg.muted' }}
                            // Clears the text and keeps the dates and the item type, like the filter on the timeline.
                            endElement={
                                searchText ? (
                                    <IconButton
                                        type="button"
                                        variant="ghost"
                                        size="xs"
                                        aria-label="Clear search text"
                                        onClick={clearSearchText}
                                    >
                                        <LuX />
                                    </IconButton>
                                ) : undefined
                            }
                            endElementProps={{ px: 1 }}
                        >
                            <Input
                                ref={searchInputRef}
                                placeholder="Search titles, app names and URLs"
                                aria-label="Search text"
                                value={searchText}
                                onChange={(event) => {
                                    setSearchText(event.target.value);
                                    resetToFirstPage();
                                }}
                            />
                        </InputGroup>

                        <Button type="submit">Search</Button>

                        <Menu.Root>
                            {/* With nothing found there is nothing to export; the tooltip says so. */}
                            <Tooltip content="No results to export" disabled={searchResult.total > 0}>
                                <Box>
                                    <Menu.Trigger asChild>
                                        <Button variant="outline" disabled={searchResult.total === 0}>
                                            Export
                                            <ChevronDownIcon />
                                        </Button>
                                    </Menu.Trigger>
                                </Box>
                            </Tooltip>
                            <Portal>
                                <Menu.Positioner>
                                    <Menu.Content>
                                        <Menu.ItemGroup>
                                            <Menu.ItemGroupLabel color="fg.muted" fontWeight="normal" textStyle="xs">
                                                All {searchResult.total.toLocaleString('en-GB')} results, not just this
                                                page
                                            </Menu.ItemGroupLabel>
                                        </Menu.ItemGroup>
                                        <Menu.Item onSelect={() => exportItems(searchText, 'csv')} value="item-0">
                                            Export to CSV
                                        </Menu.Item>
                                        <Menu.Item onSelect={() => exportItems(searchText, 'json')} value="item-1">
                                            Export to JSON
                                        </Menu.Item>
                                    </Menu.Content>
                                </Menu.Positioner>
                            </Portal>
                        </Menu.Root>
                    </Flex>
                    <Box px={4} pb={3}>
                        <SearchOptions setTimerange={changeTimerange} timerange={timerange} />
                    </Box>
                    <Flex
                        alignItems="center"
                        justifyContent="space-between"
                        gap={3}
                        px={4}
                        py={2}
                        borderTopWidth="1px"
                        borderColor="border"
                        minH={12}
                    >
                        <Text color="fg.muted" role="status">
                            {isLoading && !hasResults ? (
                                'Searching…'
                            ) : (
                                <>
                                    <Text as="span" color="fg" fontWeight="semibold">
                                        {searchResult.total.toLocaleString('en-GB')}
                                    </Text>{' '}
                                    {searchResult.total === 1 ? 'result' : 'results'}
                                    {hasResults && (
                                        <>
                                            {' · '}
                                            <Text as="span" color="fg" fontWeight="semibold">
                                                {formatDurationCompact(searchResult.totalDuration ?? 0)}
                                            </Text>{' '}
                                            in total
                                        </>
                                    )}
                                </>
                            )}
                        </Text>
                        <Flex alignItems="center" gap={3}>
                            <Box ref={resetButtonsRef} css={{ '& > div': { padding: 0 } }} />
                            {/* The pages are also turned from here, with the same arrows as under the last row, where the
                                page number is a field and the page size can be set. */}
                            {shownView === 'list' && pageCount > 1 && (
                                <Flex alignItems="center" gap={1} role="group" aria-label="Pages of results">
                                    <Tooltip content="Previous page">
                                        <IconButton
                                            type="button"
                                            variant="outline"
                                            aria-label="Previous page of results"
                                            disabled={searchPaging.pageIndex === 0}
                                            onClick={() => goToPage(searchPaging.pageIndex - 1)}
                                        >
                                            <LuChevronLeft />
                                        </IconButton>
                                    </Tooltip>
                                    <Text color="fg.muted" whiteSpace="nowrap" fontVariantNumeric="tabular-nums" px={1}>
                                        Page {searchPaging.pageIndex + 1} of {pageCount.toLocaleString('en-GB')}
                                    </Text>
                                    <Tooltip content="Next page">
                                        <IconButton
                                            type="button"
                                            variant="outline"
                                            aria-label="Next page of results"
                                            disabled={searchPaging.pageIndex >= pageCount - 1}
                                            onClick={() => goToPage(searchPaging.pageIndex + 1)}
                                        >
                                            <LuChevronRight />
                                        </IconButton>
                                    </Tooltip>
                                </Flex>
                            )}
                            <ButtonGroup attached variant="outline" role="group" aria-label="Show results as">
                                {resultViews.map(({ value, label }) => (
                                    <Button
                                        key={value}
                                        type="button"
                                        onClick={() => setResultView(value)}
                                        variant={shownView === value ? 'subtle' : 'outline'}
                                        aria-pressed={shownView === value}
                                        zIndex={shownView === value ? 1 : undefined}
                                    >
                                        {VIEW_LABELS[taskName]?.[value] ?? label}
                                    </Button>
                                ))}
                            </ButtonGroup>
                        </Flex>
                    </Flex>
                    {shownView !== 'list' && (
                        <SearchGroups
                            timerange={timerange}
                            taskName={taskName}
                            searchText={searchText}
                            groupBy={shownView}
                            totalDuration={searchResult.totalDuration ?? 0}
                            onOpenGroup={openGroup}
                        />
                    )}
                    {/* The list stays mounted while groups show, so its page and sorting are there on return. */}
                    <Box display={shownView === 'list' ? 'block' : 'none'}>
                        <SearchSnapshotContext.Provider value={snapshot}>
                            <SearchResults
                                searchResult={searchResult}
                                fetchData={fetchData}
                                pageIndex={searchPaging.pageIndex}
                                resetButtonsRef={resetButtonsRef}
                                refreshData={refreshData}
                                searchText={searchText}
                                emptyAction={
                                    <Button
                                        variant="outline"
                                        onClick={() =>
                                            changeTimerange([
                                                DateTime.now().startOf('day').minus({ years: 1 }),
                                                DateTime.now().endOf('day'),
                                            ])
                                        }
                                    >
                                        Search the last year
                                    </Button>
                                }
                            />
                        </SearchSnapshotContext.Provider>
                    </Box>
                </CardBox>
            </Flex>
        </form>
    );
}
