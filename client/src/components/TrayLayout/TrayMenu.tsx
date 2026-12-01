import { Box, Button, Dialog, HStack, IconButton, Portal } from '@chakra-ui/react';

import { memo, useRef, useState } from 'react';
import { AiOutlineArrowsAlt, AiOutlinePoweroff } from 'react-icons/ai';
import { ElectronEventEmitter } from '../../services/ElectronEventEmitter';
import { Header } from '../Header/Header';
import { Tooltip } from '../ui/tooltip';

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
                <Button onClick={toggleMainWindow} variant="outline" size="xs" h={7}>
                    <AiOutlineArrowsAlt />
                    Open Tockler
                </Button>
                <Box w="1px" h={5} bg="border" mx={1} aria-hidden />
                {/* Quitting stops all recording, so it is the quieter of the two and asks before it acts. */}
                <Tooltip content="Quit Tockler…">
                    <IconButton
                        onClick={() => setIsQuitOpen(true)}
                        variant="ghost"
                        size="xs"
                        h={7}
                        color="fg.muted"
                        css={{ '& svg': { width: '0.9375rem', height: '0.9375rem' } }}
                        aria-label="Quit Tockler"
                    >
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
