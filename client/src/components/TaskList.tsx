import _ from 'lodash';

import { Box, Flex, Text } from '@chakra-ui/react';
import { useStoreState } from '../store/easyPeasy';
import { sumAppObject, SumItem } from './PieCharts/MetricTiles.utils';
import { filterItems } from './Timeline/timeline.utils';
import { matchesTitleKeyword } from './Timeline/titleSearch.utils';
import { useTitleSearchMatches } from './Timeline/useTitleSearchMatches';

import { TrackItemType } from '../enum/TrackItemType';
import { formatDurationCompact, formatDurationTotal } from '../utils';
import { ColorSwatch } from './ColorSwatch';

/** Logged time per task inside the visible range, longest first. */
export const useTaskTotals = () => {
    const timeItems = useStoreState((state) => state.timeItems);
    const timerange = useStoreState((state) => state.visibleTimerange);

    const { keyword } = useTitleSearchMatches();

    const logItems = filterItems(timeItems[TrackItemType.LogTrackItem] || [], timerange).filter(
        (item) => !keyword || matchesTitleKeyword(item, keyword),
    );

    return (
        _(logItems)
            .groupBy('app')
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
            .valueOf()
    );
};

export const TaskList = () => {
    const data = useTaskTotals();
    const { keyword } = useTitleSearchMatches();

    if (data.length === 0) {
        return (
            <Text color="fg.muted">
                {keyword
                    ? 'No tasks match the filter in this range.'
                    : 'No tasks in the visible range. Use “New task” to log time against one.'}
            </Text>
        );
    }

    const totalMs = data.reduce((total, task) => total + task.timeDiffInMs, 0);

    return (
        <>
            <Box as="ul" listStyleType="none" display="grid" rowGap={1}>
                {data.map(({ app, title, color, timeDiffInMs }) => (
                    <Flex as="li" alignItems="center" minW={0} gap={2} h={6} key={`${app}_${title}`}>
                        <ColorSwatch color={color} />
                        <Text fontWeight="medium" whiteSpace="nowrap">
                            {app}
                        </Text>
                        <Text flex="1" minW={0} truncate color="fg.muted" title={title}>
                            {title}
                        </Text>
                        <Text whiteSpace="nowrap" fontVariantNumeric="tabular-nums">
                            {formatDurationCompact(timeDiffInMs)}
                        </Text>
                    </Flex>
                ))}
            </Box>
            {/* Also under a single task, so the card always ends the same way. */}
            {data.length > 0 && (
                // Right under the rows it adds up, also when the card beside this one is the taller. At the
                // card's foot it stood apart from them.
                <Flex justifyContent="space-between" mt={2} pt={2} borderTopWidth="1px" borderColor="border">
                    <Text color="fg.muted">Total</Text>
                    <Text fontWeight="medium" fontVariantNumeric="tabular-nums">
                        {formatDurationTotal(
                            totalMs,
                            data.map((task) => task.timeDiffInMs),
                        )}
                    </Text>
                </Flex>
            )}
        </>
    );
};
