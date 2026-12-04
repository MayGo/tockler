import { Box, Button, Flex, Grid, Text, VStack } from '@chakra-ui/react';
import { useMediaQuery } from '@uidotdev/usehooks';
import { LuArrowLeft } from 'react-icons/lu';
import { useLocation, useNavigate } from 'react-router-dom';
import { useCallback, useEffect, useState } from 'react';
import { CardBox } from '../components/CardBox';
import { DaySummary } from '../components/DaySummary';
import { MetricTiles } from '../components/PieCharts/MetricTiles';
import { NewLogButton } from '../components/Timeline/NewLogButton';
import { Search } from '../components/Timeline/Search';
import {
    BarClusterPanel,
    ChartKey,
    DayOverview,
    ItemEditorPanel,
    Timeline,
    useIsEmptyDay,
} from '../components/Timeline/Timeline';
import { TitleSearch } from '../components/Timeline/TitleSearch';
import { VisibleRange } from '../components/Timeline/VisibleRange';
import { ItemsTab, TrackItemTabs } from '../components/TrackItemTable/TrackItemTabs';
import { useInterval } from '../hooks/intervalHook';
import { FromSearchState, RestoreSearchState } from '../components/SearchResults/searchReturn';
import { useStoreActions, useStoreState } from '../store/easyPeasy';
import { SHORT_WINDOW } from '../theme/theme.utils';
import { HEADER_HEIGHT } from '../components/Header/Header';

const BG_SYNC_DELAY_MS = 5000;

// From this width the date and range controls share one line, and the filter and New task sit beside the day's
// title. The default window, 1080 wide, is past it.
const ONE_LINE_CONTROLS_QUERY = '(min-width: 1080px)';

// In a wide window the list of items and the figures about it stand side by side: the list starts right under
// the chart, and the figures stay in view beside it. Under 1400px the column takes the room the titles need:
// at 1280px it left them about 260px and cut most of them, so the figures stay above the list there.
const SIDE_BY_SIDE_QUERY = '(min-width: 1400px)';
const RAIL_WIDTH = '20rem';

