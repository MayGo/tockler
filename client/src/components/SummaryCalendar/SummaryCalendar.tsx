import { Box, Button, ButtonGroup, Flex, Grid, Text, VisuallyHidden, VStack } from '@chakra-ui/react';
import { DateTime } from 'luxon';
import { useContext, useEffect } from 'react';
import { LuArrowDown, LuArrowUp } from 'react-icons/lu';
import { RootContext } from '../../RootContext';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { SummaryContext } from '../../SummaryContext';
import { CALENDAR_MODE, DAY_MODE, DAY_MONTH_FORMAT } from '../../SummaryContext.util';
import { yearToWrap } from '../Wrapped/season';
import { ComparisonText, formatComparison } from './PeriodComparison.util';
import { ReportMenu } from './ReportMenu';
import { getPeriodFigures, PeriodFigures, periodKeyLabel, sumSummary } from './SummaryCalendar.util';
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

// The same square as in the day cells, at every width. Between the `lg` and `xl` widths the week column is too
// narrow for the word beside a figure such as "35h 34m": the square says which it is, as it does in the day
// cells, and the word stays for screen readers.
const Row = ({ color, label, value }: { color: string; label: string; value: string }) => (
    <Flex alignItems="center" gap={1.5} minW={0}>
        <Dot color={color} />
        <Text as="span" color="fg.muted" srOnly={{ base: false, lg: true, xl: false }}>
            {label}
        </Text>
        <Text as="span" whiteSpace="nowrap">
            {value}
        </Text>
    </Flex>
);

// The figures share the card's width by what each has to hold: least for the count of days, most for the totals
// and the longest day with its date. They were set on the calendar's own columns for a while, which left a hole
// over one column and a label that wrapped. In a narrow window six columns cannot hold a comparison on one line,
// and the figures stand three to a row.
const MONTH_COLUMNS = {
    base: 'repeat(3, minmax(0, 1fr))',
    lg: 'minmax(0, 0.65fr) minmax(0, 1.1fr) minmax(0, 1fr) minmax(0, 1.1fr) minmax(0, 1.15fr) minmax(0, 1fr)', // From a laptop's width every figure has room in a column as wide as the others, as in the year view.
    xl: 'repeat(6, minmax(0, 1fr))',
};
// A year has five figures.
const YEAR_COLUMNS = {
    base: 'repeat(3, minmax(0, 1fr))',
    lg: 'repeat(5, minmax(0, 1fr))',
};
// With the grid's own padding, the first figure starts where the card's controls and its line of help start.
const FIGURE_INSET = 2;

interface FigureProps {
    label: string;
    value: string;
    /** What the value is measured against or belongs to, read on its line: "of 8h", "Thu 9 Oct". */
    detail?: string;
    /** How the figure differs from the period before, where that is known. */
    comparison?: ComparisonText | null;
    color?: string;
}

const COMPARISON_ARROWS = { up: LuArrowUp, down: LuArrowDown, same: null };

/**
 * How the figure differs from the period before, on one line that never breaks. Where the column is too
 * narrow for all of it, what it is compared with ("vs September") goes to a second line that is cut off:
 * the change itself stays whole, and the title gives the full text.
 */
const Comparison = ({ comparison }: { comparison: ComparisonText }) => {
    const Arrow = COMPARISON_ARROWS[comparison.direction];
    return (
        <Flex
            as="dd"
            m={0}
            minW={0}
            // One line of the `xs` text style. Anything that wraps lands under it and is not shown.
            h="1.125rem"
            overflow="hidden"
            flexWrap="wrap"
            alignContent="flex-start"
            alignItems="center"
            columnGap={1}
            textStyle="xs"
            color="fg.muted"
            fontVariantNumeric="tabular-nums"
            whiteSpace="nowrap"
            title={`${comparison.change} ${comparison.reference}`}
        >
            {Arrow ? (
                <>
                    <Flex as="span" flex="none" alignItems="center" gap={0.5}>
                        {/* The arrow says which way for the eye, and a word says it for a screen reader. The
                            sign beside the arrow said it twice. */}
                        <Arrow size={12} aria-hidden />
                        <VisuallyHidden>{comparison.direction === 'up' ? 'Up' : 'Down'} </VisuallyHidden>
                        {comparison.change.replace(/^[+−]/, '')}
                    </Flex>{' '}
                    <Text as="span" flex="none">
                        {comparison.reference}
                    </Text>
                </>
            ) : (
                // "Same as" means nothing without what follows it: one part, never cut in two.
                <Text as="span" flex="none">
                    {comparison.change} {comparison.reference}
                </Text>
            )}
        </Flex>
    );
};

/**
 * One figure for the whole month or year. A colour square, where given, is the key for the cells below.
 * The label, the value and the comparison under it each stand in a row all the figures share: a label on two
 * lines or a missing comparison leaves the values on one baseline.
 */
