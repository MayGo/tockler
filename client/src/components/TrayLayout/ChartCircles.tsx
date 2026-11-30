import { Box, Flex, Text } from '@chakra-ui/react';
import { useColorModeValue } from '../ui/color-mode';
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
                <Text textStyle="xs" color={mainTextColor}>
                    Online today
                </Text>
                <Text fontSize="3xl" lineHeight="1.15" fontWeight="semibold" letterSpacing="-0.02em" color="fg">
                    {onlineTimeMs}
                </Text>
                <Text textStyle="xs" color={mainTextColor} mt={1.5}>
                    This session{' '}
                    <Text as="span" color="brand.fg" fontWeight="medium">
                        {currentSession}
                    </Text>
                </Text>
                {lastSessionMs ? (
                    <Text textStyle="xs" color={mainTextColor}>
                        Last session {shortTime(lastSessionMs, { largest: 2, units: ['d', 'h', 'm', 's'] })}
                    </Text>
                ) : null}
            </Flex>
        </Flex>
    );
};
