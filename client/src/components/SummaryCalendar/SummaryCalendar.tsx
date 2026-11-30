import { Box, Flex, Text, VisuallyHidden, VStack } from '@chakra-ui/react';
import { DateTime } from 'luxon';
import { useContext, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { SummaryContext } from '../../SummaryContext';
import { CALENDAR_MODE, DAY_MONTH_FORMAT } from '../../SummaryContext.util';
import { convertDate, TIME_FORMAT_SHORT } from '../../constants';
import { Logger } from '../../logger';
import { useStoreActions, useStoreState } from '../../store/easyPeasy';
import { formatDurationCompact } from '../../utils';
import { Calendar } from '../Datepicker/Calendar';
import { Loader } from '../Timeline/Loader';

interface CellSummary {
    firstOnline?: string;
    lastOnline?: string;
    online?: number;
    tasks?: number;
}

const Dot = ({ color }: { color: string }) => (
    <Box w="8px" h="8px" borderRadius="2px" bg={color} flexShrink={0} aria-hidden />
);

const Row = ({ color, label, value }: { color: string; label: string; value: string }) => (
    <Flex alignItems="center" gap={1.5} minW={0}>
        <Dot color={color} />
        <Text as="span" color="fg.muted" display={{ base: 'none', lg: 'inline' }}>
            {label}
        </Text>
        <VisuallyHidden display={{ base: 'inline', lg: 'none' }}>{label}</VisuallyHidden>
        <Text as="span" whiteSpace="nowrap">
            {value}
        </Text>
    </Flex>
);

const CellContent = ({ summary, showHours }: { summary: CellSummary; showHours: boolean }) => (
    <VStack align="stretch" px={3} pt={1} pb={2} gap={0.5} textStyle="xs">
        {showHours && summary.firstOnline && (
            <Text color="fg.muted" whiteSpace="nowrap">
                {summary.firstOnline} – {summary.lastOnline}
            </Text>
        )}
        {summary.online ? (
            <Row color="green.500" label="Online" value={formatDurationCompact(summary.online)} />
        ) : null}
        {summary.tasks ? <Row color="brand.400" label="Tasks" value={formatDurationCompact(summary.tasks)} /> : null}
    </VStack>
);

export const SummaryCalendar = () => {
    const timerange = useStoreState((state) => state.timerange);
    const loadTimerange = useStoreActions((state) => state.loadTimerange);

    const {
        selectedDate,
        setSelectedDate,
        selectedMode,
        setSelectedMode,
        logSummary,
        onlineSummary,
        onlineTimesSummary,
        isLoading,
    } = useContext(SummaryContext);

    const navigate = useNavigate();

    const onDateClicked = (date: DateTime) => {
        if (!date) {
            Logger.error('No date');
            return;
        }

        loadTimerange([date.startOf('day'), date.endOf('day')]);
        void navigate('/app/timeline');
    };

    useEffect(() => {
        setSelectedDate(timerange[0]);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const getSummary = (key: string): CellSummary => {
        const times = onlineTimesSummary[key];
        return {
            firstOnline: times ? convertDate(times.beginDate).toFormat(TIME_FORMAT_SHORT) : undefined,
            lastOnline: times ? convertDate(times.endDate).toFormat(TIME_FORMAT_SHORT) : undefined,
            online: onlineSummary[key],
            tasks: logSummary[key],
        };
    };

    const isMonthMode = selectedMode === CALENDAR_MODE.MONTH;
    const keyFor = (value: DateTime) => (isMonthMode ? value.toFormat(DAY_MONTH_FORMAT) : value.month.toString());

    const dateCellRender = (value: DateTime) => {
        if (isMonthMode && value.month !== selectedDate.month) {
            return null;
        }
        return <CellContent summary={getSummary(keyFor(value))} showHours={isMonthMode} />;
    };

    return (
        <>
            {isLoading && <Loader />}

            <Calendar
                selectedDate={selectedDate}
                dateCellRender={dateCellRender}
                onDateClicked={onDateClicked}
                setSelectedDate={setSelectedDate}
                selectedMode={selectedMode}
                setSelectedMode={setSelectedMode}
                focusedDate={timerange[0].toJSDate()}
                toolbarExtra={
                    <Flex as="ul" listStyleType="none" gap={3} textStyle="xs" color="fg.muted" aria-label="Key">
                        <Flex as="li" alignItems="center" gap={1.5}>
                            <Dot color="green.500" />
                            Online
                        </Flex>
                        <Flex as="li" alignItems="center" gap={1.5}>
                            <Dot color="brand.400" />
                            Tasks
                        </Flex>
                    </Flex>
                }
            />
        </>
    );
};
