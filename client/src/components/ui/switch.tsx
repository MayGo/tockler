import { Switch as ChakraSwitch } from '@chakra-ui/react';
import { ChangeEventHandler, FocusEventHandler, forwardRef, ReactNode } from 'react';

export interface SwitchProps extends Omit<ChakraSwitch.RootProps, 'onChange' | 'onBlur'> {
    /** Receives the native checkbox event, so `event.target.checked` and form libraries keep working. */
    onChange?: ChangeEventHandler<HTMLInputElement>;
    onBlur?: FocusEventHandler<HTMLInputElement>;
    children?: ReactNode;
}

export const Switch = forwardRef<HTMLInputElement, SwitchProps>(function Switch(props, ref) {
    const { children, onChange, onBlur, ...rest } = props;

    return (
        <ChakraSwitch.Root colorPalette="brand" {...rest}>
            <ChakraSwitch.HiddenInput ref={ref} role="switch" onChange={onChange} onBlur={onBlur} />
            <ChakraSwitch.Control>
                <ChakraSwitch.Thumb />
            </ChakraSwitch.Control>
            {children != null && <ChakraSwitch.Label>{children}</ChakraSwitch.Label>}
        </ChakraSwitch.Root>
    );
});
