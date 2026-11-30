import { Box, Flex, Text } from '@chakra-ui/react';
import { useColorModeValue } from '../ui/color-mode';
import { COLORS } from '../../constants';
import { shortTime } from '../../time.util';

export const ChartCircles = ({ width, innerWidth, onlineTimeMs, lastSessionMs, currentSession }) => {
    const mainTextColor = 'fg.muted';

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
                bg="bg.subtle"
                w={width}
                h={width}
                borderRadius="full"
                position="absolute"
                top={0}
                left={0}
                bottom={0}
                right={0}
                margin="auto"
                boxShadow={useColorModeValue(
                    'inset 0 0 0 1px var(--chakra-colors-border)',
                    'inset 0 0 0 1px var(--chakra-colors-border)',
                )}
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
                borderColor="border"
                borderWidth={1}
                zIndex={1}
                justifyContent="center"
                flexDirection="column"
            >
                <Flex alignItems="center" justifyContent="center" gap={1.5} textStyle="xs" color={mainTextColor}>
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
                    {onlineTimeMs}
                </Text>
                <Flex alignItems="center" justifyContent="center" gap={1.5} textStyle="xs" color={mainTextColor} mt={1}>
                    <Box w="8px" h="8px" borderRadius="2px" bg="brand.solid" aria-hidden />
                    This session{' '}
                    <Text as="span" color="brand.fg" fontWeight="medium">
                        {currentSession}
                    </Text>
                </Flex>
                {lastSessionMs ? (
                    <Text textStyle="xs" color={mainTextColor}>
                        Last session {shortTime(lastSessionMs, { largest: 2, units: ['d', 'h', 'm', 's'] })}
                    </Text>
                ) : null}
            </Flex>
        </Flex>
    );
};
