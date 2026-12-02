import { Box, Flex, Tabs, Text } from '@chakra-ui/react';
import { useRef } from 'react';
import { visibleRangeLabel } from '../Timeline/timeline.format.utils';
import { TrackItemType } from '../../enum/TrackItemType';
import { useStoreState } from '../../store/easyPeasy';
import { HEADER_HEIGHT } from '../Header/Header';
import { TrackItemTable } from './TrackItemTable';
import { SHORT_WINDOW } from '../../theme/theme.utils';

export type ItemsTab = 'apps' | 'logs';

const isItemsTab = (value: string): value is ItemsTab => value === 'apps' || value === 'logs';

interface TrackItemTabsProps {
    tab: ItemsTab;
    onTabChange: (tab: ItemsTab) => void;
}

export const TrackItemTabs = ({ tab, onTabChange }: TrackItemTabsProps) => {
    const resetButtonsRef = useRef(null);
    const visibleTimerange = useStoreState((state) => state.visibleTimerange);
    const timerange = useStoreState((state) => state.timerange);

    return (
        <Tabs.Root
            value={tab}
            onValueChange={({ value }) => {
                if (isItemsTab(value)) {
                    onTabChange(value);
                }
            }}
            lazyMount
            unmountOnExit
        >
            <Flex
                alignItems="center"
                gap={3}
                flexWrap="wrap"
                px={4}
                pt={1}
                css={{ [SHORT_WINDOW]: { paddingTop: 0 } }}
                borderBottomWidth="1px"
                borderColor="border"
                // Stays under the app header while the table scrolls, so the actions for ticked rows are in reach.
                position="sticky"
                top={HEADER_HEIGHT}
                zIndex={5}
                bg="bg"
                borderTopRadius="lg"
            >
                <Tabs.List borderBottomWidth={0} mb="-1px">
                    <Tabs.Trigger value="apps">Apps</Tabs.Trigger>
                    <Tabs.Trigger value="logs">Tasks</Tabs.Trigger>
                </Tabs.List>
                <Box flex="1" />
                <Text textStyle="xs" color="fg.muted" whiteSpace="nowrap">
                    Items in the visible range,{' '}
                    {visibleRangeLabel(visibleTimerange, !timerange[0].hasSame(timerange[1], 'day'))}
                </Text>
                {/* The table renders its actions here, next to the tabs. */}
                <Box ref={resetButtonsRef} py={1} />
            </Flex>
            <Tabs.Content value="apps" p={0}>
                <TrackItemTable type={TrackItemType.AppTrackItem} resetButtonsRef={resetButtonsRef} />
            </Tabs.Content>
            <Tabs.Content value="logs" p={0}>
                <TrackItemTable type={TrackItemType.LogTrackItem} resetButtonsRef={resetButtonsRef} />
            </Tabs.Content>
        </Tabs.Root>
    );
};
