import { Box, Button, mergeRefs, Stack, StackSeparator, Text, useBreakpointValue } from '@chakra-ui/react';
import { END_DATE, FocusedInput, getInputValue, OnDatesChangeProps, START_DATE } from '@datepicker-react/hooks';
import { ElementType, KeyboardEvent, Ref, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Input, InputProps } from './components';
import { StylesProvider, StylesProviderProps, useStyleProps } from './context/StylesContext';
import { Datepicker, DatepickerElement, DatepickerProps } from './Datepicker';
import { dateRangeInputPhrases, DateRangeInputPhrases } from './phrases';
import { DateRangeInputStyles, InputDate } from './types';
import { defaultDisplayFormat } from './utils/formatters';

export interface DateRangeInputProps extends Partial<StylesProviderProps>, Partial<DatepickerProps> {
    startDateInputProps?: Partial<InputProps>;
    endDateInputProps?: Partial<InputProps>;
    phrases?: DateRangeInputPhrases;
    showDivider?: boolean;
    placement?: 'top' | 'bottom';
    onFocusChange?: (focusedInput: FocusedInput) => void;
    endIcon?: ElementType;
    endId?: string;
    endName?: string;
    endPlaceholder?: string;
    endRef?: Ref<HTMLInputElement>;
    endShowCalendarIcon?: boolean;
    startIcon?: ElementType;
    startId?: string;
    startName?: string;
    startPlaceholder?: string;
    startRef?: Ref<HTMLInputElement>;
    startShowCalendarIcon?: boolean;
    allowEditableInputs?: boolean;
    /** Shows one field while the range starts and ends on the same day. On unless turned off. */
    collapseSameDay?: boolean;
}

const isSameDay = (first: InputDate, second: InputDate) =>
    !!first && !!second && first.toDateString() === second.toDateString();

