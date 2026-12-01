import { Grid, VStack } from '@chakra-ui/react';
import { CardBox } from '../components/CardBox';
import { LineChart } from '../components/LineCharts/LineChart';
import { PeriodTopList } from '../components/SummaryCalendar/PeriodTopList';
import { SummaryCalendar } from '../components/SummaryCalendar/SummaryCalendar';
import { SummaryProvider } from '../SummaryContext';

export function SummaryPage() {
    return (
        <SummaryProvider>
            <VStack p={4} gap={4} alignItems="stretch">
                <CardBox p={0} position="relative" overflow="hidden">
                    <SummaryCalendar />
                </CardBox>
                {/* The charts keep most of the width; what the time went to sits beside them when there is room. */}
                <Grid
                    templateColumns={{ base: 'minmax(0, 1fr)', xl: 'minmax(0, 2fr) minmax(0, 1fr)' }}
                    gap={4}
                    alignItems="start"
                >
                    <CardBox position="relative">
                        <LineChart />
                    </CardBox>
                    <CardBox>
                        <PeriodTopList />
                    </CardBox>
                </Grid>
            </VStack>
        </SummaryProvider>
    );
}
