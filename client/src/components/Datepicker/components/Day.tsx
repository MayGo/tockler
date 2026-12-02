import { Box, Button } from '@chakra-ui/react';
import { isEndDate, isStartDate, useDay } from '@datepicker-react/hooks';
import { useMemo, useRef } from 'react';
import { OnDayRenderType, useDatepickerContext } from '../context/DatepickerContext';
import { useStyleProps } from '../context/StylesContext';
import { DayState, DayStyles } from '../types';
import { dayAriaLabelFormatFn } from '../utils/formatters';
import { COLORS } from '../../../constants';
import { useRecordedDays } from '../../../services/recordedDays';

function getColor<T>(
    { isSelected, isWithinHoverRange, isFirst, isLast }: OnDayRenderType,
    { base, normal, rangeHover, selected, firstOrLast, first, last }: DayState<T>,
) {
    let style = base;
    if (!isSelected && !isWithinHoverRange) style = { ...style, ...normal };
    if (isSelected) style = { ...style, ...selected };
    if (isWithinHoverRange) style = { ...style, ...rangeHover };
    if (isFirst || isLast) style = { ...style, ...firstOrLast };
    if (isFirst) style = { ...style, ...first };
    if (isLast) style = { ...style, ...last };
    return style;
}

interface DayProps {
    day: string;
    date: Date;
}

export function Day({ day, date }: DayProps) {
    const dayRef = useRef<any>(null);

    const {
        focusedDate,
        isDateFocused,
        isDateSelected,
        isDateHovered,
        isDateBlocked,
        isFirstOrLastSelectedDate,
        onDateSelect,
        onDateFocus,
        onDateHover,
        onDayRender,
        startDate,
        endDate,
        activeMonths,
    } = useDatepickerContext();

    const dayProps = useDay({
        date,
        focusedDate,
        isDateFocused,
        isDateSelected,
        isDateHovered,
        isDateBlocked,
        isFirstOrLastSelectedDate,
        onDateFocus,
        onDateSelect,
        onDateHover,
        dayRef,
    });

    const {
        onClick,
        onKeyDown,
        onMouseEnter,
        tabIndex,
        isSelectedStartOrEnd,
        isSelected,
        isWithinHoverRange,
        disabledDate,
    } = dayProps;

    // The library makes every day a tab stop while no day has focus, e.g. after the months change. One day is
    // enough to enter the grid, and the arrow keys move from there: the selected day when it is on show,
    // otherwise the first day of the first month.
    const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
    const firstMonth = activeMonths[0];
    const selectedIsShown =
        !!startDate &&
        activeMonths.some((month) => month.year === startDate.getFullYear() && month.month === startDate.getMonth());
    const isEntryDay =
        selectedIsShown && startDate
            ? sameDay(date, startDate)
            : date.getDate() === 1 &&
              !!firstMonth &&
              date.getMonth() === firstMonth.month &&
              date.getFullYear() === firstMonth.year;

    const styleProps = useStyleProps<DayStyles>({
        day: {
            base: {
                height: '36px',
                width: '36px',
                minWidth: 'unset',
                fontSize: 'sm',
                color: 'fg',
                borderRadius: 'md',
                background: 'transparent',
                cursor: 'pointer',
                outline: '0',
                _focusVisible: {
                    outline: '2px solid',
                    outlineColor: 'brand.focusRing',
                    outlineOffset: '-2px',
                },
                // Fainter than a past day with nothing recorded, so the calendar shows where today ends.
                _disabled: { color: 'fg.subtle', opacity: 0.45, cursor: 'not-allowed' },
            },
            normal: {
                _hover: { background: 'bg.muted' },
            },
            rangeHover: {
                _hover: { background: 'brand.muted' },
            },
            selected: {
                _hover: { background: 'brand.muted' },
            },
            firstOrLast: {
                color: 'white',
                fontWeight: 'semibold',
                background: 'brand.solid',
                _hover: { background: 'brand.emphasized' },
            },
            first: {},
            last: {},
        },
        dayContainer: {
            base: {
                height: '36px',
                width: '36px',
            },
            normal: {},
            rangeHover: { background: 'brand.subtle' },
            selected: { background: 'brand.subtle' },
            firstOrLast: { background: 'brand.subtle' },
            first: { borderLeftRadius: 'md' },
            last: { borderRightRadius: 'md' },
        },
    });

    const isFirst = isStartDate(date, startDate);
    const isLast = isEndDate(date, endDate);

    // Days with time recorded carry a dot and the others are quieter, so an empty day is not a surprise.
    const recordedDays = useRecordedDays(date.getFullYear(), date.getMonth() + 1);
    const hasRecords = recordedDays?.has(date.getDate()) ?? false;
    const isKnownEmpty = recordedDays !== null && !hasRecords && !disabledDate;

    const containerStyle = useMemo(
        () =>
            getColor(
                {
                    isFirst,
                    isLast,
                    isSelected,
                    isWithinHoverRange,
                    isSelectedStartOrEnd,
                    disabledDate,
                },
                {
                    base: styleProps.dayContainer.base,
                    normal: styleProps.dayContainer.normal,
                    rangeHover: styleProps.dayContainer.rangeHover,
                    selected: styleProps.dayContainer.selected,
                    first: styleProps.dayContainer.first,
                    last: styleProps.dayContainer.last,
                    firstOrLast: styleProps.dayContainer.firstOrLast,
                },
            ),
        [isFirst, isLast, isSelected, isWithinHoverRange, isSelectedStartOrEnd, disabledDate, styleProps],
    );

    const buttonStyle = useMemo(
        () =>
            getColor(
                {
                    isFirst,
                    isLast,
                    isSelected,
                    isWithinHoverRange,
                    isSelectedStartOrEnd,
                    disabledDate,
                },
                {
                    base: styleProps.day.base,
                    normal: styleProps.day.normal,
                    rangeHover: styleProps.day.rangeHover,
                    selected: styleProps.day.selected,
                    first: styleProps.day.first,
                    last: styleProps.day.last,
                    firstOrLast: styleProps.day.firstOrLast,
                },
            ),
        [isFirst, isLast, isSelected, isWithinHoverRange, isSelectedStartOrEnd, disabledDate, styleProps],
    );

    return (
        <Box {...containerStyle}>
            <Button
                {...buttonStyle}
                onClick={onClick}
                onKeyDown={onKeyDown}
                onMouseEnter={onMouseEnter}
                tabIndex={focusedDate === null ? (isEntryDay ? 0 : -1) : tabIndex}
                ref={dayRef}
                disabled={disabledDate}
                data-testid="Day"
                aria-label={`${dayAriaLabelFormatFn(date)}${
                    recordedDays === null || disabledDate ? '' : hasRecords ? ', time recorded' : ', nothing recorded'
                }`}
                position="relative"
                {...(isKnownEmpty && !isFirst && !isLast ? { color: 'fg.muted' } : {})}
                aria-pressed={isSelectedStartOrEnd || undefined}
                type="button"
                unstyled
            >
                {typeof onDayRender === 'function'
                    ? onDayRender(date, {
                          isFirst,
                          isLast,
                          isSelected,
                          isWithinHoverRange,
                          isSelectedStartOrEnd,
                          disabledDate,
                      })
                    : day}
                {hasRecords && (
                    <Box
                        position="absolute"
                        bottom="3px"
                        left="50%"
                        ml="-2.5px"
                        w="5px"
                        h="5px"
                        borderRadius="full"
                        bg={isFirst || isLast ? 'white' : COLORS.green}
                        aria-hidden
                    />
                )}
            </Button>
        </Box>
    );
}
