import { Box, Button, Flex, Text, VStack } from '@chakra-ui/react';
import { LuArrowLeft } from 'react-icons/lu';
import { useLocation, useNavigate } from 'react-router-dom';
import { useEffect } from 'react';
import { CardBox } from '../components/CardBox';
import { DaySummary } from '../components/DaySummary';
import { MetricTiles } from '../components/PieCharts/MetricTiles';
import { NewLogButton } from '../components/Timeline/NewLogButton';
import { Search } from '../components/Timeline/Search';
import { StatusKey, Timeline, useIsEmptyDay } from '../components/Timeline/Timeline';
import { TitleSearch } from '../components/Timeline/TitleSearch';
import { VisibleRange } from '../components/Timeline/VisibleRange';
import { TrackItemTabs } from '../components/TrackItemTable/TrackItemTabs';
import { useInterval } from '../hooks/intervalHook';
import { FromSearchState, RestoreSearchState } from '../components/SearchResults/searchReturn';
import { useStoreActions, useStoreState } from '../store/easyPeasy';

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

    // Present when this page was opened from a search result.
    const navigate = useNavigate();
    const fromSearch = (useLocation().state as FromSearchState | null)?.fromSearch;
    const keyword = useStoreState((state) => state.titleSearch);
    const backToSearch = () => {
        const state: RestoreSearchState = { restoreSearch: fromSearch };
        void navigate('/app/search', { state });
    };

    return (
        <VStack p={4} gap={4} position="relative" alignItems="stretch">
            <CardBox>
                {fromSearch && (
                    <Flex alignItems="center" gap={3} mb={3} flexWrap="wrap">
                        <Button variant="outline" size="xs" onClick={backToSearch}>
                            <LuArrowLeft />
                            Back to search results
                        </Button>
                        <Text color="fg.muted" minW={0} truncate>
                            Showing the result you opened{keyword ? `: “${keyword}”` : ''}
                        </Text>
                    </Flex>
                )}
                <Flex gap={2} flexWrap="wrap" alignItems="center" justifyContent="space-between">
                    <Search />
                    <Flex gap={2} flex="1 1 16rem" justifyContent="flex-end">
                        {!isEmptyDay && <TitleSearch />}
                        <NewLogButton />
                    </Flex>
                </Flex>
                <Box mt={3}>
                    <Timeline />
                </Box>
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
                        <Box mt={3}>
                            <MetricTiles />
                        </Box>
                    </>
                )}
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
