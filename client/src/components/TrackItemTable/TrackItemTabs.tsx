import { Box, Flex, Tabs, Text } from '@chakra-ui/react';
import { useRef } from 'react';
import { TrackItemType } from '../../enum/TrackItemType';
import { HEADER_HEIGHT } from '../Header/Header';
import { TrackItemTable } from './TrackItemTable';

export const TrackItemTabs = () => {
    const resetButtonsRef = useRef(null);

    return (
        <Tabs.Root defaultValue="apps" lazyMount unmountOnExit>
            <Flex
                alignItems="center"
                justifyContent="space-between"
                gap={3}
                flexWrap="wrap"
                px={4}
                pt={1}
                borderBottomWidth="1px"
                borderColor="border"
                // Stays under the app header while the table scrolls, so the actions for ticked rows are in reach.
                position="sticky"
                top={HEADER_HEIGHT}
                zIndex={5}
                bg="bg"
                borderTopRadius="lg"
            >
                <Flex alignItems="center" gap={3}>
                    <Tabs.List borderBottomWidth={0} mb="-1px">
                        <Tabs.Trigger value="apps">Apps</Tabs.Trigger>
                        <Tabs.Trigger value="logs">Tasks</Tabs.Trigger>
                    </Tabs.List>
                    <Text textStyle="xs" color="fg.muted" whiteSpace="nowrap">
                        Visible range
                    </Text>
                </Flex>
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
