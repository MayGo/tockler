import { Box, Text } from '@chakra-ui/react';
import { ReactNode } from 'react';

interface MetricProps {
    title: string;
    value: ReactNode;
    /** A second, quieter figure under the main one. */
    detail?: ReactNode;
}

export const Metric = ({ title, value, detail }: MetricProps) => (
    <Box minW={0}>
        <Text as="dt" textStyle="xs" color="fg.muted" whiteSpace="nowrap">
            {title}
        </Text>
        <Text as="dd" textStyle="lg" fontWeight="semibold" letterSpacing="-0.01em" whiteSpace="nowrap">
            {value}
        </Text>
        {detail && (
            <Text as="dd" textStyle="xs" color="fg.muted" whiteSpace="nowrap">
                {detail}
            </Text>
        )}
    </Box>
);
