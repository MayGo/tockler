import { DateTime } from 'luxon';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { SearchOptions } from '../components/SearchResults/SearchOptions';
import { SearchResults } from '../components/SearchResults/SearchResults';
import { RestoreSearchState, SearchSnapshot, SearchSnapshotContext } from '../components/SearchResults/searchReturn';
import { TrackItemType } from '../enum/TrackItemType';
import { exportFromItems, searchFromItems, SearchResultI } from '../services/trackItem.api';
import { Box, Button, Flex, Input, InputGroup, Menu, Portal, Text } from '@chakra-ui/react';
import { AiOutlineSearch } from 'react-icons/ai';
import { useDebouncedCallback } from 'use-debounce';
import { CardBox } from '../components/CardBox';
import { LoadingLine } from '../components/LoadingLine';
import { TypeSelect } from '../components/TypeSelect';
import { Logger } from '../logger';
import { ChevronDownIcon } from '../components/ui/icons';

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
                        >
                            <Input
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
                            <Menu.Trigger asChild>
                                <Button variant="outline">
                                    Export
                                    <ChevronDownIcon />
                                </Button>
                            </Menu.Trigger>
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
                            {isLoading && searchResult.total === 0
                                ? 'Searching…'
                                : `${searchResult.total.toLocaleString('en-GB')} ${searchResult.total === 1 ? 'result' : 'results'}`}
                        </Text>
                        <Box ref={resetButtonsRef} css={{ '& > div': { padding: 0 } }} />
                    </Flex>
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
                </CardBox>
            </Flex>
        </form>
    );
}
