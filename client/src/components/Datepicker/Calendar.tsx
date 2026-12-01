import { Box, Button, ButtonGroup, Flex, HStack, IconButton, Text } from '@chakra-ui/react';
import { Tooltip } from '../ui/tooltip';
import { useDatepicker } from '@datepicker-react/hooks';
import { DateTime } from 'luxon';

import { useEffect } from 'react';
import { AiOutlineLeft, AiOutlineRight } from 'react-icons/ai';
import { CALENDAR_MODE } from '../../SummaryContext.util';
import { CalendarMonth } from './CalendarMonth';
import { CalendarYear } from './CalendarYear';
import { DatepickerProvider } from './context/DatepickerContext';
import { MonthSelect } from './MonthSelect';
import { monthLabelFormatFn, weekdayLabelFormatShort } from './utils/formatters';
import { YearSelect } from './YearSelect';

export interface ICalendarProps {
    dateCellRender: (date: DateTime) => React.ReactNode;
    onDateClicked: (date: DateTime) => void;
    setSelectedDate: (date: DateTime) => void;
    selectedDate: DateTime;
    selectedMode: CALENDAR_MODE;
    setSelectedMode: (mode: CALENDAR_MODE) => void;
    focusedDate: Date;
    /** Shown in the toolbar, before the Month/Year switch. */
    toolbarExtra?: React.ReactNode;
    /** Shown between the toolbar and the grid. */
    belowToolbar?: React.ReactNode;
    /** Month view: a column after Sunday about each week, given the week's days in the month. */
    weekCellRender?: (days: DateTime[]) => React.ReactNode;
}

export const Calendar = ({
    selectedDate,
    dateCellRender,
    onDateClicked,
    setSelectedDate,
    selectedMode,
    setSelectedMode,
    focusedDate,
    toolbarExtra,
    belowToolbar,
    weekCellRender,
}: ICalendarProps) => {
    const inputDate = selectedDate.toJSDate();

    const dp = useDatepicker({
        onDatesChange: () => null,
        startDate: inputDate,
        endDate: inputDate,
        focusedInput: null,
        numberOfMonths: 1,
    });

    useEffect(() => {
        dp.onDateFocus(focusedDate);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [focusedDate]);

    const year = selectedDate.year;
    const month = selectedDate.month - 1; // Luxon months are 1-12, but we need 0-11 for the selects

    function goToPrevious() {
        const newDate = selectedDate.minus({ [selectedMode]: 1 });
        setSelectedDate(newDate);
        dp.onDateSelect(newDate.toJSDate());
    }

    function goToNext() {
        const newDate = selectedDate.plus({ [selectedMode]: 1 });
        setSelectedDate(newDate);
        dp.onDateSelect(newDate.toJSDate());
    }

    const onChangeYear = (event) => {
        const value = event.target.value;
        const newDate = selectedDate.set({ year: value });
        setSelectedDate(newDate);
        dp.onDateSelect(newDate.toJSDate());
    };

    const onChangeMonth = (event) => {
        const value = Number(event.target.value) + 1; // Convert back to 1-12 for Luxon
        const newDate = selectedDate.set({ month: value });
        setSelectedDate(newDate);
        dp.onDateSelect(newDate.toJSDate());
    };

    const isMonthView = selectedMode === CALENDAR_MODE.MONTH;

    const goToToday = () => {
        const today = DateTime.now();
        setSelectedDate(today);
        dp.onDateSelect(today.toJSDate());
    };

    return (
        <DatepickerProvider
            weekdayLabelFormat={weekdayLabelFormatShort}
            monthLabelFormat={monthLabelFormatFn}
            {...dp}
            focusedDate={focusedDate}
        >
            <Box w="full">
                <Flex justifyContent="space-between" alignItems="center" gap={3} flexWrap="wrap" p={4}>
                    {/* What the page is about comes first, as on the timeline: the period, then how to change it. */}
                    <Text as="h2" textStyle="lg" fontWeight="semibold" whiteSpace="nowrap" mr={1}>
                        {/* A narrow window has room for the short month name beside the controls. */}
                        <Box as="span" display={{ base: 'none', lg: 'inline' }}>
                            {selectedDate.toFormat(isMonthView ? 'MMMM yyyy' : 'yyyy')}
                        </Box>
                        <Box as="span" display={{ base: 'inline', lg: 'none' }}>
                            {selectedDate.toFormat(isMonthView ? 'MMM yyyy' : 'yyyy')}
                        </Box>
                    </Text>
                    <HStack gap={1.5}>
                        <Tooltip content={isMonthView ? 'Previous month' : 'Previous year'}>
                            <IconButton
                                onClick={goToPrevious}
                                variant="outline"
                                aria-label={isMonthView ? 'Previous month' : 'Previous year'}
                            >
                                <AiOutlineLeft />
                            </IconButton>
                        </Tooltip>
                        {isMonthView && <MonthSelect value={month} onChange={onChangeMonth} />}
                        <YearSelect value={year} onChange={onChangeYear} />
                        <Tooltip content={isMonthView ? 'Next month' : 'Next year'}>
                            <IconButton
                                onClick={goToNext}
                                variant="outline"
                                aria-label={isMonthView ? 'Next month' : 'Next year'}
                            >
                                <AiOutlineRight />
                            </IconButton>
                        </Tooltip>
                        <Button variant="outline" ml={1.5} onClick={goToToday}>
                            {isMonthView ? 'This month' : 'This year'}
                        </Button>
                    </HStack>
                    <Box flex="1" />
                    {toolbarExtra && (
                        <Box order={{ base: 1, lg: 0 }} flexBasis={{ base: '100%', lg: 'auto' }}>
                            {toolbarExtra}
                        </Box>
                    )}
                    <ButtonGroup attached variant="outline" role="group" aria-label="Calendar view">
                        <Button
                            variant={isMonthView ? 'subtle' : 'outline'}
                            aria-pressed={isMonthView}
                            zIndex={isMonthView ? 1 : undefined}
                            onClick={() => setSelectedMode(CALENDAR_MODE.MONTH)}
                        >
                            Month
                        </Button>
                        <Button
                            variant={!isMonthView ? 'subtle' : 'outline'}
                            aria-pressed={!isMonthView}
                            zIndex={!isMonthView ? 1 : undefined}
                            onClick={() => setSelectedMode(CALENDAR_MODE.YEAR)}
                        >
                            Year
                        </Button>
                    </ButtonGroup>
                </Flex>
                {belowToolbar}
                {isMonthView && (
                    <CalendarMonth
                        year={year}
                        month={month}
                        dateCellRender={dateCellRender}
                        onDateClicked={onDateClicked}
                        weekCellRender={weekCellRender}
                    />
                )}
                {!isMonthView && (
                    <CalendarYear year={year} dateCellRender={dateCellRender} onDateClicked={onDateClicked} />
                )}
            </Box>
        </DatepickerProvider>
    );
};
