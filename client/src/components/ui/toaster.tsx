import { Toaster as ChakraToaster, createToaster, Portal, Spinner, Stack, Toast } from '@chakra-ui/react';

// Bottom centre: clear of the navigation at the top and of the pagers at the bottom right of the tables.
export const toaster = createToaster({
    placement: 'bottom',
    pauseOnPageIdle: true,
});

type ToasterStore = typeof toaster;

const ToastRegion = ({ store }: { store: ToasterStore }) => (
    <ChakraToaster toaster={store} insetInline={{ mdDown: '4' }}>
        {(toast) => (
            <Toast.Root width="auto" maxW={{ md: 'sm' }}>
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
    </Portal>
);
