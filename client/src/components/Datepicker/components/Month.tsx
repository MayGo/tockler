import { Box, Flex, SimpleGrid, Text } from '@chakra-ui/react';
import { useMonth } from '@datepicker-react/hooks';
import { useId } from 'react';

import { useDatepickerContext } from '../context/DatepickerContext';
import { useStyleProps } from '../context/StylesContext';
import { MonthStyles } from '../types';
import { dayKey, entryDay, toWeeks, weekdayNames } from '../utils/gridKeys';
import { Day } from './Day';

export interface MonthProps {
    year: number;
    month: number;
}

export const Month = ({ year, month }: MonthProps) => {
    const styleProps = useStyleProps<MonthStyles>({
        monthContainer: {},
        monthMonthLabel: {
            justifyContent: 'center',
            fontWeight: 'semibold',
            mb: 3,
            fontSize: 'sm',
        },
        monthWeekdayLabel: {
            justifyContent: 'center',
            color: 'fg.subtle',
            mb: 1,
            fontSize: 'xs',
        },
        monthDayGrid: {
            rowGap: '2px',
        },
        emptyDay: {},
    });

    const {
        dayLabelFormat,
        monthLabelFormat,
        weekdayLabelFormat,
        firstDayOfWeek,
        isDateBlocked,
        startDate,
        endDate,
        activeDay,
        today,
    } = useDatepickerContext();

    const { days, weekdayLabels, monthLabel } = useMonth({
        year,
        month,
        dayLabelFormat,
        monthLabelFormat,
        weekdayLabelFormat,
        firstDayOfWeek,
    });

    const labelId = useId();
    const weekdays = weekdayNames(firstDayOfWeek);
    const weeks = toWeeks(days);

    // One day of the month takes Tab, and the arrow keys move from there: the day the focus was last on, else
    // the selected day, else today, else the first day that can be chosen.
    const tabStop = entryDay({
        days: days.flatMap((day) => (typeof day === 'object' ? [day.date] : [])),
        preferred: [activeDay, startDate, endDate, today],
        isDisabled: isDateBlocked,
    });
    const tabStopKey = tabStop ? dayKey(tabStop) : null;

    return (
        <Box {...styleProps.monthContainer}>
            <Flex {...styleProps.monthMonthLabel}>
                <Text id={labelId}>{monthLabel}</Text>
            </Flex>
            {/* A grid of weeks under weekday headers, named by its month, so a screen reader says where a day is. */}
            <Box role="grid" aria-labelledby={labelId}>
                <SimpleGrid columns={7} role="row">
                    {weekdayLabels.map((weekdayLabel: string, index: number) => (
                        <Flex
                            key={weekdayLabel}
                            role="columnheader"
                            aria-label={weekdays[index]}
                            {...styleProps.monthWeekdayLabel}
                        >
                            <Text>{weekdayLabel}</Text>
                        </Flex>
                    ))}
                </SimpleGrid>
                <SimpleGrid {...styleProps.monthDayGrid} columns={1} role="rowgroup">
                    {weeks.map((week, weekIndex) => (
                        <SimpleGrid key={weekIndex} columns={7} role="row">
                            {week.map((day, index) =>
                                day ? (
                                    <Day
                                        date={day.date}
                                        key={`${day.dayLabel}-${index}`}
                                        day={day.dayLabel}
                                        isTabStop={dayKey(day.date) === tabStopKey}
                                    />
                                ) : (
                                    // A blank before the 1st or after the last day is still a cell of its row.
                                    <Box key={index} role="gridcell" />
                                ),
                            )}
                        </SimpleGrid>
                    ))}
                </SimpleGrid>
            </Box>
        </Box>
    );
};