export const DateRangeInput = (props: DateRangeInputProps) => {
    const {
        endDate: endDateProp = null,
        startDate: startDateProp = null,
        focusedInput: focusedInputProp = null,
        displayFormat = defaultDisplayFormat,
        endShowCalendarIcon = true,
        isDateBlocked = () => false,
        minBookingDays = 1,
        phrases = dateRangeInputPhrases,
        placement = 'bottom',
        showClose = true,
        showDivider = false,
        showResetDates = true,
        showSelectedDates = true,
        startShowCalendarIcon = true,
        onClose = () => {},
        onDatesChange = () => {},
        onFocusChange = () => {},
        styles: customStyles,
        overwriteDefaultStyles,
        startIcon,
        startId,
        startName,
        startPlaceholder,
        startRef,
        endId,
        endName,
        endRef,
        endIcon,
        endPlaceholder,
        changeActiveMonthOnSelect,
        dayLabelFormat,
        exactMinBookingDays,
        firstDayOfWeek,
        initialVisibleMonth,
        maxBookingDate,
        minBookingDate,
        monthLabelFormat,
        numberOfMonths,
        onDayRender,
        unavailableDates,
        weekdayLabelFormat,
        allowEditableInputs,
        collapseSameDay = true,
    } = props;

    const datepickerRef = useRef<DatepickerElement>(null);
    // The fields are comboboxes; while the calendar is open each names it as the element it controls.
    const calendarId = useId();
    const titleId = useId();
    const datepickerWrapperRef = useRef<HTMLDivElement>(null);
    const calendarRef = useRef<HTMLDivElement>(null);
    const startInputRef = useRef<HTMLInputElement>(null);
    const endInputRef = useRef<HTMLInputElement>(null);
    const startInputRefs = useMemo(() => mergeRefs(startRef, startInputRef), [startRef]);
    const endInputRefs = useMemo(() => mergeRefs(endRef, endInputRef), [endRef]);
    // True only while the focus is being put back on a field, which must not open the calendar again.
    const restoringFocusRef = useRef(false);
    // Set when the calendar is opened from the keyboard: the focus goes to its days once they are drawn.
    const focusGridOnOpenRef = useRef(false);

    const [startDate, setStartDate] = useState<InputDate>(startDateProp);
    const [endDate, setEndDate] = useState<InputDate>(endDateProp);
    const [focusedInput, setFocusedInput] = useState<FocusedInput>(focusedInputProp);
    const isOpen = focusedInput !== null;
    // Two fields are for a range of days. One day needs one field, until the user asks for a range.
    const [wantsRange, setWantsRange] = useState(!isSameDay(startDateProp, endDateProp));
    const single = collapseSameDay && !wantsRange;

    // The dates arrive as new objects on every render of the parent, so the effect follows their values.
    const startTime = startDateProp?.getTime() ?? null;
    const endTime = endDateProp?.getTime() ?? null;
    useEffect(() => {
        const start = startTime === null ? null : new Date(startTime);
        const end = endTime === null ? null : new Date(endTime);
        setStartDate(start);
        setEndDate(end);
        setWantsRange(!isSameDay(start, end));
    }, [startTime, endTime]);

    const styleProps = useStyleProps<DateRangeInputStyles>({
        dateRangeInputContainer: { gap: 1.5 },
        dateRangeInputDivider: {},
    });

    useEffect(() => {
        if (typeof window !== 'undefined') {
            window.addEventListener('click', onClickOutsideHandler);
        }
        return () => {
            window.removeEventListener('click', onClickOutsideHandler);
        };
    });

    useEffect(() => {
        if (isOpen && focusGridOnOpenRef.current) {
            focusGridOnOpenRef.current = false;
            datepickerRef.current?.focusGrid?.();
        }
    }, [isOpen]);

    // The calendar goes away together with whatever has the focus inside it. The focus then goes back to the
    // field the calendar belongs to, as it does when any dialog closes, and is not lost to the top of the page.
    function keepFocusOnClose() {
        if (!calendarRef.current?.contains(document.activeElement)) {
            return;
        }
        const field = !single && focusedInput === END_DATE ? endInputRef.current : startInputRef.current;
        restoringFocusRef.current = true;
        field?.focus();
        restoringFocusRef.current = false;
    }

    function openFor(input: FocusedInput) {
        if (!restoringFocusRef.current) {
            handleOnFocusChange(input);
        }
    }

    function handleOnFocusChange(_focusedInput: FocusedInput) {
        if (_focusedInput === null) {
            keepFocusOnClose();
        }
        setFocusedInput(_focusedInput);
        onFocusChange(_focusedInput);
        if (_focusedInput === null) {
            if (!startDate || !endDate) {
                // A range left half chosen is dropped: the fields show the dates still in effect.
                setStartDate(startDateProp);
                setEndDate(endDateProp);
                setWantsRange(!isSameDay(startDateProp, endDateProp));
            } else {
                // Closing with one day chosen goes back to the single field.
                setWantsRange(!isSameDay(startDate, endDate));
            }
        }
    }

    function handleOnDatesChange(data: OnDatesChangeProps) {
        if (single) {
            // One click picks the day: it is both ends of the range.
            const day = data.startDate ?? data.endDate;
            if (!day) {
                return;
            }
            keepFocusOnClose();
            setStartDate(day);
            setEndDate(day);
            setFocusedInput(null);
            onFocusChange(null);
            onDatesChange({ startDate: day, endDate: day, focusedInput: null });
            return;
        }

        setStartDate(data.startDate);
        setEndDate(data.endDate);
        setFocusedInput(data.focusedInput);

        if (!data.focusedInput) {
            keepFocusOnClose();
            setWantsRange(!isSameDay(data.startDate, data.endDate));
            onDatesChange(data);
        }
    }

    // A range starts fresh: the next click is its first day, the one after its last.
    function startRange() {
        setWantsRange(true);
        setEndDate(null);
        setFocusedInput(START_DATE);
    }

    function onClickOutsideHandler(event: Event) {
        const wrapper = datepickerWrapperRef.current;
        // The path is fixed when the click happens. The clicked element itself may be gone by now: a button in
        // the calendar that re-renders it would otherwise count as a click outside.
        if (focusedInput !== null && wrapper && !event.composedPath().includes(wrapper)) {
            handleOnFocusChange(null);
        }
    }

    function handleOnClose() {
        handleOnFocusChange(null);
        onClose();
    }

    function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
        if (event.key === 'Escape' && isOpen) {
            // The key closes the calendar and nothing else the page may close on Escape.
            event.stopPropagation();
            handleOnClose();
        }
    }

    // Arrow down, or Enter in a field that is not typed in, takes the keyboard into the calendar's days and
    // opens the calendar first when it is closed. Tab reaches them too, after the buttons above them.
    function handleFieldKeyDown(event: KeyboardEvent<HTMLInputElement>, input: FocusedInput) {
        const opens = event.key === 'ArrowDown' || (event.key === 'Enter' && !allowEditableInputs);
        if (!opens || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
            return;
        }
        event.preventDefault();
        // The date library listens for arrow keys on the window and would mark a day of its own.
        event.stopPropagation();
        if (isOpen) {
            datepickerRef.current?.focusGrid?.();
        } else {
            focusGridOnOpenRef.current = true;
            handleOnFocusChange(input);
        }
    }

    function handleInputChange(date: InputDate) {
        // The input reports null for text it cannot parse; that selects nothing.
        if (date && datepickerRef.current?.onDateSelect) {
            datepickerRef.current.onDateSelect(date);
        }
    }

    const isMobile = useBreakpointValue({ base: true, md: false });
    const vertical = props.vertical || isMobile;

    return (
        <StylesProvider styles={customStyles} overwriteDefaultStyles={overwriteDefaultStyles}>
            <Box position="relative" ref={datepickerWrapperRef} onKeyDown={handleKeyDown}>
                <Stack
                    direction={isMobile ? 'column' : 'row'}
                    separator={showDivider ? <StackSeparator {...styleProps.dateRangeInputDivider} /> : undefined}
                    {...styleProps.dateRangeInputContainer}
                    data-testid="DateRangeInputGrid"
                    alignItems="center"
                >
                    {single ? (
                        <Input
                            iconComponent={startIcon}
                            id={startId || 'startDate'}
                            name={startName || 'startDate'}
                            placeholder={phrases.singleDateAriaLabel}
                            ref={startInputRefs}
                            showCalendarIcon={startShowCalendarIcon}
                            aria-label={phrases.singleDateAriaLabel}
                            aria-controls={isOpen ? calendarId : undefined}
                            dateFormat={displayFormat}
                            isActive={focusedInput !== null}
                            onChange={handleInputChange}
                            onClick={() => openFor(START_DATE)}
                            onKeyDown={(event) => handleFieldKeyDown(event, START_DATE)}
                            value={getInputValue(startDate, displayFormat, '')}
                            allowEditableInputs={allowEditableInputs}
                        />
                    ) : (
                        <>
                            <Input
                                iconComponent={startIcon}
                                id={startId || 'startDate'}
                                name={startName || 'startDate'}
                                placeholder={startPlaceholder || phrases.startDatePlaceholder}
                                ref={startInputRefs}
                                showCalendarIcon={startShowCalendarIcon}
                                aria-label={phrases.startDateAriaLabel}
                                aria-controls={isOpen ? calendarId : undefined}
                                dateFormat={displayFormat}
                                isActive={focusedInput === START_DATE}
                                onChange={handleInputChange}
                                onClick={() => openFor(START_DATE)}
                                onKeyDown={(event) => handleFieldKeyDown(event, START_DATE)}
                                value={getInputValue(startDate, displayFormat, '')}
                                allowEditableInputs={allowEditableInputs}
                            />
                            <Text color="fg.subtle" aria-hidden>
                                –
                            </Text>
                            <Input
                                id={endId || 'endDate'}
                                name={endName || 'endDate'}
                                ref={endInputRefs}
                                iconComponent={endIcon}
                                placeholder={endPlaceholder || phrases.endDatePlaceholder}
                                showCalendarIcon={endShowCalendarIcon}
                                aria-label={phrases.endDateAriaLabel}
                                aria-controls={isOpen ? calendarId : undefined}
                                dateFormat={displayFormat}
                                disableAccessibility={focusedInput === START_DATE}
                                isActive={focusedInput === END_DATE}
                                onChange={handleInputChange}
                                onClick={() => openFor(!startDate ? START_DATE : END_DATE)}
                                onKeyDown={(event) => handleFieldKeyDown(event, !startDate ? START_DATE : END_DATE)}
                                value={getInputValue(endDate, displayFormat, '')}
                                allowEditableInputs={allowEditableInputs}
                            />
                        </>
                    )}
                </Stack>
                <Box
                    position="absolute"
                    top={placement === 'top' ? undefined : vertical ? '76px' : '38px'}
                    bottom={placement === 'bottom' ? undefined : vertical ? '76px' : '38px'}
                    width="max-content"
                    zIndex={20}
                    id={calendarId}
                    ref={calendarRef}
                >
                    {focusedInput !== null && (
                        <Datepicker
                            ref={datepickerRef}
                            startDate={startDate}
                            endDate={endDate}
                            focusedInput={focusedInput}
                            onClose={handleOnClose}
                            onDatesChange={handleOnDatesChange}
                            changeActiveMonthOnSelect={changeActiveMonthOnSelect}
                            dayLabelFormat={dayLabelFormat}
                            exactMinBookingDays={exactMinBookingDays}
                            firstDayOfWeek={firstDayOfWeek}
                            initialVisibleMonth={initialVisibleMonth}
                            isDateBlocked={isDateBlocked}
                            maxBookingDate={maxBookingDate}
                            minBookingDate={minBookingDate}
                            minBookingDays={minBookingDays}
                            monthLabelFormat={monthLabelFormat}
                            numberOfMonths={vertical ? 1 : numberOfMonths}
                            onDayRender={onDayRender}
                            phrases={phrases}
                            unavailableDates={unavailableDates}
                            displayFormat={displayFormat}
                            showClose={showClose}
                            showResetDates={showResetDates && !single}
                            showSelectedDates={showSelectedDates}
                            header={
                                single ? (
                                    <Text as="h2" id={titleId} fontWeight="semibold" lineHeight="2rem">
                                        {phrases.singleDateTitle}
                                    </Text>
                                ) : undefined
                            }
                            labelledBy={single ? titleId : undefined}
                            footer={
                                single ? (
                                    <Button variant="outline" onClick={startRange}>
                                        {phrases.chooseRange}
                                    </Button>
                                ) : undefined
                            }
                            vertical={vertical}
                            weekdayLabelFormat={weekdayLabelFormat}
                        />
                    )}
                </Box>
            </Box>
        </StylesProvider>
    );
};
