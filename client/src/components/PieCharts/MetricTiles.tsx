import { memo } from 'react';
import { filterItems } from '../Timeline/timeline.utils';

import { Flex, Text } from '@chakra-ui/react';
import { maxBy, minBy } from 'lodash';
import { DateTime } from 'luxon';
import { ITrackItem } from '../../@types/ITrackItem';
import { TIME_FORMAT_SHORT } from '../../constants';
import { TrackItemType } from '../../enum/TrackItemType';
import { useStoreState } from '../../store/easyPeasy';
import { formatClock } from '../../time.util';
import { Metric } from '../Metric';
import { useTitleSearchMatches } from '../Timeline/useTitleSearchMatches';
import { getMergedDurationMs } from '../Timeline/titleSearch.utils';
import { getOnlineTime, getTasksTime } from './MetricTiles.utils';

const NO_VALUE = '–';

const EMPTY_ARRAY: ITrackItem[] = [];

export const MetricTiles = memo(() => {
    const timeItems = useStoreState((state) => state.timeItems);
    const timerange = useStoreState((state) => state.timerange);
    const visibleTimerange = useStoreState((state) => state.visibleTimerange);

    const logItems = filterItems(timeItems[TrackItemType.LogTrackItem] || EMPTY_ARRAY, visibleTimerange);

    const onlineItems =
        timeItems[TrackItemType.StatusTrackItem]?.filter((item) => item.app === 'ONLINE') || EMPTY_ARRAY;

    //
    const onlineTotal = getOnlineTime(onlineItems, timerange);
    const onlineTotalVisible = getOnlineTime(filterItems(onlineItems, visibleTimerange), visibleTimerange);
    const tasksTotal = getTasksTime(timeItems[TrackItemType.LogTrackItem] || EMPTY_ARRAY, timerange);
    const tasksTotalVisible = getTasksTime(logItems, visibleTimerange);

    const { keyword, matchedItems } = useTitleSearchMatches();
    const matchedTotal = getMergedDurationMs(matchedItems, timerange);
    const matchedTotalVisible = getMergedDurationMs(matchedItems, visibleTimerange);

    const wakeItem: ITrackItem | undefined = minBy(onlineItems, (c: ITrackItem) => c.beginDate);
    const sleepItem: ITrackItem | undefined = maxBy(onlineItems, (c: ITrackItem) => c.endDate);

    const clock = (ms: number) => (ms > 0 ? formatClock(ms) : NO_VALUE);
    const inView = (ms: number, total: number) => (total > 0 ? `${formatClock(ms)} in view` : undefined);

    return (
        <Flex columnGap={5} rowGap={1} flexWrap="wrap" alignItems="baseline">
            <Text textStyle="xs" fontWeight="medium" color="fg.muted" whiteSpace="nowrap" id="day-totals-label">
                Whole day
            </Text>
            <Flex as="dl" display="contents" m={0} aria-labelledby="day-totals-label">
                <Metric title="Online" value={clock(onlineTotal)} detail={inView(onlineTotalVisible, onlineTotal)} />
                <Metric title="Tasks" value={clock(tasksTotal)} detail={inView(tasksTotalVisible, tasksTotal)} />
                {keyword && (
                    <Metric
                        title="Matching titles"
                        value={matchedItems.length > 0 ? clock(matchedTotal) : 'None'}
                        detail={
                            matchedItems.length > 0
                                ? `${matchedItems.length} ${matchedItems.length === 1 ? 'item' : 'items'}, ${formatClock(matchedTotalVisible)} in view`
                                : undefined
                        }
                    />
                )}
                <Metric
                    title="Online hours"
                    value={
                        wakeItem && sleepItem
                            ? `${DateTime.fromMillis(wakeItem.beginDate).toFormat(TIME_FORMAT_SHORT)}–${DateTime.fromMillis(sleepItem.endDate).toFormat(TIME_FORMAT_SHORT)}`
                            : NO_VALUE
                    }
                />
            </Flex>
        </Flex>
    );
});
