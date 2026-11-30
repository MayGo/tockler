import { Text, TextProps } from '@chakra-ui/react';

import { Tooltip } from '../ui/tooltip';

interface IProps extends TextProps {
    value?: string;
}

export const OverflowText = ({ children, ...props }: TextProps) => {
    return (
        <Tooltip content={children}>
            <Text truncate {...props}>
                {children}
            </Text>
        </Tooltip>
    );
};

export const OverflowTextCell = ({ value }: IProps) => {
    return (
        <Tooltip content={value}>
            <Text lineClamp={1}>{value}</Text>
        </Tooltip>
    );
};
