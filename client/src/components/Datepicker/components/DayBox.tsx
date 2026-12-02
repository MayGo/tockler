import { Box, Text, VisuallyHidden } from '@chakra-ui/react';
import { isEndDate, isStartDate, useDay } from '@datepicker-react/hooks';
import { DateTime } from 'luxon';
import { LuChartGantt } from 'react-icons/lu';
import { useDatepickerContext } from '../context/DatepickerContext';
import { CalendarDayVariant } from '../CalendarStyle';
import { DayWrapper } from './DayWrapper';

interface DayProps {
    day: string;
    date: Date;
    children: React.ReactNode;
    /** Read by screen readers before and after what the cell shows. */
    srPrefix?: string;
    srSuffix?: string;
    /** Read after the day number, so the date is heard day first. */
    srMonth?: string;
    isToday?: boolean;
    /** After today: nothing can have been recorded yet. */
    isFuture?: boolean;
    onDateClicked: (date: DateTime) => void;
}

function getVariant({ isSelected, isWithinHoverRange, isFirst, isLast }): CalendarDayVariant {
    if (!isSelected && !isWithinHoverRange) return 'normal';
    if (isSelected) return 'selected';
    if (isWithinHoverRange) return 'rangeHover';
    if (isFirst || isLast) return 'firstOrLast';

    return 'normal';
}
export function DayBox({
    day,
    date,
    onDateClicked,
    children,
    srPrefix,
    srSuffix,
    srMonth,
    isToday = false,
    isFuture = false,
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
            onClick={isFuture ? undefined : () => onDateClicked(DateTime.fromJSDate(date))}
            onKeyDown={onKeyDown}
            onMouseEnter={onMouseEnter}
            tabIndex={tabIndex}
            title={isFuture ? undefined : 'Open this day in the timeline'}
            aria-disabled={isFuture || undefined}
            disabled={disabledDate}
            aria-current={isToday ? 'date' : undefined}
            data-future={isFuture || undefined}
        >
            <Box px={{ base: 2, lg: 3 }} pt={2}>
                {srPrefix && <VisuallyHidden>{srPrefix} </VisuallyHidden>}
                <Text
                    as="span"
                    fontWeight="semibold"
                    {...(isToday
                        ? {
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              minW: 6,
                              h: 6,
                              // Two pixels taller than a line of text above and below: taken back, so the
                              // figures under it start where they do in the cells beside it.
                              my: '-2px',
                              px: 1.5,
                              // In a narrow window the cell's padding is small; the badge stays inside it.
                              mx: { base: -0.5, lg: -1.5 },
                              borderRadius: 'full',
                              bg: 'brand.solid',
                              color: 'white',
                          }
                        : {})}
                >
                    {day}
                </Text>
                {srMonth && <VisuallyHidden> {srMonth}</VisuallyHidden>}
            </Box>
            {children}
            {srSuffix && <VisuallyHidden> {srSuffix}</VisuallyHidden>}
            <Box className="open-hint" position="absolute" top={2} right={2} color="fg.muted" aria-hidden>
                {/* The Timeline page's icon: where selecting the day leads. */}
                <LuChartGantt />
            </Box>
        </DayWrapper>
    );
}
