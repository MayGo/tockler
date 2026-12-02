import { Box, Flex, HStack, Stack, useBreakpointValue } from '@chakra-ui/react';
import { END_DATE, MonthType, START_DATE, useDatepicker, UseDatepickerProps } from '@datepicker-react/hooks';
import { forwardRef, KeyboardEvent, ReactNode, Ref, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { ActionButton, CloseButton, Month, ResetDatesButton, SelectedDate } from './components';
import { DatepickerFormatProps, DatepickerProvider } from './context/DatepickerContext';
import { StylesProvider, StylesProviderProps, useStyleProps } from './context/StylesContext';
import { DatepickerPhrases, datepickerPhrases } from './phrases';
import { DatepickerComponentStyles } from './types';
import {
    dayLabelFormatFn,
    defaultDisplayFormat,
    monthYearLabelFormatFn,
    weekdayLabelFormatFn,
} from './utils/formatters';
import { dayKey, moveDay, pageToShow } from './utils/gridKeys';
import { ArrowForwardIcon } from '../ui/icons';
import { COLORS } from '../../constants';

// The month arrows are the size of a day cell, so they are as easy to hit as the days.
const MONTH_BUTTON = {
    size: 'sm',
    h: 8,
    minW: 8,
    color: 'fg',
    css: { '& svg': { width: '1.125rem', height: '1.125rem' } },
} as const;

export interface DatepickerElement {
    onDateSelect?: (date: Date) => void;
    /** Puts the keyboard focus on the selected day, or on the day Tab would reach first. */
    focusGrid?: () => void;
}

const sameDay = (first: Date, second: Date) => dayKey(first) === dayKey(second);

export interface DatepickerProps
    extends Partial<StylesProviderProps>, Partial<DatepickerFormatProps>, Partial<UseDatepickerProps> {
    displayFormat?: string;
    onClose?: () => void;
    onDayRender?: (date: Date) => ReactNode;
    phrases?: DatepickerPhrases;
    showClose?: boolean;
    showResetDates?: boolean;
    showSelectedDates?: boolean;
    vertical?: boolean;
    /** Shown above the months in place of the selected dates. */
    header?: ReactNode;
    /** The id of a heading in `header` that names the calendar. Without it the name comes from the phrases. */
    labelledBy?: string;
    /** Shown under the months, before the reset button. */
    footer?: ReactNode;
}

export const Datepicker = forwardRef((props: DatepickerProps, ref: Ref<DatepickerElement>) => {
    const {
        changeActiveMonthOnSelect,
        dayLabelFormat,
        displayFormat = defaultDisplayFormat,
        endDate = null,
        exactMinBookingDays = false,
        firstDayOfWeek,
        focusedInput = null,
        initialVisibleMonth,
        isDateBlocked = () => false,
        maxBookingDate,
        minBookingDate,
        minBookingDays = 1,
        monthLabelFormat,
        numberOfMonths = 2,
        onClose = () => {},
        onDatesChange = () => {},
        onDayRender,
        overwriteDefaultStyles,
        phrases = datepickerPhrases,
        showClose = true,
        showResetDates = true,
        showSelectedDates = true,
        startDate = null,
        styles: customStyles,
        unavailableDates = [],
        weekdayLabelFormat,
        header,
        labelledBy,
        footer,
    } = props;

    const dp = useDatepicker({
        changeActiveMonthOnSelect,
        endDate,
        exactMinBookingDays,
        firstDayOfWeek,
        focusedInput,
        initialVisibleMonth,
        isDateBlocked,
        maxBookingDate,
        minBookingDate,
        minBookingDays,
        numberOfMonths,
        onDatesChange,
        startDate,
        unavailableDates,
    });

    const monthGridRef = useRef<HTMLDivElement>(null);

    useImperativeHandle(ref, () => ({
        onDateSelect: (date: Date) => {
            dp.onDateSelect(date);
        },
        focusGrid: () => {
            const months = monthGridRef.current;
            const day =
                months?.querySelector<HTMLElement>('[aria-selected="true"] [data-day]:not(:disabled)') ??
                months?.querySelector<HTMLElement>('[data-day][tabindex="0"]');
            day?.focus();
        },
    }));

    // Each month is a grid with one tab stop. The arrow keys move the focus from day to day, here and not in
    // the date library: the library turns the calendar on every move into the second month.
    const [activeDay, setActiveDay] = useState<Date | null>(null);
    // The calendar is on screen for a moment at a time, so the day it opened on is today throughout.
    const [today] = useState(() => new Date());
    // The day to focus once it is drawn. It may be in a month the calendar has yet to turn to.
    const pendingFocusRef = useRef<string | null>(null);

    function handleDayFocus(date: Date) {
        setActiveDay((current) => (current && sameDay(current, date) ? current : date));
    }

    function handleDayKeyDown(event: KeyboardEvent<HTMLButtonElement>, from: Date) {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
            return;
        }
        const target = moveDay({
            from,
            key: event.key,
            firstDayOfWeek: dp.firstDayOfWeek,
            isDisabled: dp.isDateBlocked,
        });
        if (!target) {
            return;
        }
        // The key is spent here. The page does not scroll, and the date library's own listener for arrow keys
        // on the window does not run: it would set the months back and undo the turn below.
        event.preventDefault();
        event.stopPropagation();
        if (sameDay(target, from)) {
            return;
        }
        const page = pageToShow(target, dp.activeMonths);
        if (page === 'next') {
            dp.goToNextMonthsByOneMonth();
        } else if (page === 'previous') {
            dp.goToPreviousMonthsByOneMonth();
        }
        pendingFocusRef.current = dayKey(target);
        setActiveDay(target);
    }

    useEffect(() => {
        const key = pendingFocusRef.current;
        if (!key) {
            return;
        }
        pendingFocusRef.current = null;
        monthGridRef.current?.querySelector<HTMLElement>(`[data-day="${key}"]`)?.focus();
    });

    // With two months on show and the selected day in the latest month that can be picked, the second month
    // would hold nothing but days that cannot be chosen. The calendar then opens one month back.
    const { activeMonths, goToPreviousMonthsByOneMonth } = dp;
    const openedRef = useRef(false);
    useEffect(() => {
        if (openedRef.current) {
            return;
        }
        openedRef.current = true;
        const lastMonth = activeMonths[activeMonths.length - 1];
        if (activeMonths.length > 1 && maxBookingDate && lastMonth && lastMonth.date > maxBookingDate) {
            goToPreviousMonthsByOneMonth();
        }
    }, [activeMonths, goToPreviousMonthsByOneMonth, maxBookingDate]);

    function scrollTopToMonthGrid() {
        if (monthGridRef && monthGridRef.current && vertical) {
            monthGridRef.current.scrollTop = 0;
        }
    }

    function _goToNextMonths() {
        dp.goToNextMonths();
        scrollTopToMonthGrid();
    }

    function _goToPreviousMonths() {
        dp.goToPreviousMonths();
        scrollTopToMonthGrid();
    }

    const isMobile = useBreakpointValue({ base: true, md: false });
    const vertical = props.vertical || isMobile;

    const styleProps = useStyleProps<DatepickerComponentStyles>({
        datepickerContainer: {
            background: 'bg.panel',
            borderWidth: '1px',
            borderColor: 'border',
            borderRadius: 'lg',
            position: 'relative',
            width: 'fit-content',
            shadow: 'lg',
            p: 4,
            zIndex: 20,
        },
        monthsWrapper: {
            gap: [0, 6],
        },
        buttonsWrapper: {
            gap: 2,
        },
        arrowIcon: {
            color: 'fg.subtle',
        },
        datepickerHeader: {
            justifyContent: 'space-between',
            pt: 3,
            alignItems: 'center',
        },
    });

    return (
        <StylesProvider styles={customStyles} overwriteDefaultStyles={overwriteDefaultStyles}>
            <DatepickerProvider
                activeDay={activeDay}
                activeMonths={dp.activeMonths}
                dayLabelFormat={dayLabelFormat || dayLabelFormatFn}
                displayFormat={displayFormat}
                endDate={endDate}
                firstDayOfWeek={dp.firstDayOfWeek}
                focusedDate={dp.focusedDate}
                focusedInput={focusedInput}
                goToDate={dp.goToDate}
                goToNextMonths={_goToNextMonths}
                goToNextMonthsByOneMonth={dp.goToNextMonthsByOneMonth}
                goToNextYear={dp.goToNextYear}
                goToPreviousMonths={_goToPreviousMonths}
                goToPreviousMonthsByOneMonth={dp.goToPreviousMonthsByOneMonth}
                goToPreviousYear={dp.goToPreviousYear}
                hoveredDate={dp.hoveredDate}
                isDateBlocked={dp.isDateBlocked}
                isDateFocused={dp.isDateFocused}
                isDateHovered={dp.isDateHovered}
                isDateSelected={dp.isDateSelected}
                isEndDate={dp.isEndDate}
                isFirstOrLastSelectedDate={dp.isFirstOrLastSelectedDate}
                isStartDate={dp.isStartDate}
                monthLabelFormat={monthLabelFormat || monthYearLabelFormatFn}
                numberOfMonths={dp.numberOfMonths}
                onDateFocus={dp.onDateFocus}
                onDateHover={dp.onDateHover}
                onDateSelect={dp.onDateSelect}
                onDayFocus={handleDayFocus}
                onDayKeyDown={handleDayKeyDown}
                onDayRender={onDayRender}
                onResetDates={dp.onResetDates}
                phrases={phrases}
                startDate={startDate}
                today={today}
                weekdayLabelFormat={weekdayLabelFormat || weekdayLabelFormatFn}
            >
                <Box
                    {...styleProps.datepickerContainer}
                    role="dialog"
                    aria-labelledby={labelledBy}
                    aria-label={labelledBy ? undefined : phrases.dialogLabel}
                >
                    {showClose && <CloseButton onClick={onClose} />}

                    {header && (
                        <Box mb={3} pr={8}>
                            {header}
                        </Box>
                    )}
                    {!header && showSelectedDates && (
                        <Box mb={4} pr={8}>
                            <HStack data-testid="SelectedDatesGrid">
                                <SelectedDate
                                    label={phrases.datepickerStartDateLabel}
                                    date={startDate}
                                    isFocused={focusedInput === START_DATE}
                                />
                                <Flex justifyContent="center" alignItems="center">
                                    <ArrowForwardIcon {...styleProps.arrowIcon} />
                                </Flex>
                                <SelectedDate
                                    label={phrases.datepickerEndDateLabel}
                                    date={endDate}
                                    isFocused={focusedInput === END_DATE}
                                />
                            </HStack>
                        </Box>
                    )}
                    <Box position="relative">
                        {/* Before the days in the document, as on screen: the arrows change what the grid shows. */}
                        <Box position="absolute" top={0} left={0} zIndex={1}>
                            <ActionButton
                                direction="left"
                                {...MONTH_BUTTON}
                                variant="ghost"
                                onClick={_goToPreviousMonths}
                                tooltipLabel="Previous month"
                            />
                        </Box>
                        <Box position="absolute" top={0} right={0} zIndex={1}>
                            <ActionButton
                                direction="right"
                                {...MONTH_BUTTON}
                                variant="ghost"
                                onClick={_goToNextMonths}
                                tooltipLabel="Next month"
                            />
                        </Box>
                        <Stack
                            overflow={vertical ? 'auto' : undefined}
                            data-testid="MonthGrid"
                            direction={vertical ? 'column' : 'row'}
                            ref={monthGridRef}
                            padding={1}
                            {...styleProps.monthsWrapper}
                            onMouseLeave={() => {
                                if (dp.hoveredDate) {
                                    dp.onDateHover(null);
                                }
                            }}
                        >
                            {dp.activeMonths.map((month: MonthType) => (
                                <Month
                                    key={`month-${month.year}-${month.month}`}
                                    year={month.year}
                                    month={month.month}
                                />
                            ))}
                        </Stack>

                        <Flex {...styleProps.datepickerHeader} justifyContent="space-between" gap={4}>
                            <Flex alignItems="center" gap={1.5} textStyle="xs" color="fg.muted" whiteSpace="nowrap">
                                <Box w="5px" h="5px" borderRadius="full" bg={COLORS.green} aria-hidden />
                                Time recorded
                            </Flex>
                            {footer}
                            {showResetDates && (
                                <ResetDatesButton onResetDates={dp.onResetDates} text={phrases.resetDates} />
                            )}
                        </Flex>
                    </Box>
                </Box>
            </DatepickerProvider>
        </StylesProvider>
    );
});
