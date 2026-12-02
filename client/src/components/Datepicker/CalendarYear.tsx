import { Box, SimpleGrid } from '@chakra-ui/react';
import { DateTime } from 'luxon';
import { calendarStyles } from './CalendarStyle';
import { MonthBox } from './components/MonthBox';
import { useDatepickerContext } from './context/DatepickerContext';

export interface YearProps {
    year: number;
    dateCellRender: (date: DateTime) => React.ReactNode;
    onDateClicked: (date: DateTime) => void;
    /** True for a past month with nothing recorded: drawn quietly, so the months with data stand out. */
    isEmptyMonth?: (date: DateTime) => boolean;
}

export const CalendarYear = ({ year, dateCellRender, onDateClicked, isEmptyMonth }: YearProps) => {
    const { monthLabelFormat } = useDatepickerContext();

    const months = Array.from({ length: 12 }, (_, i) => {
        return DateTime.fromObject({ year, month: i + 1, day: 1 });
    });

    return (
        <Box w="100%">
            <Box css={calendarStyles.separator} />
            <Box css={calendarStyles.grid}>
                <SimpleGrid rowGap="1px" columnGap="1px" columns={{ base: 3, lg: 4, xl: 6 }}>
                    {months.map((month: DateTime) => (
                        <MonthBox
                            date={month.toJSDate()}
                            key={month.month}
                            month={monthLabelFormat(month.toJSDate())}
                            srSuffix={`${year}. Open in timeline.`}
                            isToday={month.hasSame(DateTime.now(), 'month')}
                            isFuture={month > DateTime.now()}
                            isEmpty={isEmptyMonth?.(month) ?? false}
                            onDateClicked={onDateClicked}
                        >
                            {dateCellRender(month)}
                        </MonthBox>
                    ))}
                </SimpleGrid>
            </Box>
        </Box>
    );
};
