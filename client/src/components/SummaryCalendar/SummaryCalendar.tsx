import { Box, Flex, Grid, Text, VisuallyHidden, VStack } from '@chakra-ui/react';
import { DateTime } from 'luxon';
import { useContext, useEffect } from 'react';
import { RootContext } from '../../RootContext';
import { useNavigate } from 'react-router-dom';
import { SummaryContext } from '../../SummaryContext';
import { CALENDAR_MODE, DAY_MONTH_FORMAT } from '../../SummaryContext.util';
import { getPeriodFigures, periodKeyLabel, sumSummary } from './SummaryCalendar.util';
import { COLORS, convertDate, TASKS_SERIES_SWATCH, TIME_FORMAT_SHORT } from '../../constants';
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

// The Tasks square is outlined, as its bars are in the charts below.
const Dot = ({ color }: { color: string }) => (
    <Box
        w="8px"
        h="8px"
        borderRadius="2px"
        flexShrink={0}
        aria-hidden
        css={color === COLORS.tasks ? TASKS_SERIES_SWATCH : { background: color }}
    />
);

// The same square as in the day cells, at every width.
const Row = ({ color, label, value }: { color: string; label: string; value: string }) => (
    <Flex alignItems="center" gap={1.5} minW={0}>
        <Dot color={color} />
        <Text as="span" color="fg.muted">
            {label}
        </Text>
        <Text as="span" whiteSpace="nowrap">
            {value}
        </Text>
    </Flex>
);

/** One figure for the whole month or year. A colour square, where given, is the key for the cells below. */
const Figure = ({ label, value, detail, color }: { label: string; value: string; detail?: string; color?: string }) => (
    <Box minW={0}>
        <Flex as="dt" alignItems="center" gap={1.5} textStyle="xs" color="fg.muted" whiteSpace="nowrap">
            {/* Square, then label: the order of every other key in the app. */}
            {color && <Dot color={color} />}
            {label}
        </Flex>
        <Flex as="dd" m={0} alignItems="baseline" gap={1.5} whiteSpace="nowrap">
            <Text as="span" textStyle="lg" fontWeight="semibold" fontVariantNumeric="tabular-nums">
                {value}
            </Text>
            {detail && (
                <Text as="span" textStyle="xs" color="fg.muted">
                    {detail}
                </Text>
            )}
        </Flex>
    </Box>
);

const NO_VALUE = '–';

const duration = (ms: number) => (ms > 0 ? formatDurationCompact(ms) : NO_VALUE);

