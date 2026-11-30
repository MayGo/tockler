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
        <Header
            brandLabel="Tockler, open main window"
            brandLinkProps={{ as: 'button', type: 'button', onClick: toggleMainWindow, cursor: 'pointer' }}
        >
            <Box flex="1"></Box>
            <HStack gap={1}>
                <Tooltip content="Open main window">
                    <IconButton onClick={toggleMainWindow} variant="ghost" aria-label="Open main window">
                        <AiOutlineArrowsAlt />
                    </IconButton>
                </Tooltip>
                <Tooltip content="Quit Tockler">
                    <IconButton onClick={exitApp} variant="ghost" aria-label="Quit Tockler">
                        <AiOutlinePoweroff />
                    </IconButton>
                </Tooltip>
            </HStack>
        </Header>
    );
};

export const TrayMenu = memo(TrayMenuPlain);
