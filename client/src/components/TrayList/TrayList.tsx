import { Box, Text, VStack } from '@chakra-ui/react';
import { memo } from 'react';

import { orderBy } from 'lodash';
import { ITrackItem } from '../../@types/ITrackItem';
import { TrayListItem } from './TrayListItem';

export interface AggregatedTrackItem extends ITrackItem {
    totalDuration: number;
}

const getKey = (item: ITrackItem) => `${item.app}_${item.title}`;

export function TrayListPlain({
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
                No tasks yet. Name one above and press Start.
            </Text>
        );
    }

    return (
        <Box as="section" aria-label="Recent tasks">
            <Text as="h2" textStyle="xs" fontWeight="medium" color="fg.muted" px={4} pt={3} pb={1}>
                Recent tasks
            </Text>
            <VStack as="ul" gap={0} align="stretch" listStyleType="none" pb={6}>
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
            {/* The list runs on under the window's edge: a fade says so where a row would be cut in two. */}
            <Box
                position="sticky"
                bottom={0}
                h="24px"
                mt="-24px"
                pointerEvents="none"
                aria-hidden
                style={{ background: 'linear-gradient(to bottom, transparent, var(--chakra-colors-bg))' }}
            />
        </Box>
    );
}

export const TrayList = memo(TrayListPlain);
