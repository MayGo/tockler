import { Box, Tabs } from '@chakra-ui/react';
import { useRef } from 'react';
import { TrackItemType } from '../../enum/TrackItemType';
import { TrackItemTable } from './TrackItemTable';

export const TrackItemTabs = () => {
    const resetButtonsRef = useRef(null);

    return (
        <Tabs.Root variant="enclosed" defaultValue="apps" lazyMount unmountOnExit>
            <Tabs.List mb={0}>
                <Tabs.Trigger value="apps">Apps</Tabs.Trigger>
                <Tabs.Trigger value="logs">Logs</Tabs.Trigger>
                <Box flex={1} />
                <Box ref={resetButtonsRef} />
            </Tabs.List>
            <Tabs.Content value="apps" p={0}>
                <TrackItemTable type={TrackItemType.AppTrackItem} resetButtonsRef={resetButtonsRef} />
            </Tabs.Content>
            <Tabs.Content value="logs" p={0}>
                <TrackItemTable type={TrackItemType.LogTrackItem} resetButtonsRef={resetButtonsRef} />
            </Tabs.Content>
        </Tabs.Root>
    );
};
