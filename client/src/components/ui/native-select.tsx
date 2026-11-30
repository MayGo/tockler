import { NativeSelect as ChakraNativeSelect } from '@chakra-ui/react';
import { forwardRef } from 'react';

type RootProps = ChakraNativeSelect.RootProps;

export interface NativeSelectProps extends Omit<
    ChakraNativeSelect.FieldProps,
    'size' | 'width' | 'w' | 'maxW' | 'minW' | 'flex'
> {
    size?: RootProps['size'];
    variant?: RootProps['variant'];
    disabled?: boolean;
    // Layout belongs to the wrapper, the way Chakra UI v2's Select applied it.
    width?: RootProps['width'];
    w?: RootProps['w'];
    maxW?: RootProps['maxW'];
    minW?: RootProps['minW'];
    flex?: RootProps['flex'];
}

/** A native `<select>` with the dropdown arrow, used as one element. */
export const NativeSelect = forwardRef<HTMLSelectElement, NativeSelectProps>(function NativeSelect(props, ref) {
    const { size, variant, disabled, width, w, maxW, minW, flex, children, ...fieldProps } = props;

    return (
        <ChakraNativeSelect.Root
            size={size}
            variant={variant}
            disabled={disabled}
            width={width}
            w={w}
            maxW={maxW}
            minW={minW}
            flex={flex}
        >
            <ChakraNativeSelect.Field ref={ref} {...fieldProps}>
                {children}
            </ChakraNativeSelect.Field>
            <ChakraNativeSelect.Indicator />
        </ChakraNativeSelect.Root>
    );
});