const WeekTotal = ({ week, online, tasks }: { week: number; online: number; tasks: number }) => (
    <Flex
        direction={{ base: 'row', lg: 'column' }}
        alignItems={{ base: 'center', lg: 'stretch' }}
        columnGap={4}
        rowGap={0.5}
        px={{ base: 2, lg: 3 }}
        py={{ base: 1, lg: 2 }}
        textStyle="xs"
    >
        <Text color="fg.muted" fontWeight="medium" lineHeight="1.5rem" whiteSpace="nowrap">
            Week {week}
        </Text>
        {online > 0 || tasks > 0 ? (
            <>
                <Row color={COLORS.green} label="Online" value={duration(online)} />
                <Row color={COLORS.tasks} label="Tasks" value={duration(tasks)} />
            </>
        ) : (
            <Text color="fg.subtle">{NO_VALUE}</Text>
        )}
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
        {/* Online time is the cell's main figure; the square is the key the figures above the calendar give. */}
        {summary.online ? (
            <Flex alignItems="center" gap={1.5} minW={0}>
                <Dot color={COLORS.green} />
                <VisuallyHidden>Online</VisuallyHidden>
                <Text
                    as="span"
                    textStyle="sm"
                    fontWeight="semibold"
                    whiteSpace="nowrap"
                    fontVariantNumeric="tabular-nums"
                >
                    {formatDurationCompact(summary.online)}
                </Text>
            </Flex>
        ) : null}
        {/* The same square as in the figures above and the week totals: one key for task time on the page. */}
        {summary.tasks ? (
            <Flex alignItems="center" gap={1.5} minW={0}>
                <Dot color={COLORS.tasks} />
                <VisuallyHidden>Tasks</VisuallyHidden>
                <Text as="span" whiteSpace="nowrap" fontVariantNumeric="tabular-nums">
                    {formatDurationCompact(summary.tasks)}
                </Text>
            </Flex>
        ) : null}
        {showHours && summary.firstOnline && (
            <Text color="fg.muted" whiteSpace="nowrap">
                {summary.firstOnline}–{summary.lastOnline}
            </Text>
        )}
        {!summary.online && !summary.tasks && !isFuture && (
            <>
                <Text color="fg.subtle" aria-hidden>
                    –
                </Text>
                <VisuallyHidden>No activity recorded.</VisuallyHidden>
            </>
        )}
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

    const workdayMs = Number(workSettings.hoursToWork) * 60 * 60 * 1000;
    const figures = getPeriodFigures(onlineSummary, logSummary, isMonthMode ? workdayMs : 0);
    const unit = isMonthMode ? 'day' : 'month';
    const figureCount = isMonthMode && workdayMs > 0 ? 6 : 5;
    const periodName = selectedDate.toFormat(isMonthMode ? 'MMMM yyyy' : 'yyyy');
    const longestLabel = figures.longestKey ? periodKeyLabel(figures.longestKey, selectedDate.year) : undefined;

    const weekCellRender = (days: DateTime[]) => {
        const first = days[0];
        if (!first) {
            return null;
        }
        const keys = days.map((day) => day.toFormat(DAY_MONTH_FORMAT));
        return (
            <WeekTotal
                week={first.weekNumber}
                online={sumSummary(onlineSummary, keys)}
                tasks={sumSummary(logSummary, keys)}
            />
        );
    };

    return (
        <>
            {isLoading && <Loader />}

            <Calendar
                selectedDate={selectedDate}
                dateCellRender={dateCellRender}
                // A month of the past with no online time and no tasks.
                isEmptyMonth={(value) =>
                    value <= DateTime.now() && !onlineSummary[keyFor(value)] && !logSummary[keyFor(value)]
                }
                onDateClicked={onDateClicked}
                setSelectedDate={setSelectedDate}
                selectedMode={selectedMode}
                setSelectedMode={setSelectedMode}
                focusedDate={timerange[0].toJSDate()}
                weekCellRender={weekCellRender}
                belowToolbar={
                    <>
                        <Grid
                            as="dl"
                            m={0}
                            px={4}
                            pb={4}
                            // Even rows at any width: three to a row, or all in one when the window is wide.
                            templateColumns={{
                                base: 'repeat(3, minmax(0, 1fr))',
                                xl: `repeat(${figureCount}, minmax(0, 1fr))`,
                            }}
                            columnGap={6}
                            rowGap={3}
                            aria-label={`Figures for ${periodName}`}
                        >
                            <Figure
                                label={isMonthMode ? 'Days recorded' : 'Months recorded'}
                                value={String(figures.recorded)}
                            />
                            <Figure label="Online" color={COLORS.green} value={duration(figures.onlineTotal)} />
                            <Figure
                                label={`Average per recorded ${unit}`}
                                value={duration(figures.average)}
                                detail={
                                    isMonthMode && workdayMs > 0 && figures.recorded > 0
                                        ? `of ${workSettings.hoursToWork}h planned`
                                        : undefined
                                }
                            />
                            <Figure label="Tasks" color={COLORS.tasks} value={duration(figures.tasksTotal)} />
                            <Figure
                                label={`Longest ${unit}`}
                                value={duration(figures.longestMs)}
                                detail={longestLabel}
                            />
                            {isMonthMode && workdayMs > 0 && (
                                <Figure
                                    label={`Days of ${workSettings.hoursToWork} hours or more`}
                                    value={String(figures.reachedWorkday)}
                                    detail={figures.recorded > 0 ? `of ${figures.recorded}` : undefined}
                                />
                            )}
                        </Grid>
                        {/* Above the cells it is about, so it is read before they are. */}
                        <Text textStyle="xs" color="fg.muted" px={4} pb={2}>
                            {isMonthMode
                                ? `Select a day to open it in the timeline. The green bar is the day's online time against your ${workSettings.hoursToWork}-hour workday.`
                                : 'Select a month to see its days.'}
                        </Text>
                    </>
                }
            />
        </>
    );
};
