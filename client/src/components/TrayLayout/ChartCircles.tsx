import { Box, Flex, Text } from '@chakra-ui/react';
import { ReactNode } from 'react';
import { COLORS } from '../../constants';

interface ChartCirclesProps {
    width: number;
    innerWidth: number;
    /** The day's total, in the middle of the dial. */
    onlineTime: ReactNode;
}

/**
 * The dial's track and its middle. Only the day's total stands there: the session arc runs along the inner edge,
 * and two lines are what fits inside it at any length of time.
 */
export const ChartCircles = ({ width, innerWidth, onlineTime }: ChartCirclesProps) => {
    return (
        <Flex
            position="absolute"
            alignItems="center"
            justifyContent="center"
            textAlign="center"
            w={width}
            h={width}
            pointerEvents="none"
        >
            <Box
                w={width}
                h={width}
                borderRadius="full"
                position="absolute"
                top={0}
                left={0}
                bottom={0}
                right={0}
                margin="auto"
                borderColor="transparent"
                borderWidth={1}
                zIndex={1}
            />
            <Box
                bg={{ base: 'bg.subtle', _dark: 'bg.muted' }}
                w={width}
                h={width}
                borderRadius="full"
                position="absolute"
                top={0}
                left={0}
                bottom={0}
                right={0}
                margin="auto"
                // The empty part of the ring keeps a clear edge on both themes, so time away reads as a track
                // and not as a hole.
                boxShadow="inset 0 0 0 1px var(--chakra-colors-border-control)"
            />

            <Flex
                bg="bg"
                w={innerWidth}
                h={innerWidth}
                borderRadius="full"
                position="absolute"
                top={0}
                left={0}
                bottom={0}
                right={0}
                margin="auto"
                borderColor="border.control"
                borderWidth={1}
                zIndex={1}
                justifyContent="center"
                flexDirection="column"
            >
                <Flex alignItems="center" justifyContent="center" gap={1.5} textStyle="xs" color="fg.muted">
                    <Box w="8px" h="8px" borderRadius="2px" bg={COLORS.green} aria-hidden />
                    Online today
                </Flex>
                <Text
                    fontSize="xl"
                    lineHeight="1.2"
                    fontWeight="semibold"
                    letterSpacing="-0.02em"
                    color="fg"
                    fontVariantNumeric="tabular-nums"
                >
                    {onlineTime}
                </Text>
            </Flex>
        </Flex>
    );
};
