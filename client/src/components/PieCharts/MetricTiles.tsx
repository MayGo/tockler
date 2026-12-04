import { memo, useContext } from 'react';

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
import { dayOf } from '../SummaryCalendar/SummaryCalendar.util';
import { RootContext } from '../../RootContext';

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
    const { workdayEndsAtHour } = useContext(RootContext).workSettings;

    const onlineItems =
        timeItems[TrackItemType.StatusTrackItem]?.filter((item) => item.app === 'ONLINE') || EMPTY_ARRAY;

    const onlineTotal = getOnlineTime(onlineItems, timerange);
    const tasksTotal = getTasksTime(timeItems[TrackItemType.LogTrackItem] || EMPTY_ARRAY, timerange);

    const isOneDay = timerange[0].hasSame(timerange[1], 'day');
    // A night that ran past midnight belongs to the workday before it, as in Summary: this one starts after it.
    const dayStart = timerange[0].startOf('day');
    const ownItems = isOneDay
        ? onlineItems.filter((item) => dayOf(item.beginDate, workdayEndsAtHour).hasSame(dayStart, 'day'))
        : onlineItems;
    const wakeItem: ITrackItem | undefined = minBy(
        ownItems.length > 0 ? ownItems : onlineItems,
        (c: ITrackItem) => c.beginDate,
    );
    const sleepItem: ITrackItem | undefined = maxBy(onlineItems, (c: ITrackItem) => c.endDate);

    const clock = (ms: number) => (ms > 0 ? formatClock(ms) : NO_VALUE);
    // Over several days a time needs its day to mean anything.
    const time = (ms: number) =>
        DateTime.fromMillis(ms).toFormat(isOneDay ? TIME_FORMAT_SHORT : `d LLL ${TIME_FORMAT_SHORT}`);

    return (
        <Flex
            columnGap={3}
            rowGap={1}
            flexWrap="wrap"
            alignItems="baseline"
            // A rule between the figures, so three label and value pairs do not read as one line of words.
            css={{
                '& dl > * + *': {
                    borderInlineStartWidth: '1px',
                    borderColor: 'var(--chakra-colors-border-emphasized)',
                    paddingInlineStart: 'var(--chakra-spacing-3)',
                },
            }}
        >
            {/* The cards below say "Visible range"; these figures say what they cover in the same way. Under
                the default window's width the line has no room for the words, and they are read out only. */}
            <Text
                fontWeight="medium"
                color="fg.muted"
                whiteSpace="nowrap"
                id="day-totals-label"
                // Several days have longer figures: the words would push one of them onto a third line.
                css={{ [`@media (max-width: ${isOneDay ? 1079 : 1279}px)`]: VISUALLY_HIDDEN }}
            >
                {isOneDay ? 'Whole day' : 'Whole range'}:
            </Text>
            <Flex as="dl" display="contents" m={0} aria-labelledby="day-totals-label">
                <Metric title="Online" value={clock(onlineTotal)} />
                <Metric title="Tasks" value={clock(tasksTotal)} />
                <Metric
                    // Short, so the day's figures and its two buttons share the title's line in the default window.
                    title="First to last"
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
