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
// Off screen, still read out.
const VISUALLY_HIDDEN = {
    position: 'absolute',
    width: '1px',
    height: '1px',
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
} as const;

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
            {/* A narrow window gives its line to the figures and their one set of names; the scope is then only
                in the label for screen readers. */}
            <Text
                fontWeight="medium"
                color="fg.muted"
                whiteSpace="nowrap"
                id="day-totals-label"
                css={{ '@media (max-width: 61.99em)': VISUALLY_HIDDEN }}
            >
                {isOneDay ? 'Whole day' : 'Whole range'}:
            </Text>
            <Flex as="dl" display="contents" m={0} aria-labelledby="day-totals-label">
                <Metric title="Online" value={clock(onlineTotal)} />
                <Metric title="Tasks" value={clock(tasksTotal)} />
                <Metric
                    // The same name as in Summary, at every width.
                    title="First and last online"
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
