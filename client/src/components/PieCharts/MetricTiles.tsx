import { memo } from 'react';

import { Box, Flex, Text } from '@chakra-ui/react';
import { maxBy, minBy } from 'lodash';
import { DateTime } from 'luxon';
import { ITrackItem } from '../../@types/ITrackItem';
import { TIME_FORMAT_SHORT } from '../../constants';
import { TrackItemType } from '../../enum/TrackItemType';
import { useStoreState } from '../../store/easyPeasy';
import { formatClock } from '../../time.util';
import { Metric } from '../Metric';
import { getOnlineTime, getTasksTime } from './MetricTiles.utils';

const NO_VALUE = '–';

const EMPTY_ARRAY: ITrackItem[] = [];

/**
 * The day's totals. Everything in this row is about the whole day; figures for the visible range are in the
 * cards and the table below, which say so.
 */
export const MetricTiles = memo(() => {
    const timeItems = useStoreState((state) => state.timeItems);
    const timerange = useStoreState((state) => state.timerange);

    const onlineItems =
        timeItems[TrackItemType.StatusTrackItem]?.filter((item) => item.app === 'ONLINE') || EMPTY_ARRAY;

    const onlineTotal = getOnlineTime(onlineItems, timerange);
    const tasksTotal = getTasksTime(timeItems[TrackItemType.LogTrackItem] || EMPTY_ARRAY, timerange);

    const wakeItem: ITrackItem | undefined = minBy(onlineItems, (c: ITrackItem) => c.beginDate);
    const sleepItem: ITrackItem | undefined = maxBy(onlineItems, (c: ITrackItem) => c.endDate);

    const clock = (ms: number) => (ms > 0 ? formatClock(ms) : NO_VALUE);
    const isOneDay = timerange[0].hasSame(timerange[1], 'day');
    // Over several days a time needs its day to mean anything.
    const time = (ms: number) =>
        DateTime.fromMillis(ms).toFormat(isOneDay ? TIME_FORMAT_SHORT : `d LLL ${TIME_FORMAT_SHORT}`);

    return (
        <Flex columnGap={5} rowGap={1} flexWrap="wrap" alignItems="baseline">
            <Text fontWeight="medium" color="fg.muted" whiteSpace="nowrap" id="day-totals-label">
                {isOneDay ? 'Whole day' : 'Whole range'}:
            </Text>
            <Flex as="dl" display="contents" m={0} aria-labelledby="day-totals-label">
                <Metric title="Online" value={clock(onlineTotal)} />
                <Metric title="Tasks" value={clock(tasksTotal)} />
                <Metric
                    // The same name as in Summary. A narrow window keeps the day's figures on the title's line
                    // with the shorter form of it.
                    title={
                        isOneDay ? (
                            <>
                                <Box as="span" display={{ base: 'none', lg: 'inline' }}>
                                    First and last online
                                </Box>
                                <Box as="span" display={{ base: 'inline', lg: 'none' }}>
                                    First–last
                                </Box>
                            </>
                        ) : (
                            'First and last online'
                        )
                    }
                    value={
                        wakeItem && sleepItem
                            ? `${time(wakeItem.beginDate)}${isOneDay ? '–' : ' – '}${time(sleepItem.endDate)}`
                            : NO_VALUE
                    }
                />
            </Flex>
        </Flex>
    );
});
