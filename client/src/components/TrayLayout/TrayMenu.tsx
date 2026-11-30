import { Box, HStack, IconButton } from '@chakra-ui/react';

import { Tooltip } from '../ui/tooltip';
import { memo } from 'react';
import { AiOutlineArrowsAlt, AiOutlinePoweroff } from 'react-icons/ai';
import { ElectronEventEmitter } from '../../services/ElectronEventEmitter';
import { Header } from '../Header/Header';

export const TrayMenuPlain = () => {
    const exitApp = () => {
        ElectronEventEmitter.send('close-app');
    };

    const toggleMainWindow = () => {
        ElectronEventEmitter.send('toggle-main-window');
    };

    return (
        <Header brandLinkProps={{ onClick: toggleMainWindow }}>
            <Box flex="1"></Box>

            <HStack gap={3} pr={1}>
                <Tooltip
                    content="Open main window"
                    positioning={{
                        placement: 'bottom',
                    }}
                >
                    <IconButton
                        onClick={toggleMainWindow}
                        variant="ghost"
                        colorPalette="gray"
                        aria-label="Open main window"
                    >
                        <AiOutlineArrowsAlt />
                    </IconButton>
                </Tooltip>

                <Tooltip
                    content="Quit app"
                    positioning={{
                        placement: 'bottom',
                    }}
                >
                    <IconButton onClick={exitApp} variant="ghost" colorPalette="gray" aria-label="Quit app">
                        <AiOutlinePoweroff />
                    </IconButton>
                </Tooltip>
            </HStack>
        </Header>
    );
};

export const TrayMenu = memo(TrayMenuPlain);
