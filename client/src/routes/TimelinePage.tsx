import { Box, Flex, Grid, VStack } from '@chakra-ui/react';
import { useEffect } from 'react';
import { CardBox } from '../components/CardBox';
import { AppUsageChart } from '../components/PieCharts/AppUsageChart';
import { MetricTiles } from '../components/PieCharts/MetricTiles';
import { TaskList } from '../components/TaskList';
import { NewLogButton } from '../components/Timeline/NewLogButton';
import { Search } from '../components/Timeline/Search';
import { StatusKey, Timeline, useIsEmptyDay } from '../components/Timeline/Timeline';
import { TitleSearch } from '../components/Timeline/TitleSearch';
import { VisibleRange } from '../components/Timeline/VisibleRange';
import { TrackItemTabs } from '../components/TrackItemTable/TrackItemTabs';
import { useInterval } from '../hooks/intervalHook';
import { useStoreActions } from '../store/easyPeasy';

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

    return (
        <VStack p={4} gap={4} position="relative" alignItems="stretch">
            <CardBox>
                <Flex gap={2} flexWrap="wrap" alignItems="center" justifyContent="space-between">
                    <Search />
                    <Flex gap={2} flex="1 1 16rem" justifyContent="flex-end">
                        <TitleSearch />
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
                    <Grid templateColumns={{ base: 'minmax(0, 1fr)', lg: 'minmax(0, 2fr) minmax(0, 1fr)' }} gap={4}>
                        <AppUsageChart />
                        <CardBox title="Tasks" subtitle="Whole day" h="100%">
                            <TaskList />
                        </CardBox>
                    </Grid>
                    <CardBox p={0}>
                        <TrackItemTabs />
                    </CardBox>
                </>
            )}
        </VStack>
    );
}
