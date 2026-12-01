import { Box, BoxProps, Flex, Heading, Text } from '@chakra-ui/react';
import { ReactNode } from 'react';
import { SHORT_WINDOW } from '../theme/theme.utils';

interface CardBoxProps extends Omit<BoxProps, 'title'> {
    title?: string;
    /** A quiet note after the title, such as the period the section covers. */
    subtitle?: string;
    extra?: ReactNode;
    p?: number;
    divider?: boolean;
    /** Less padding above and below in a short window. */
    dense?: boolean;
}

/** A titled section of a page. */
export const CardBox = ({ title, subtitle, children, extra, p = 4, divider, dense, ...rest }: CardBoxProps) => (
    <Box
        as={title ? 'section' : 'div'}
        aria-label={title}
        width="100%"
        borderWidth="1px"
        borderRadius="lg"
        borderColor="border"
        bg="bg"
        {...rest}
    >
        {title && (
            <Flex
                justifyContent="space-between"
                alignItems="center"
                gap={3}
                px={p}
                pt={divider ? 3 : p}
                pb={divider ? 3 : 0}
                borderBottomWidth={divider ? '1px' : 0}
                borderColor="border"
                minH={divider ? 12 : undefined}
            >
                <Flex alignItems="baseline" gap={2} minW={0}>
                    <Heading as="h2" size="md">
                        {title}
                    </Heading>
                    {subtitle && (
                        <Text textStyle="xs" color="fg.muted" whiteSpace="nowrap">
                            {subtitle}
                        </Text>
                    )}
                </Flex>
                {extra}
            </Flex>
        )}
        <Box
            p={p}
            pt={title && !divider ? 3 : p}
            css={dense ? { [SHORT_WINDOW]: { paddingBlock: 'var(--chakra-spacing-3)' } } : undefined}
        >
            {children}
        </Box>
    </Box>
);
