import { Box, Text } from '@chakra-ui/react';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Bar } from 'victory';

export interface BarTooltipContent {
    title: string;
    subtitle?: string;
    lines?: string[];
    color?: string;
}

interface PropsI {
    datum?: {};
    onClickBarItem?: any;
    getTooltipLabel: (datum: any) => BarTooltipContent;
    popoverTriggerRef?: any;
    x?: number;
    y?: number;
    theme?: any;
    centerTime?: boolean;
}

interface Anchor {
    x: number;
    top: number;
}

const TOOLTIP_HALF_WIDTH = 150;

const BarTooltip = ({ anchor, content }: { anchor: Anchor; content: BarTooltipContent }) => {
    // Keep the card inside the window when the pointer is near either edge.
    const left = Math.min(Math.max(anchor.x, TOOLTIP_HALF_WIDTH + 8), window.innerWidth - TOOLTIP_HALF_WIDTH - 8);

    return createPortal(
        <Box
            role="tooltip"
            position="fixed"
            left={`${left}px`}
            top={`${anchor.top - 8}px`}
            transform="translate(-50%, -100%)"
            maxW={`${TOOLTIP_HALF_WIDTH * 2}px`}
            minW="160px"
            bg="bg.panel"
            borderWidth="1px"
            borderColor="border"
            borderRadius="md"
            boxShadow="lg"
            px={3}
            py={2}
            zIndex={1500}
            pointerEvents="none"
            textStyle="xs"
        >
            <Box display="flex" alignItems="center" gap={2}>
                {content.color && (
                    <Box w="8px" h="8px" borderRadius="2px" bg={content.color} flexShrink={0} aria-hidden />
                )}
                <Text fontWeight="semibold" textStyle="sm" lineClamp={1}>
                    {content.title}
                </Text>
            </Box>
            {content.subtitle && (
                <Text mt={0.5} lineClamp={2} wordBreak="break-word">
                    {content.subtitle}
                </Text>
            )}
            {content.lines?.map((line) => (
                <Text key={line} mt={0.5} color="fg.muted" lineClamp={1}>
                    {line}
                </Text>
            ))}
        </Box>,
        document.body,
    );
};

export const BarWithTooltip = ({
    datum = {},
    onClickBarItem,
    getTooltipLabel,
    popoverTriggerRef = null,
    x = 0,
    y = 0,
    theme: _theme,
    centerTime: _centerTime,
    ...rest
}: PropsI) => {
    const [anchor, setAnchor] = useState<Anchor | null>(null);

    // The card follows the pointer along the bar and sits just above it.
    const track = (event: React.MouseEvent<SVGElement>) => {
        const rect = event.currentTarget.getBoundingClientRect();
        setAnchor({ x: event.clientX, top: rect.top });
    };

    const events = {
        onMouseEnter: track,
        onMouseMove: track,
        onMouseLeave: () => setAnchor(null),
        onClick: (event: React.MouseEvent) => {
            if (onClickBarItem && popoverTriggerRef) {
                setAnchor(null);
                onClickBarItem(datum, event.clientX);
            }
        },
    };

    return (
        <>
            <Bar datum={datum} x={x} y={y} {...rest} events={events} />
            {anchor && <BarTooltip anchor={anchor} content={getTooltipLabel(datum)} />}
        </>
    );
};
