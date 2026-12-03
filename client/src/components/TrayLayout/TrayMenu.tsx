import { Box, Button, Dialog, HStack, Portal } from '@chakra-ui/react';

import { memo, useRef, useState } from 'react';
import { AiOutlineArrowsAlt, AiOutlinePause, AiOutlinePoweroff } from 'react-icons/ai';
import { ElectronEventEmitter } from '../../services/ElectronEventEmitter';
import { Header } from '../Header/Header';

interface TrayMenuProps {
    isPaused: boolean;
    onPause: () => void;
}

const TrayMenuPlain = ({ isPaused, onPause }: TrayMenuProps) => {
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
                {!isPaused && (
                    <Button onClick={onPause} variant="ghost" size="xs" h={7} aria-label="Pause recording">
                        <AiOutlinePause />
                        Pause
                    </Button>
                )}
                <Button onClick={toggleMainWindow} variant="outline" size="xs" h={7}>
                    <AiOutlineArrowsAlt />
                    Open Tockler
                </Button>
                <Box w="1px" h={5} bg="border" mx={1} aria-hidden />
                {/* Quitting stops all recording, so it is the quieter of the two and asks before it acts. */}
                <Button
                    onClick={() => setIsQuitOpen(true)}
                    variant="ghost"
                    size="xs"
                    h={7}
                    color="fg.muted"
                    aria-label="Quit Tockler"
                >
                    <AiOutlinePoweroff />
                    Quit
                </Button>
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
                                    <Button
                                        variant="outline"
                                        ref={cancelRef}
                                        // Focus starts here; the ring shows it, so it is clear what Enter does.
                                        _focus={{
                                            outline: '2px solid',
                                            outlineColor: 'brand.focusRing',
                                            outlineOffset: '2px',
                                        }}
                                        onClick={() => setIsQuitOpen(false)}
                                    >
                                        Cancel
                                    </Button>
                                    {/* Red, like every confirmation of something that stops or removes. */}
                                    <Button colorPalette="red" onClick={exitApp}>
                                        Quit
                                    </Button>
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