const Figure = ({ label, value, detail, comparison, color }: FigureProps) => (
    <Grid templateRows="subgrid" gridRow="span 3" minW={0} pl={FIGURE_INSET} pb={3}>
        {/* Against the value, as a column heading on two lines stands on the line under it. */}
        <Flex as="dt" alignSelf="end" alignItems="center" gap={1.5} textStyle="xs" color="fg.muted" textWrap="balance">
            {/* Square, then label: the order of every other key in the app. */}
            {color && <Dot color={color} />}
            {label}
        </Flex>
        {/* The detail is read with the value, "7h 8m of 8h", so it stands on the value's line. In a column
            too narrow for both it goes under the value whole. */}
        <Flex
            as="dd"
            m={0}
            alignItems="baseline"
            flexWrap="wrap"
            columnGap={1.5}
            fontVariantNumeric="tabular-nums"
            whiteSpace="nowrap"
        >
            <Text as="span" textStyle="lg" fontWeight="semibold">
                {value}
            </Text>
            {detail && (
                <>
                    {' '}
                    <Text as="span" textStyle="xs" color="fg.muted">
                        {detail}
                    </Text>
                </>
            )}
        </Flex>
        {comparison && <Comparison comparison={comparison} />}
    </Grid>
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
        {/* Online time against the workday length, so long and short days stand out without reading. The track
            is that workday: dark enough to see where it ends. */}
        {showHours && summary.online && workdayMs > 0 ? (
            <Box h="4px" mt={1} borderRadius="full" bg={{ base: '#B4B4C4', _dark: '#55556A' }} aria-hidden>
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

const clockHour = (hour: number) => `${String(hour).padStart(2, '0')}:00`;

interface DayModeSwitchProps {
    dayMode: DAY_MODE;
    onChange: (mode: DAY_MODE) => void;
}

/** Calendar days, or workdays that run on past midnight until the hour set in Settings. */
const DayModeSwitch = ({ dayMode, onChange }: DayModeSwitchProps) => (
    <ButtonGroup attached variant="outline" role="group" aria-label="Count days as">
        {[
            { mode: DAY_MODE.CALENDAR, label: 'Calendar day' },
            { mode: DAY_MODE.WORKDAY, label: 'Workday' },
        ].map(({ mode, label }) => (
            <Button
                key={mode}
                variant={dayMode === mode ? 'subtle' : 'outline'}
                aria-pressed={dayMode === mode}
                zIndex={dayMode === mode ? 1 : undefined}
                onClick={() => onChange(mode)}
            >
                {label}
            </Button>
        ))}
    </ButtonGroup>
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
        previousPeriod,
        isLoading,
        dayMode,
        setDayMode,
        dayStartHour,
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
    // No red or green for these: more hours are not better or worse. An arrow says which way each one went.
    const comparisonOf = (pick: (of: PeriodFigures) => number) =>
        previousPeriod &&
        formatComparison({
            current: pick(figures),
            previous: pick(previousPeriod.figures),
            label: previousPeriod.label,
        });
    const wrappedYear = yearToWrap(selectedDate.year, DateTime.now());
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
                toolbarExtra={
                    <Flex gap={2} alignItems="center" flexWrap="wrap">
                        <DayModeSwitch dayMode={dayMode} onChange={setDayMode} />
                        <Button variant="outline" asChild>
                            <RouterLink to={`/app/wrapped/${wrappedYear}`}>Wrapped {wrappedYear}</RouterLink>
                        </Button>
                        <ReportMenu selectedDate={selectedDate} mode={selectedMode} />
                    </Flex>
                }
                belowToolbar={
                    <>
                        <Grid
                            as="dl"
                            m={0}
                            pb={1}
                            templateColumns={isMonthMode ? MONTH_COLUMNS : YEAR_COLUMNS}
                            px={2}
                            columnGap="1px"
                            aria-label={`Figures for ${periodName}`}
                        >
                            <Figure
                                label={isMonthMode ? 'Days recorded' : 'Months recorded'}
                                value={String(figures.recorded)}
                            />
                            <Figure
                                // The largest numbers of the row, and so the longest comparison.
                                label="Online"
                                color={COLORS.green}
                                value={duration(figures.onlineTotal)}
                                comparison={comparisonOf((of) => of.onlineTotal)}
                            />
                            <Figure
                                // Of the days or months with something recorded: the first figure counts them.
                                label={isMonthMode ? 'Daily average' : 'Monthly average'}
                                value={duration(figures.average)}
                                detail={
                                    isMonthMode && workdayMs > 0 && figures.recorded > 0
                                        ? `of ${workSettings.hoursToWork}h`
                                        : undefined
                                }
                                comparison={comparisonOf((of) => of.average)}
                            />
                            <Figure
                                label="Tasks"
                                color={COLORS.tasks}
                                value={duration(figures.tasksTotal)}
                                comparison={comparisonOf((of) => of.tasksTotal)}
                            />
                            <Figure
                                label={`Longest ${unit}`}
                                value={duration(figures.longestMs)}
                                detail={longestLabel}
                            />
                            {isMonthMode && workdayMs > 0 && (
                                <Figure
                                    // The longest label of the row: one calendar column cannot hold it.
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
                                : 'Select a month to see its days.'}{' '}
                            {dayMode === DAY_MODE.WORKDAY
                                ? `Days run from ${clockHour(dayStartHour)} to ${clockHour(dayStartHour)}: time after midnight counts towards the day before.`
                                : 'Days run from midnight to midnight.'}
                        </Text>
                    </>
                }
            />
        </>
    );
};
