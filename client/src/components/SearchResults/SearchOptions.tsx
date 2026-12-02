import { Button, ButtonGroup, Flex, HStack, IconButton, Text } from '@chakra-ui/react';
import { Tooltip } from '../ui/tooltip';
import { OnDatesChangeProps } from '@datepicker-react/hooks';
import { DateTime, DurationLike } from 'luxon';
import { AiOutlineLeft, AiOutlineRight } from 'react-icons/ai';
import { Logger } from '../../logger';
import { DateRangeInput } from '../Datepicker';

enum RANGE_OPTIONS {
    WEEK,
    MONTH,
    MONTHS_3,
    YEAR,
    YEARS_3,
}

const RANGE_LENGTHS: Record<RANGE_OPTIONS, DurationLike> = {
    [RANGE_OPTIONS.WEEK]: { days: 7 },
    [RANGE_OPTIONS.MONTH]: { months: 1 },
    [RANGE_OPTIONS.MONTHS_3]: { months: 3 },
    [RANGE_OPTIONS.YEAR]: { years: 1 },
    [RANGE_OPTIONS.YEARS_3]: { years: 3 },
};

const rangeEndingToday = (range: RANGE_OPTIONS) => [
    // The range ends today and includes it, so a week is today and the six days before it.
    DateTime.now().startOf('day').minus(RANGE_LENGTHS[range]).plus({ days: 1 }),
    DateTime.now().endOf('day'),
];

export const SearchOptions = ({ setTimerange, timerange }) => {
    // A preset is marked only while the dates on screen are the ones it stands for.
    const localRange = [
        RANGE_OPTIONS.WEEK,
        RANGE_OPTIONS.MONTH,
        RANGE_OPTIONS.MONTHS_3,
        RANGE_OPTIONS.YEAR,
        RANGE_OPTIONS.YEARS_3,
    ].find((range) => {
        const [from, to] = rangeEndingToday(range);
        return timerange[0].hasSame(from, 'day') && timerange[1].hasSame(to, 'day');
    });

    const selectRange = (range: RANGE_OPTIONS) => setTimerange(rangeEndingToday(range));

    // The arrows step by the length of the range: a week moves a week, a single day a day.
    const rangeDays = Math.max(1, Math.round(timerange[1].diff(timerange[0]).as('days')));
    const stepLabel = rangeDays === 1 ? 'one day' : `${rangeDays} days`;

    const goBackOneDay = () => {
        setTimerange([timerange[0].minus({ days: rangeDays }), timerange[1].minus({ days: rangeDays })]);
    };

    const goForwardOneDay = () => {
        setTimerange([timerange[0].plus({ days: rangeDays }), timerange[1].plus({ days: rangeDays })]);
    };

    const handleOnDatesChange = (data: OnDatesChangeProps) => {
        Logger.debug('TIMERANGE:', data);

        const { startDate, endDate } = data;
        if (!startDate || !endDate) {
            return;
        }
        const newTimerange = [DateTime.fromJSDate(startDate).startOf('day'), DateTime.fromJSDate(endDate).endOf('day')];

        setTimerange(newTimerange);
    };

    const ranges = [
        { value: RANGE_OPTIONS.WEEK, label: 'Week' },
        { value: RANGE_OPTIONS.MONTH, label: 'Month' },
        { value: RANGE_OPTIONS.MONTHS_3, label: '3 months' },
        { value: RANGE_OPTIONS.YEAR, label: 'Year' },
        { value: RANGE_OPTIONS.YEARS_3, label: '3 years' },
    ];

    return (
        <Flex alignItems="center" gap={2} flexWrap="wrap" role="group" aria-label="Date range">
            <HStack gap={1.5}>
                <Tooltip content={`Move the range ${stepLabel} earlier`}>
                    <IconButton
                        onClick={goBackOneDay}
                        variant="outline"
                        aria-label={`Move the range ${stepLabel} earlier`}
                    >
                        <AiOutlineLeft />
                    </IconButton>
                </Tooltip>
                <DateRangeInput
                    startDate={timerange[0].toJSDate()}
                    endDate={timerange[1].toJSDate()}
                    onDatesChange={handleOnDatesChange}
                    maxBookingDate={new Date()}
                />
                <Tooltip content={`Move the range ${stepLabel} later`}>
                    <IconButton
                        onClick={goForwardOneDay}
                        variant="outline"
                        aria-label={`Move the range ${stepLabel} later`}
                    >
                        <AiOutlineRight />
                    </IconButton>
                </Tooltip>
            </HStack>
            <HStack gap={2}>
                <Text color="fg.muted" pl={{ base: 0, md: 2 }} whiteSpace="nowrap">
                    Last
                </Text>
                <ButtonGroup attached variant="outline">
                    {ranges.map(({ value, label }) => (
                        <Button
                            key={value}
                            onClick={() => selectRange(value)}
                            variant={localRange === value ? 'subtle' : 'outline'}
                            aria-pressed={localRange === value}
                            zIndex={localRange === value ? 1 : undefined}
                        >
                            {label}
                        </Button>
                    ))}
                </ButtonGroup>
            </HStack>
        </Flex>
    );
};
