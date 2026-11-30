import { Button, Dialog, Portal } from '@chakra-ui/react';
import { useRef, useState } from 'react';
import { AiOutlineDelete } from 'react-icons/ai';

export function TimelineItemEditDeleteButton({ deleteItem }) {
    const [isOpen, setIsOpen] = useState(false);
    const onClose = () => setIsOpen(false);
    const onDelete = () => {
        deleteItem();
        onClose();
    };
    const cancelRef = useRef<HTMLButtonElement>(null!);

    return (
        <>
            <Button colorPalette="red" onClick={() => setIsOpen(true)}>
                <AiOutlineDelete />
                Delete
            </Button>

            <Dialog.Root
                open={isOpen}
                initialFocusEl={() => cancelRef.current}
                role="alertdialog"
                onOpenChange={(e) => {
                    if (!e.open) {
                        onClose();
                    }
                }}
            >
                <Portal>
                    <Dialog.Backdrop />
                    <Dialog.Positioner>
                        <Dialog.Content>
                            <Dialog.Header fontSize="lg" fontWeight="bold">
                                Delete Timeline Item
                            </Dialog.Header>

                            <Dialog.Body>Are you sure? You can't undo this action afterwards.</Dialog.Body>

                            <Dialog.Footer>
                                <Button variant="outline" ref={cancelRef} onClick={onClose}>
                                    Cancel
                                </Button>
                                <Button colorPalette="red" ml={3} onClick={onDelete}>
                                    Delete
                                </Button>
                            </Dialog.Footer>
                        </Dialog.Content>
                    </Dialog.Positioner>
                </Portal>
            </Dialog.Root>
        </>
    );
}
