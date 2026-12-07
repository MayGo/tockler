import { Box, Text, VStack } from '@chakra-ui/react';
import { memo } from 'react';

import { orderBy } from 'lodash';
import { ITrackItem } from '../../@types/ITrackItem';
import { TrayListItem } from './TrayListItem';

export interface AggregatedTrackItem extends ITrackItem {
    totalDuration: number;
}

const getKey = (item: ITrackItem) => `${item.app}_${item.title}`;

function TrayListPlain({
    lastLogItems,
    runningLogItem,
    stopRunningLogItem,
    startNewLogItem,
}: {
    lastLogItems: AggregatedTrackItem[];
    runningLogItem: ITrackItem | undefined;
    stopRunningLogItem: () => void;
    startNewLogItem: (item: AggregatedTrackItem) => void;
}) {
    const items: AggregatedTrackItem[] = orderBy(lastLogItems, ['endDate'], ['desc']);

    if (items.length === 0) {
        return (
            <Text color="fg.muted" px={4} py={6} textAlign="center">
                Tasks you start are listed here, to start again with one click.
            </Text>
        );
    }

    return (
        // The heading is above the scrolling box, with the button for a new task. While the form is open that
        // heading names the form, so the list keeps a name of its own.
        <Box as="section" aria-label="Recent tasks">
            {/* Room under the last row, so it clears the fade at the bottom of the list. */}
            <VStack as="ul" gap={0} align="stretch" listStyleType="none" pb={7}>
                {items.map((item, index) => (
                    <TrayListItem
                        key={index}
                        item={item}
                        isRunning={runningLogItem ? getKey(item) === getKey(runningLogItem) : false}
                        startNewLogItemFromOld={startNewLogItem}
                        stopRunningLogItem={stopRunningLogItem}
                    />
                ))}
            </VStack>
        </Box>
    );
}

export const TrayList = memo(TrayListPlain);
