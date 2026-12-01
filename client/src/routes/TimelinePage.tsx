import { Box, Button, Flex, Text, VStack } from '@chakra-ui/react';
import { LuArrowLeft } from 'react-icons/lu';
import { useLocation, useNavigate } from 'react-router-dom';
import { useEffect } from 'react';
import { CardBox } from '../components/CardBox';
import { DaySummary } from '../components/DaySummary';
import { MetricTiles } from '../components/PieCharts/MetricTiles';
import { NewLogButton } from '../components/Timeline/NewLogButton';
import { Search } from '../components/Timeline/Search';
import {
    BarClusterPanel,
    DayOverview,
    ItemEditorPanel,
    StatusKey,
    Timeline,
    useIsEmptyDay,
} from '../components/Timeline/Timeline';
import { TitleSearch } from '../components/Timeline/TitleSearch';
import { VisibleRange } from '../components/Timeline/VisibleRange';
import { TrackItemTabs } from '../components/TrackItemTable/TrackItemTabs';
import { useInterval } from '../hooks/intervalHook';
import { FromSearchState, RestoreSearchState } from '../components/SearchResults/searchReturn';
import { useStoreActions, useStoreState } from '../store/easyPeasy';
import { SHORT_WINDOW } from '../theme/theme.utils';

const BG_SYNC_DELAY_MS = 5000;

export function TimelinePage() {
    const fetchTimerange = useStoreActions((actions) => actions.fetchTimerange);
    const bgSyncInterval = useStoreActions((actions) => actions.bgSyncInterval);

    useInterval(
        () => {
            bgSyncInterval();
        },
        BG_SYNC_DELAY_MS,
        true,
    );

    useEffect(() => {
        fetchTimerange();
    }, [fetchTimerange]);

    const isEmptyDay = useIsEmptyDay();

    const timerange = useStoreState((state) => state.timerange);
    const dayTitle = timerange[0].hasSame(timerange[1], 'day')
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
                    alignItems="baseline"
                    columnGap={5}
                    rowGap={1}
                    flexWrap="wrap"
                    mb={3}
                    css={{ [SHORT_WINDOW]: { marginBottom: 'var(--chakra-spacing-2)' } }}
                >
                    <Text as="h2" textStyle="lg" fontWeight="semibold" whiteSpace="nowrap">
                        {dayTitle}
                        {/* The year is in the date fields below; a narrow window keeps the totals on this line. */}
                        <Box as="span" display={{ base: 'none', lg: 'inline' }}>
                            {' '}
                            {timerange[1].toFormat('yyyy')}
                        </Box>
                    </Text>
                    {!isEmptyDay && <MetricTiles />}
                </Flex>
                <Flex gap={2} flexWrap="wrap" alignItems="center" justifyContent="space-between">
                    <Search />
                    <Flex
                        gap={2}
                        flex="1 1 8.5rem"
                        justifyContent="flex-end"
                        // The opened filter of a narrow window gets the full width, with New task beside it.
                        css={{ '&:has([data-filter-open])': { flexBasis: '100%' } }}
                    >
                        {/* An empty day has no titles to filter. New task stays, so the controls are the same on
                            every day; the day's own message has the primary button then. */}
                        {!isEmptyDay && <TitleSearch />}
                        <NewLogButton quiet={isEmptyDay} />
                    </Flex>
                </Flex>
                {/* The range controls and the key for both charts, then the whole day, then the range in detail.
                    The overview folds away when the whole day is in view; with the controls above it, the
                    button that was pressed stays under the pointer. */}
                {!isEmptyDay && (
                    <>
                        <Flex
                            mt={2}
                            columnGap={4}
                            rowGap={2}
                            flexWrap="wrap"
                            alignItems="center"
                            justifyContent="space-between"
                        >
                            <VisibleRange />
                            <StatusKey />
                        </Flex>
                        <Box mt={2}>
                            <DayOverview />
                        </Box>
                    </>
                )}
                <Box mt={2}>
                    <Timeline />
                </Box>
                <BarClusterPanel />
                <ItemEditorPanel />
            </CardBox>

            {/* A day with nothing recorded has one message, in the chart, and nothing below it. */}
            {!isEmptyDay && (
                <>
                    <DaySummary />
                    <CardBox p={0}>
                        <TrackItemTabs />
                    </CardBox>
                </>
            )}
        </VStack>
    );
}
