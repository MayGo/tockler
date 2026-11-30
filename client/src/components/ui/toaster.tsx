import { Toaster as ChakraToaster, createToaster, Portal, Spinner, Stack, Toast } from '@chakra-ui/react';

// Chakra UI v2 toasts appeared at the bottom centre; keep them there.
export const toaster = createToaster({
    placement: 'bottom',
    pauseOnPageIdle: true,
});

// The live view notice appears at the top, next to the button that toggles it.
export const liveViewToaster = createToaster({
    placement: 'top',
    pauseOnPageIdle: true,
});

type ToasterStore = typeof toaster;

const ToastRegion = ({ store }: { store: ToasterStore }) => (
    <ChakraToaster toaster={store} insetInline={{ mdDown: '4' }}>
        {(toast) => (
            <Toast.Root width={{ md: 'sm' }}>
                {toast.type === 'loading' ? <Spinner size="sm" color="blue.solid" /> : <Toast.Indicator />}
                <Stack gap="1" flex="1" maxWidth="100%">
                    {toast.title && <Toast.Title>{toast.title}</Toast.Title>}
                    {toast.description && <Toast.Description>{toast.description}</Toast.Description>}
                </Stack>
                {toast.action && <Toast.ActionTrigger>{toast.action.label}</Toast.ActionTrigger>}
                {toast.closable && <Toast.CloseTrigger />}
            </Toast.Root>
        )}
    </ChakraToaster>
);

export const Toaster = () => (
    <Portal>
        <ToastRegion store={toaster} />
        <ToastRegion store={liveViewToaster} />
    </Portal>
);
