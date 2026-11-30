import { memo } from 'react';

import { Flex, Text } from '@chakra-ui/react';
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
    const time = (ms: number) => DateTime.fromMillis(ms).toFormat(TIME_FORMAT_SHORT);

    return (
        <Flex columnGap={5} rowGap={1} flexWrap="wrap" alignItems="baseline">
            <Text
                textStyle="xs"
                fontWeight="medium"
                color="fg.muted"
                whiteSpace="nowrap"
                id="day-totals-label"
                px={1.5}
                borderWidth="1px"
                borderColor="border"
                borderRadius="sm"
                alignSelf="center"
            >
                {timerange[0].hasSame(timerange[1], 'day') ? 'Whole day' : 'Whole range'}
            </Text>
            <Flex as="dl" display="contents" m={0} aria-labelledby="day-totals-label">
                <Metric title="Online" value={clock(onlineTotal)} />
                <Metric title="Tasks" value={clock(tasksTotal)} />
                <Metric
                    title="Online hours"
                    value={wakeItem && sleepItem ? `${time(wakeItem.beginDate)}–${time(sleepItem.endDate)}` : NO_VALUE}
                />
            </Flex>
        </Flex>
    );
});
