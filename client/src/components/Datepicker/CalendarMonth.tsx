import { Box, Flex, Grid } from '@chakra-ui/react';
import { chunk } from 'lodash';
import { Fragment } from 'react';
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
    /** Adds a column after Sunday with something about each week, given the week's days in this month. */
    weekCellRender?: (days: DateTime[]) => React.ReactNode;
}

const DAY_COLUMNS = 'repeat(7, minmax(0, 1fr))';
// The week column is a little narrower than a day. A narrow window shows the week's total under the week.
const WITH_WEEK_COLUMN = { base: DAY_COLUMNS, lg: `${DAY_COLUMNS} minmax(0, 0.9fr)` };

export const CalendarMonth = ({ year, month, dateCellRender, onDateClicked, weekCellRender }: MonthProps) => {
    const { dayLabelFormat, monthLabelFormat, weekdayLabelFormat, firstDayOfWeek } = useDatepickerContext();

    const { days, weekdayLabels } = useMonth({
        year,
        month,
        dayLabelFormat,
        monthLabelFormat,
        weekdayLabelFormat,
        firstDayOfWeek,
    });

    const columns = weekCellRender ? WITH_WEEK_COLUMN : DAY_COLUMNS;
    // useMonth pads only the start of the month; the rest of the last week is filled the same way.
    const cells: (DatepickerCalendarDay | null)[] = [
        ...days,
        ...Array.from({ length: (7 - (days.length % 7)) % 7 }, () => null),
    ];
    const weeks = chunk(cells, 7);

    return (
        <Box w="100%">
            <Grid templateColumns={columns}>
                {weekdayLabels.map((weekdayLabel: string) => (
                    <Flex key={weekdayLabel} css={calendarStyles.weekdayLabel}>
                        {weekdayLabel}
                    </Flex>
                ))}
                {weekCellRender && (
                    <Flex css={calendarStyles.weekdayLabel} display={{ base: 'none', lg: 'flex' }}>
                        Week
                    </Flex>
                )}
            </Grid>
            <Box
                css={calendarStyles.grid}
                role="group"
                aria-label="Days of the month. Use the arrow keys to move between days and Enter to open one in the timeline."
            >
                <Grid templateColumns={columns} gap="1px">
                    {weeks.map((week, weekIndex) => (
                        <Fragment key={weekIndex}>
                            {week.map((day, index) =>
                                day !== null && typeof day === 'object' ? (
                                    <DayBox
                                        date={day.date}
                                        key={`${day.dayLabel}-${index}`}
                                        day={day.dayLabel}
                                        // "Wednesday, 1 October", as the visible dates are written.
                                        srPrefix={DateTime.fromJSDate(day.date).toFormat('cccc,')}
                                        srMonth={DateTime.fromJSDate(day.date).toFormat('MMMM')}
                                        srSuffix={
                                            DateTime.fromJSDate(day.date) > DateTime.now()
                                                ? 'A day still to come.'
                                                : 'Open in timeline.'
                                        }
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
                            {weekCellRender && (
                                <Box
                                    css={calendarStyles.weekTotal}
                                    // In a narrow window the totals are a band across the grid: placed over their
                                    // own week, where they read as its heading and not as the next week's.
                                    gridRow={{ base: weekIndex * 2 + 1, lg: 'auto' }}
                                >
                                    {weekCellRender(
                                        week.flatMap((day) =>
                                            day !== null && typeof day === 'object'
                                                ? [DateTime.fromJSDate(day.date)]
                                                : [],
                                        ),
                                    )}
                                </Box>
                            )}
                        </Fragment>
                    ))}
                </Grid>
            </Box>
        </Box>
    );
};
