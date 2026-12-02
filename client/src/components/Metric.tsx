import { Flex, Text } from '@chakra-ui/react';
import { ReactNode } from 'react';

interface MetricProps {
    title: ReactNode;
    value: ReactNode;
    /** A second, quieter figure after the main one. */
    detail?: ReactNode;
}

export const Metric = ({ title, value, detail }: MetricProps) => (
    <Flex alignItems="baseline" gap={1.5} minW={0} whiteSpace="nowrap">
        <Text as="dt" color="fg.muted">
            {title}
        </Text>
        <Text
            as="dd"
            m={0}
            // A step under the page's heading, so the date stays the one headline of the row.
            textStyle={{ base: 'sm', lg: 'md' }}
            lineHeight="1.5rem"
            fontWeight="semibold"
            fontVariantNumeric="tabular-nums"
        >
            {value}
        </Text>
        {detail && (
            <Text as="dd" m={0} textStyle="xs" color="fg.muted">
                <Text as="span" aria-hidden>
                    ·{' '}
                </Text>
                {detail}
            </Text>
        )}
    </Flex>
);
