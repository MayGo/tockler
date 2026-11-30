import _ from 'lodash';

import { Box, Flex, Text } from '@chakra-ui/react';
import { useStoreState } from '../store/easyPeasy';
import { sumAppObject, SumItem } from './PieCharts/MetricTiles.utils';
import { filterItems } from './Timeline/timeline.utils';

import { TrackItemType } from '../enum/TrackItemType';
import { formatDurationCompact } from '../utils';

export const TaskList = () => {
    const timeItems = useStoreState((state) => state.timeItems);
    const timerange = useStoreState((state) => state.timerange);

    const logItems = filterItems(timeItems[TrackItemType.LogTrackItem] || [], timerange);

    const groupByField = 'app';

    const data = _(logItems)
        .groupBy(groupByField)
        .map((b) => {
            return b.reduce(sumAppObject(timerange), {
                app: b[0].app,
                title: b[0].title,
                timeDiffInMs: 0,
                color: b[0].color,
            } as SumItem);
        })
        // Longest first, like App usage beside it.
        .orderBy('timeDiffInMs', 'desc')
        .valueOf();

    if (data.length === 0) {
        return <Text color="fg.muted">No tasks logged. Use “New task” to log time against one.</Text>;
    }

    return (
        <Box as="ul" listStyleType="none" display="grid" rowGap={1}>
            {data.map(({ app, title, color, timeDiffInMs }) => (
                <Flex as="li" alignItems="center" minW={0} gap={2} h={6} key={`${app}_${title}`}>
                    <Box bg={color} w="10px" h="10px" borderRadius="2px" flexShrink={0} aria-hidden />
                    <Text fontWeight="medium" whiteSpace="nowrap">
                        {app}
                    </Text>
                    <Text flex="1" minW={0} truncate color="fg.muted" title={title}>
                        {title}
                    </Text>
                    <Text whiteSpace="nowrap">{formatDurationCompact(timeDiffInMs)}</Text>
                </Flex>
            ))}
        </Box>
    );
};
