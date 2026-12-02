import { Mark, Text, TextProps } from '@chakra-ui/react';
import { Fragment, ReactNode } from 'react';
import { Tooltip } from '../ui/tooltip';

interface IProps extends TextProps {
    value?: string;
    /** Words to mark inside the text. Matching ignores case. */
    highlight?: string;
    /** Lines the text may take before it is cut off. */
    lines?: number;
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

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const markWords = (value: string, highlight?: string): ReactNode => {
    const words = (highlight ?? '').split(/\s+/).filter(Boolean).map(escapeRegExp);
    if (words.length === 0) {
        return value;
    }
    const parts = value.split(new RegExp(`(${words.join('|')})`, 'gi'));
    return parts.map((part, index) =>
        index % 2 === 1 ? (
            <Mark key={index} bg="brand.muted" color="inherit" borderRadius="2px" px="1px">
                {part}
            </Mark>
        ) : (
            <Fragment key={index}>{part}</Fragment>
        ),
    );
};

export const OverflowTextCell = ({ value, highlight, lines = 1, ...props }: IProps) => {
    return (
        <Tooltip content={value} disabled={!value}>
            <Text
                // One line is cut where the cell ends. Clamping it would cut at the last whole word and leave
                // the rest of the cell empty.
                truncate={lines === 1}
                lineClamp={lines > 1 ? lines : undefined}
                whiteSpace={lines > 1 ? 'normal' : undefined}
                minW={0}
                {...props}
            >
                {markWords(value ?? '', highlight)}
            </Text>
        </Tooltip>
    );
};
