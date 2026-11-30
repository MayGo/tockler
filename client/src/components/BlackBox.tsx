import { Box, BoxProps } from '@chakra-ui/react';
import { useColorModeValue } from './ui/color-mode';

export const BlackBox = ({ children, ...rest }: BoxProps) => (
    <Box width="100%" borderRadius="lg" p={4} bgColor={useColorModeValue('gray.100', 'gray.900')} {...rest}>
        {children}
    </Box>
);
