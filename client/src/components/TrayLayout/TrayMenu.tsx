import { Box, Button, Dialog, HStack, IconButton, Portal } from '@chakra-ui/react';

import { Tooltip } from '../ui/tooltip';
import { memo, useRef, useState } from 'react';
import { AiOutlineArrowsAlt, AiOutlinePoweroff } from 'react-icons/ai';
import { ElectronEventEmitter } from '../../services/ElectronEventEmitter';
import { Header } from '../Header/Header';

export const TrayMenuPlain = () => {
    const [isQuitOpen, setIsQuitOpen] = useState(false);
    const cancelRef = useRef<HTMLButtonElement>(null!);

    const exitApp = () => {
        ElectronEventEmitter.send('close-app');
    };

    const toggleMainWindow = () => {
        ElectronEventEmitter.send('toggle-main-window');
    };

    return (
        <Header>
            <Box flex="1"></Box>
            <HStack gap={1}>
                <Tooltip content="Open main window">
                    <IconButton onClick={toggleMainWindow} variant="ghost" aria-label="Open main window">
                        <AiOutlineArrowsAlt />
                    </IconButton>
                </Tooltip>
                <Tooltip content="Quit Tockler">
                    <IconButton onClick={() => setIsQuitOpen(true)} variant="ghost" aria-label="Quit Tockler">
                        <AiOutlinePoweroff />
                    </IconButton>
                </Tooltip>
                <Dialog.Root
                    open={isQuitOpen}
                    role="alertdialog"
                    placement="center"
                    size="xs"
                    initialFocusEl={() => cancelRef.current}
                    onOpenChange={(event) => setIsQuitOpen(event.open)}
                >
                    <Portal>
                        <Dialog.Backdrop />
                        <Dialog.Positioner>
                            <Dialog.Content>
                                <Dialog.Header>
                                    <Dialog.Title textStyle="md" fontWeight="semibold">
                                        Quit Tockler?
                                    </Dialog.Title>
                                </Dialog.Header>
                                <Dialog.Body>
                                    <Dialog.Description>
                                        Nothing is recorded while Tockler is closed.
                                    </Dialog.Description>
                                </Dialog.Body>
                                <Dialog.Footer>
                                    <Button variant="outline" ref={cancelRef} onClick={() => setIsQuitOpen(false)}>
                                        Cancel
                                    </Button>
                                    <Button onClick={exitApp}>Quit</Button>
                                </Dialog.Footer>
                            </Dialog.Content>
                        </Dialog.Positioner>
                    </Portal>
                </Dialog.Root>
            </HStack>
        </Header>
    );
};

export const TrayMenu = memo(TrayMenuPlain);
