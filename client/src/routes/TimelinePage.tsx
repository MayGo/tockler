import { Box, Flex, Stack, Text, VStack } from '@chakra-ui/react';
import { useColorModeValue } from '../components/ui/color-mode';
import { useEffect } from 'react';
import { CardBox } from '../components/CardBox';
import { AppUsageChart } from '../components/PieCharts/AppUsageChart';
import { MetricTiles } from '../components/PieCharts/MetricTiles';
import { TaskList } from '../components/TaskList';
import { NewLogButton } from '../components/Timeline/NewLogButton';
import { Search } from '../components/Timeline/Search';
import { Timeline } from '../components/Timeline/Timeline';
import { TitleSearch } from '../components/Timeline/TitleSearch';
import { VisibleRange } from '../components/Timeline/VisibleRange';
import { TrackItemTabs } from '../components/TrackItemTable/TrackItemTabs';
import { useInterval } from '../hooks/intervalHook';
import { useStoreActions } from '../store/easyPeasy';

const BG_SYNC_DELAY_MS = 5000;

const ItemLabel = (props) => <Text fontSize="md" color={useColorModeValue('gray.700', 'gray.300')} {...props} />;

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

    return (
        <VStack p={4} gap={4} position="relative">
            <CardBox>
                <Flex>
                    <Search />
                    <Box p={1} pl={4} flex={1}>
                        <TitleSearch />
                    </Box>
                    <Box py={1}>
                        <NewLogButton />
                    </Box>
                </Flex>
                <Flex>
                    <Stack py={4} my={4} pr={4} pl={1}>
                        <ItemLabel>Task</ItemLabel>
                        <ItemLabel>Status</ItemLabel>
                        <ItemLabel>App</ItemLabel>
                    </Stack>
                    <Timeline />
                </Flex>
                <Flex alignItems="flex-end">
                    <MetricTiles />
                    <VisibleRange />
                </Flex>
            </CardBox>

            <CardBox title="App Usage">
                <AppUsageChart />
            </CardBox>
            <CardBox title="Tasks">
                <TaskList />
            </CardBox>
            <CardBox>
                <TrackItemTabs />
            </CardBox>
        </VStack>
    );
}
