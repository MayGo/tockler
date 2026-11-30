import { Box, Flex, Text, VStack } from '@chakra-ui/react';
import { DateTime } from 'luxon';
import { useContext, useEffect } from 'react';
import { RootContext } from '../../RootContext';
import { useNavigate } from 'react-router-dom';
import { SummaryContext } from '../../SummaryContext';
import { CALENDAR_MODE, DAY_MONTH_FORMAT } from '../../SummaryContext.util';
import { COLORS, convertDate, TIME_FORMAT_SHORT } from '../../constants';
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

// Narrow cells drop the colour square to make room: the word is what identifies the figure.
const Row = ({ color, label, value }: { color: string; label: string; value: string }) => (
    <Flex alignItems="center" gap={1.5} minW={0}>
        <Box display={{ base: 'none', lg: 'block' }}>
            <Dot color={color} />
        </Box>
        <Text as="span" color="fg.muted">
            {label}
        </Text>
        <Text as="span" whiteSpace="nowrap">
            {value}
        </Text>
    </Flex>
);

const sumValues = (summary: Record<string, number>) => Object.values(summary).reduce((total, ms) => total + ms, 0);

/** A figure for the whole month or year. Its colour square doubles as the key for the cells below. */
const PeriodTotal = ({ color, label, value }: { color: string; label: string; value: number }) => (
    <Flex alignItems="center" gap={1.5}>
        <Dot color={color} />
        <Text as="dt" color="fg.muted">
            {label}
        </Text>
        <Text as="dd" m={0} textStyle="md" fontWeight="semibold" whiteSpace="nowrap">
            {value > 0 ? formatDurationCompact(value) : '–'}
        </Text>
    </Flex>
);

const CellContent = ({
    summary,
    showHours,
    isFuture,
    workdayMs,
}: {
    summary: CellSummary;
    showHours: boolean;
    isFuture: boolean;
    workdayMs: number;
}) => (
    <VStack align="stretch" px={{ base: 2, lg: 3 }} pt={1} pb={2} gap={0.5} textStyle="xs">
        {showHours && summary.firstOnline && (
            <Text color="fg.muted" whiteSpace="nowrap">
                {summary.firstOnline} – {summary.lastOnline}
            </Text>
        )}
        {summary.online ? (
            <Row color={COLORS.green} label="Online" value={formatDurationCompact(summary.online)} />
        ) : null}
        {summary.tasks ? <Row color="brand.400" label="Tasks" value={formatDurationCompact(summary.tasks)} /> : null}
        {!summary.online && !summary.tasks && !isFuture && <Text color="fg.subtle">–</Text>}
        {/* Online time against the workday length, so long and short days stand out without reading. */}
        {showHours && summary.online && workdayMs > 0 ? (
            <Box h="4px" mt={1} borderRadius="full" bg="bg.muted" aria-hidden>
                <Box
                    h="100%"
                    borderRadius="full"
                    bg={COLORS.green}
                    w={`${Math.min(summary.online / workdayMs, 1) * 100}%`}
                />
            </Box>
        ) : null}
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
    const { workSettings } = useContext(RootContext);

    const onDateClicked = (date: DateTime) => {
        if (!date) {
            Logger.error('No date');
            return;
        }

        // A month opens its days here; a day opens in the timeline.
        if (selectedMode !== CALENDAR_MODE.MONTH) {
            setSelectedDate(date);
            setSelectedMode(CALENDAR_MODE.MONTH);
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
        return (
            <CellContent
                summary={getSummary(keyFor(value))}
                showHours={isMonthMode}
                isFuture={value > DateTime.now()}
                workdayMs={Number(workSettings.hoursToWork) * 60 * 60 * 1000}
            />
        );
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
                    <Flex
                        as="dl"
                        gap={4}
                        m={0}
                        alignItems="center"
                        aria-label={`Totals for ${selectedDate.toFormat(isMonthMode ? 'MMMM yyyy' : 'yyyy')}`}
                    >
                        <PeriodTotal color={COLORS.green} label="Online" value={sumValues(onlineSummary)} />
                        <PeriodTotal color="brand.400" label="Tasks" value={sumValues(logSummary)} />
                    </Flex>
                }
            />
            <Text textStyle="xs" color="fg.muted" px={4} py={2} borderTopWidth="1px" borderColor="border">
                {isMonthMode
                    ? `Select a day to open it in the timeline. The green bar is the day's online time against your ${workSettings.hoursToWork}-hour workday.`
                    : 'Select a month to see its days.'}
            </Text>
        </>
    );
};
