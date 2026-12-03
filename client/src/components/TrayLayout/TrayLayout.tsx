import { Box, Flex, VisuallyHidden } from '@chakra-ui/react';
import { useRecordingPaused } from '../../hooks/useRecordingPaused';
import { RecordingPausedNotice } from '../RecordingPausedNotice';
import { TrayMenu } from './TrayMenu';

interface TrayLayoutProps {
    children: React.ReactNode;
}

export function TrayLayout({ children }: TrayLayoutProps) {
    const { isPaused, setPaused } = useRecordingPaused();

    return (
        <Flex flexDirection="column" w="100%" h="100vh" overflow="hidden" bg="bg">
            <TrayMenu isPaused={isPaused} onPause={() => void setPaused(true)} />
            {isPaused && <RecordingPausedNotice onResume={() => void setPaused(false)} />}
            {/* The page keeps its form and the dial in place and scrolls only its list of tasks. */}
            <Box as="main" flex="1" minH={0} display="flex" flexDirection="column" overflow="hidden">
                <VisuallyHidden asChild>
                    <h1>Tockler</h1>
                </VisuallyHidden>
                {/* A task cannot run while nothing is recorded, so there is none to start or stop. */}
                {!isPaused && children}
            </Box>
        </Flex>
    );
}
