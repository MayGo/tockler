import { Grid, VStack } from '@chakra-ui/react';
import { CardBox } from '../components/CardBox';
import { LineChart } from '../components/LineCharts/LineChart';
import { PeriodTopList } from '../components/SummaryCalendar/PeriodTopList';
import { SummaryCalendar } from '../components/SummaryCalendar/SummaryCalendar';
import { useContext } from 'react';
import { SummaryContext, SummaryProvider } from '../SummaryContext';
import { CALENDAR_MODE } from '../SummaryContext.util';

const SummaryContent = () => {
    const { selectedMode } = useContext(SummaryContext);
    // A month has two charts, tall enough to carry the two lists beside them. A year has one short chart,
    // so there the lists go under it, side by side.
    const listsBeside = selectedMode === CALENDAR_MODE.MONTH;

    return (
        <VStack p={4} gap={4} alignItems="stretch">
            <CardBox p={0} position="relative" overflow="hidden">
                <SummaryCalendar />
            </CardBox>
            <Grid
                templateColumns={{
                    base: 'minmax(0, 1fr)',
                    xl: listsBeside ? 'minmax(0, 2fr) minmax(0, 1fr)' : 'minmax(0, 1fr)',
                }}
                gap={4}
                alignItems="stretch"
            >
                <CardBox position="relative">
                    <LineChart />
                </CardBox>
                <CardBox>
                    <PeriodTopList />
                </CardBox>
            </Grid>
        </VStack>
    );
};

export function SummaryPage() {
    return (
        <SummaryProvider>
            <SummaryContent />
        </SummaryProvider>
    );
}
