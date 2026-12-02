import { Box, Flex, Tabs, Text } from '@chakra-ui/react';
import { useRef } from 'react';
import { visibleRangeLabel } from '../Timeline/timeline.format.utils';
import { TrackItemType } from '../../enum/TrackItemType';
import { useStoreState } from '../../store/easyPeasy';
import { HEADER_HEIGHT } from '../Header/Header';
import { SELECTION_BAR } from '../SelectionBar';
import { TrackItemTable } from './TrackItemTable';
import { SHORT_WINDOW } from '../../theme/theme.utils';

export type ItemsTab = 'apps' | 'logs';

const isItemsTab = (value: string): value is ItemsTab => value === 'apps' || value === 'logs';

// The row of tabs is as high with the bar for ticked rows in it as without, so the table under it does not move
// when the first box is ticked. The bar is 40px high: 4px of room above and below it, 2px in a short window, and
// the row's own line under that.
const TAB_ROW_MIN_HEIGHT = { usual: 'calc(3rem + 1px)', shortWindow: 'calc(2.75rem + 1px)' };

// While the bar shows, it has the width between the tabs and the app filter, and the note on the range makes
// way for it. The table puts the bar in the row itself, so the row's style can tell that it is there.
const ROW_WITH_BAR = {
    '& [data-range-note]': { display: 'none' },
    '& [data-table-tools]': { flex: '1 1 auto', minWidth: 0 },
};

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
                minH={TAB_ROW_MIN_HEIGHT.usual}
                css={{
                    [SHORT_WINDOW]: { minHeight: TAB_ROW_MIN_HEIGHT.shortWindow },
                    [`&:has(${SELECTION_BAR})`]: ROW_WITH_BAR,
                }}
                borderBottomWidth="1px"
                borderColor="border"
                // Stays under the app header while the table scrolls, so the actions for ticked rows are in reach.
                position="sticky"
                top={HEADER_HEIGHT}
                zIndex={5}
                bg="bg"
                borderTopRadius="lg"
            >
                {/* The tabs are as high as the row, whatever its height: their names are level with the controls
                    beside them and the line under the chosen tab is on the row's own line. */}
                <Tabs.List borderBottomWidth={0} mb="-1px" alignSelf="stretch">
                    <Tabs.Trigger value="apps" h="auto">
                        Apps
                    </Tabs.Trigger>
                    <Tabs.Trigger value="logs" h="auto">
                        Tasks
                    </Tabs.Trigger>
                </Tabs.List>
                <Text textStyle="xs" color="fg.muted" whiteSpace="nowrap" ml="auto" data-range-note>
                    Items in the visible range,{' '}
                    {visibleRangeLabel(visibleTimerange, !timerange[0].hasSame(timerange[1], 'day'))}
                </Text>
                {/* The table renders its actions here, next to the tabs: the bar for ticked rows, the buttons
                    that undo a filter or a sort order, and the app filter. */}
                <Box ref={resetButtonsRef} py={1} data-table-tools />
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
