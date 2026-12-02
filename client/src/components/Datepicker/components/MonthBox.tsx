import { Box, Text, VisuallyHidden } from '@chakra-ui/react';
import { isEndDate, isStartDate, useDay } from '@datepicker-react/hooks';
import { DateTime } from 'luxon';
import { LuChevronRight } from 'react-icons/lu';
import { useDatepickerContext } from '../context/DatepickerContext';
import { CalendarDayVariant } from '../CalendarStyle';
import { DayWrapper } from './DayWrapper';

interface DayProps {
    month: string;
    date: Date;
    children: React.ReactNode;
    /** Read by screen readers before and after what the cell shows. */
    srPrefix?: string;
    srSuffix?: string;
    isToday?: boolean;
    /** After today: nothing can have been recorded yet. */
    isFuture?: boolean;
    /** A past month with nothing recorded. */
    isEmpty?: boolean;
    onDateClicked: (date: DateTime) => void;
}

function getVariant({ isSelected, isWithinHoverRange, isFirst, isLast }): CalendarDayVariant {
    if (!isSelected && !isWithinHoverRange) return 'normal';
    if (isSelected) return 'selected';
    if (isWithinHoverRange) return 'rangeHover';
    if (isFirst || isLast) return 'firstOrLast';

    return 'normal';
}
export function MonthBox({
    month,
    date,
    onDateClicked,
    children,
    srPrefix,
    srSuffix,
    isToday = false,
    isFuture = false,
    isEmpty = false,
}: DayProps) {
    const {
        focusedDate,
        isDateFocused,
        isDateHovered,
        isDateBlocked,
        isFirstOrLastSelectedDate,
        onDateSelect,
        onDateFocus,
        onDateHover,
        startDate,
        endDate,
    } = useDatepickerContext();

    const dayProps = useDay({
        date,
        focusedDate,
        isDateFocused,
        isDateSelected: isDateFocused,
        isDateHovered,
        isDateBlocked,
        isFirstOrLastSelectedDate,
        onDateFocus,
        onDateSelect,
        onDateHover,
    });

    const { onKeyDown, onMouseEnter, tabIndex, isSelected, isWithinHoverRange, disabledDate } = dayProps;

    const isFirst = isStartDate(date, startDate);
    const isLast = isEndDate(date, endDate);

    const variant = getVariant({
        isSelected,
        isWithinHoverRange,
        isFirst,
        isLast,
    });

    return (
        <DayWrapper
            variant={variant}
            onClick={() => onDateClicked(DateTime.fromJSDate(date))}
            onKeyDown={onKeyDown}
            onMouseEnter={onMouseEnter}
            tabIndex={tabIndex}
            title="Open this month in the timeline"
            minHeight="5.375rem"
            disabled={disabledDate}
            aria-current={isToday ? 'date' : undefined}
            data-future={isFuture || undefined}
            data-empty={isEmpty || undefined}
            boxShadow={isToday ? 'inset 0 0 0 2px var(--chakra-colors-brand-solid)' : undefined}
        >
            <Box px={{ base: 2, lg: 3 }} pt={2}>
                {srPrefix && <VisuallyHidden>{srPrefix} </VisuallyHidden>}
                {/* The current month carries the same filled badge as today's cell in the month view. */}
                <Text
                    as="span"
                    fontWeight="semibold"
                    {...(isToday
                        ? {
                              display: 'inline-flex',
                              alignItems: 'center',
                              h: 6,
                              px: 2,
                              mx: { base: -0.5, lg: -2 },
                              borderRadius: 'full',
                              bg: 'brand.solid',
                              color: 'white',
                          }
                        : {})}
                >
                    {month}
                </Text>
            </Box>
            {children}
            {srSuffix && <VisuallyHidden> {srSuffix}</VisuallyHidden>}
            <Box className="open-hint" position="absolute" top={2} right={2} color="fg.muted" aria-hidden>
                <LuChevronRight />
            </Box>
        </DayWrapper>
    );
}
