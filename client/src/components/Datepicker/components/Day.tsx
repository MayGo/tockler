import { Box, Button } from '@chakra-ui/react';
import { isEndDate, isStartDate, useDay } from '@datepicker-react/hooks';
import { useMemo, useRef } from 'react';
import { OnDayRenderType, useDatepickerContext } from '../context/DatepickerContext';
import { useStyleProps } from '../context/StylesContext';
import { DayState, DayStyles } from '../types';
import { dayAriaLabelFormatFn } from '../utils/formatters';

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
                _disabled: { color: 'fg.subtle', cursor: 'not-allowed' },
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
                tabIndex={tabIndex}
                ref={dayRef}
                disabled={disabledDate}
                data-testid="Day"
                aria-label={dayAriaLabelFormatFn(date)}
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
            </Button>
        </Box>
    );
}
