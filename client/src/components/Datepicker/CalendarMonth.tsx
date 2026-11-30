import { Box, Flex, SimpleGrid } from '@chakra-ui/react';
import { CalendarDay as DatepickerCalendarDay, useMonth } from '@datepicker-react/hooks';
import { DateTime } from 'luxon';
import { calendarStyles } from './CalendarStyle';

import { DayBox } from './components/DayBox';
import { useDatepickerContext } from './context/DatepickerContext';

export interface MonthProps {
    year: number;
    month: number;
    dateCellRender: (date: DateTime) => React.ReactNode;
    onDateClicked: (date: DateTime) => void;
}

export const CalendarMonth = ({ year, month, dateCellRender, onDateClicked }: MonthProps) => {
    const { dayLabelFormat, monthLabelFormat, weekdayLabelFormat, firstDayOfWeek } = useDatepickerContext();

    const { days, weekdayLabels } = useMonth({
        year,
        month,
        dayLabelFormat,
        monthLabelFormat,
        weekdayLabelFormat,
        firstDayOfWeek,
    });

    return (
        <Box w="100%">
            <SimpleGrid columns={7}>
                {weekdayLabels.map((weekdayLabel: string) => (
                    <Flex key={weekdayLabel} css={calendarStyles.weekdayLabel}>
                        {weekdayLabel}
                    </Flex>
                ))}
            </SimpleGrid>
            <Box
                css={calendarStyles.grid}
                role="group"
                aria-label="Days of the month. Use the arrow keys to move between days and Enter to open one in the timeline."
            >
                <SimpleGrid rowGap="1px" columnGap="1px" columns={7}>
                    {days.map((day: DatepickerCalendarDay, index: number) =>
                        typeof day === 'object' ? (
                            <DayBox
                                date={day.date}
                                key={`${day.dayLabel}-${index}`}
                                day={day.dayLabel}
                                srPrefix={DateTime.fromJSDate(day.date).toFormat('cccc, MMMM')}
                                srSuffix="Open in timeline."
                                isToday={DateTime.fromJSDate(day.date).hasSame(DateTime.now(), 'day')}
                                isFuture={DateTime.fromJSDate(day.date) > DateTime.now()}
                                onDateClicked={onDateClicked}
                            >
                                {dateCellRender(DateTime.fromJSDate(day.date))}
                            </DayBox>
                        ) : (
                            <Box key={index} css={calendarStyles.emptyDay} />
                        ),
                    )}
                    {/* useMonth pads only the start of the month; fill the rest of the last week the same way. */}
                    {Array.from({ length: (7 - (days.length % 7)) % 7 }, (_, i) => (
                        <Box key={`trailing-${i}`} css={calendarStyles.emptyDay} />
                    ))}
                </SimpleGrid>
            </Box>
        </Box>
    );
};
