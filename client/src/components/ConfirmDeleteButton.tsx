import { Button, ButtonProps, Dialog, Portal } from '@chakra-ui/react';
import { ReactNode, useRef, useState } from 'react';
import { AiOutlineDelete } from 'react-icons/ai';

interface ConfirmDeleteButtonProps extends Omit<ButtonProps, 'title'> {
    /** Text on the button that opens the dialog. */
    children: ReactNode;
    title: string;
    description: ReactNode;
    confirmLabel?: string;
    onConfirm: () => void;
}

/** A delete button that asks before it deletes. Focus starts on Cancel. */
export function ConfirmDeleteButton({
    children,
    title,
    description,
    confirmLabel = 'Delete',
    onConfirm,
    ...buttonProps
}: ConfirmDeleteButtonProps) {
    const [isOpen, setIsOpen] = useState(false);
    const onClose = () => setIsOpen(false);
    const cancelRef = useRef<HTMLButtonElement>(null!);

    return (
        <>
            <Button variant="outline" color="red.fg" onClick={() => setIsOpen(true)} {...buttonProps}>
                <AiOutlineDelete />
                {children}
            </Button>

            <Dialog.Root
                open={isOpen}
                initialFocusEl={() => cancelRef.current}
                role="alertdialog"
                placement="center"
                size="sm"
                onOpenChange={(event) => {
                    if (!event.open) {
                        onClose();
                    }
                }}
            >
                <Portal>
                    <Dialog.Backdrop />
                    <Dialog.Positioner>
                        <Dialog.Content>
                            <Dialog.Header>
                                <Dialog.Title textStyle="md" fontWeight="semibold">
                                    {title}
                                </Dialog.Title>
                            </Dialog.Header>
                            <Dialog.Body>
                                {/* A block: the description can name the items in a list. */}
                                <Dialog.Description asChild>
                                    <div>{description}</div>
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
                                    onClick={onClose}
                                >
                                    Cancel
                                </Button>
                                <Button
                                    colorPalette="red"
                                    onClick={() => {
                                        onConfirm();
                                        onClose();
                                    }}
                                >
                                    {confirmLabel}
                                </Button>
                            </Dialog.Footer>
                        </Dialog.Content>
                    </Dialog.Positioner>
                </Portal>
            </Dialog.Root>
        </>
    );
}