export function TimelinePage() {
    const fetchTimerange = useStoreActions((actions) => actions.fetchTimerange);
    const bgSyncInterval = useStoreActions((actions) => actions.bgSyncInterval);

    // Nothing is fetched or drawn for a window that is covered, minimized or hidden. It catches up once it is seen.
    const syncIfSeen = useCallback(() => {
        if (!document.hidden) {
            bgSyncInterval();
        }
    }, [bgSyncInterval]);

    useInterval(syncIfSeen, BG_SYNC_DELAY_MS, true);

    useEffect(() => {
        document.addEventListener('visibilitychange', syncIfSeen);
        return () => document.removeEventListener('visibilitychange', syncIfSeen);
    }, [syncIfSeen]);

    useEffect(() => {
        fetchTimerange();
    }, [fetchTimerange]);

    const isEmptyDay = useIsEmptyDay();
    const hasOneLineControls = useMediaQuery(ONE_LINE_CONTROLS_QUERY);
    const isSideBySide = useMediaQuery(SIDE_BY_SIDE_QUERY);
    const [itemsTab, setItemsTab] = useState<ItemsTab>('apps');

    const timerange = useStoreState((state) => state.timerange);
    const isOneDay = timerange[0].hasSame(timerange[1], 'day');
    const dayTitle = isOneDay
        ? timerange[0].toFormat('cccc, d MMMM')
        : `${timerange[0].toFormat('d MMM')} – ${timerange[1].toFormat('d MMM')}`;

    // Present when this page was opened from a search result.
    const navigate = useNavigate();
    const { fromSearch, openedItem } = (useLocation().state as FromSearchState | null) ?? {};
    const setTitleSearch = useStoreActions((actions) => actions.setTitleSearch);
    const setFocusedItemId = useStoreActions((actions) => actions.setFocusedItemId);
    const openedItemId = openedItem?.id ?? null;
    useEffect(() => {
        setFocusedItemId(openedItemId);
        return () => {
            setFocusedItemId(null);
        };
    }, [openedItemId, setFocusedItemId]);
    const backToSearch = () => {
        const state: RestoreSearchState = { restoreSearch: fromSearch };
        void navigate('/app/search', { state });
    };

    // An empty day has no titles to filter, and its own message has the one button for logging a task.
    const pageActions = (
        <>
            <TitleSearch />
            <NewLogButton />
        </>
    );

    return (
        <VStack
            p={4}
            gap={3}
            position="relative"
            alignItems="stretch"
            // A short window gives its height to the list: tighter spacing, nothing hidden.
            css={{ [SHORT_WINDOW]: { paddingBlock: 'var(--chakra-spacing-3)', gap: 'var(--chakra-spacing-2)' } }}
        >
            <CardBox dense>
                {fromSearch && (
                    <Flex alignItems="center" gap={3} mb={3} flexWrap="wrap">
                        <Button variant="outline" onClick={backToSearch}>
                            <LuArrowLeft />
                            Back to search results
                        </Button>
                        <Text color="fg.muted" minW={0} truncate>
                            The result you opened is outlined{openedItem?.title ? `: “${openedItem.title}”` : ''}
                        </Text>
                        {openedItem?.title && (
                            <Button variant="outline" onClick={() => setTitleSearch(openedItem.title)}>
                                Show only matching titles
                            </Button>
                        )}
                    </Flex>
                )}
                {/* What the page is about comes first: the day, then its totals. */}
                <Flex
                    // Over several days the figures wrap under the title; the filter and New task stay on the
                    // title's line.
                    alignItems={isOneDay ? 'center' : 'flex-start'}
                    justifyContent="space-between"
                    gap={4}
                    mb={3}
                    css={{ [SHORT_WINDOW]: { marginBottom: 'var(--chakra-spacing-2)' } }}
                >
                    {/* The title and the day's figures keep their line; the filter beside them takes what is left. */}
                    <Flex alignItems="baseline" columnGap={5} rowGap={1} flexWrap="wrap" minW={0} flex="0 1 auto">
                        <Text as="h2" textStyle="lg" fontWeight="semibold" whiteSpace="nowrap">
                            {dayTitle}
                            {/* The year is in the date fields below; a narrow window keeps the totals on this line. */}
                            <Box as="span" display={{ base: 'none', xl: 'inline' }}>
                                {' '}
                                {timerange[1].toFormat('yyyy')}
                            </Box>
                        </Text>
                        {!isEmptyDay && <MetricTiles />}
                    </Flex>
                    {hasOneLineControls && !isEmptyDay && (
                        // Over several days the figures take a line of their own under the title, and the filter
                        // has the room for a field that shows what is typed into it.
                        <Flex
                            gap={2}
                            flex="1 1 15rem"
                            minW={isOneDay ? undefined : '20.5rem'}
                            maxW="23.5rem"
                            justifyContent="flex-end"
                        >
                            {pageActions}
                        </Flex>
                    )}
                </Flex>
                {/* The day on the left and the part of it in view on the right. With room for both on one line
                    there is one row of controls above the charts; the range keeps its place at the right edge, so
                    the note about a paused view never moves it. */}
                <Flex gap={2} flexWrap="wrap" alignItems="center" justifyContent="space-between">
                    <Search />
                    {hasOneLineControls
                        ? !isEmptyDay && <VisibleRange />
                        : !isEmptyDay && (
                              <Flex
                                  gap={2}
                                  flex="1 1 8.5rem"
                                  justifyContent="flex-end"
                                  // The opened filter of a narrow window gets the full width, with New task beside it.
                                  css={{ '&:has([data-filter-open])': { flexBasis: '100%' } }}
                              >
                                  {pageActions}
                              </Flex>
                          )}
                </Flex>
                {/* In a narrower window the range controls get a line of their own. Then the range in detail, the
                    whole day under it, and the key for both. The overview folds away when the whole day is in
                    view; being under the chart, that moves nothing above it. */}
                {!isEmptyDay && !hasOneLineControls && (
                    <Box mt={2}>
                        <VisibleRange />
                    </Box>
                )}
                {/* One panel for both charts: the marked part of the overview is what the lanes above it show. */}
                <Box mt={2} bg="bg.subtle" borderRadius="md">
                    <Timeline />
                    {!isEmptyDay && (
                        <>
                            <DayOverview />
                            <ChartKey />
                        </>
                    )}
                </Box>
                <BarClusterPanel />
                <ItemEditorPanel />
            </CardBox>

            {/* A day with nothing recorded has one message, in the chart, and nothing below it. */}
            {!isEmptyDay && (
                // One tree at every width, so the list keeps its sorting and ticked rows when the window is resized.
                <Grid
                    templateColumns={isSideBySide ? `minmax(0, 1fr) ${RAIL_WIDTH}` : 'minmax(0, 1fr)'}
                    gap={3}
                    alignItems="start"
                    css={{ [SHORT_WINDOW]: { gap: 'var(--chakra-spacing-2)' } }}
                >
                    <Box
                        order={isSideBySide ? 2 : 1}
                        minW={0}
                        // The figures stay beside the list while it scrolls.
                        position={isSideBySide ? 'sticky' : undefined}
                        top={isSideBySide ? `calc(${HEADER_HEIGHT} + var(--chakra-spacing-3))` : undefined}
                        maxH={isSideBySide ? `calc(100vh - ${HEADER_HEIGHT} - var(--chakra-spacing-6))` : undefined}
                        overflowY={isSideBySide ? 'auto' : undefined}
                    >
                        <DaySummary rail={isSideBySide} hideTasks={itemsTab === 'logs'} />
                    </Box>
                    <CardBox p={0} order={isSideBySide ? 1 : 2} minW={0}>
                        <TrackItemTabs tab={itemsTab} onTabChange={setItemsTab} />
                    </CardBox>
                </Grid>
            )}
        </VStack>
    );
}
