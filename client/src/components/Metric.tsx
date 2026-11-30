import { Box, Text } from '@chakra-ui/react';
import { useColorModeValue } from './ui/color-mode';

export const Metric = ({ title, value }) => {
    return (
        <Box flex={1}>
            <Box pb={1}>
                <Text fontSize="sm" color={useColorModeValue('gray.700', 'gray.300')}>
                    {title}
                </Text>
            </Box>
            <Box>
                <Text fontSize="x-large">{value}</Text>
            </Box>
        </Box>
    );
};
