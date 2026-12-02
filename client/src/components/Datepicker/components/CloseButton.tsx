import { CloseButton as ChakraCloseButton, CloseButtonProps as ChakraCloseButtonProps } from '@chakra-ui/react';
import { useStyleProps } from '../context/StylesContext';
import { CloseButtonStyles } from '../types';

export interface CloseButtonProps extends ChakraCloseButtonProps {}

export const CloseButton = (props: CloseButtonProps) => {
    const styleProps = useStyleProps<CloseButtonStyles>({
        closeButton: {
            top: 2,
            right: 2,
            size: 'sm',
            color: 'fg',
            variant: 'ghost',
            'aria-label': 'Close calendar',
            zIndex: 1,
            position: 'absolute',
        },
    });
    return <ChakraCloseButton {...styleProps.closeButton} {...props} />;
};
