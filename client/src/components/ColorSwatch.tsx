import { Box, BoxProps } from '@chakra-ui/react';
import { themedColor } from '../color.util';
import { useColorMode } from './ui/color-mode';

interface ColorSwatchProps extends Omit<BoxProps, 'color'> {
    /** The item's colour. Without one the swatch is a neutral grey. */
    color: string | null | undefined;
    /** Width and height in pixels. */
    size?: number;
}

/**
 * The small square that carries an app's or a task's colour beside its name. People pick these colours, so the
 * square cannot count on any of them showing against the page: it has a hairline edge on both themes, and on the
 * dark theme a colour too deep to be made out is lifted until it can be.
 */
export const ColorSwatch = ({ color, size = 10, ...rest }: ColorSwatchProps) => {
    const { colorMode } = useColorMode();
    return (
        <Box
            w={`${size}px`}
            h={`${size}px`}
            borderRadius="2px"
            flexShrink={0}
            bg={color ? themedColor(color, colorMode === 'dark') : 'border.emphasized'}
            boxShadow={{
                base: 'inset 0 0 0 1px rgba(0, 0, 0, 0.12)',
                _dark: 'inset 0 0 0 1px rgba(255, 255, 255, 0.35)',
            }}
            aria-hidden
            {...rest}
        />
    );
};
