import { Box, Button, Flex, Text } from '@chakra-ui/react';
import { ReactNode } from 'react';

interface SelectionBarProps {
    /** Names the bar for screen readers, e.g. "Set a category for the ticked apps". */
    label: string;
    /** What is ticked, e.g. "2" or "3 apps". The bar adds "selected". */
    counted: string;
    /** Unticks every row. */
    onClear: () => void;
    /** The size of Clear. The actions should have the same size, and the heading row the room for it. */
    size?: 'xs' | 'sm';
    /** The actions for the ticked rows. They stand at the right end. */
    children?: ReactNode;
}

/**
 * What a table's heading row shows while rows are ticked, in place of the column names: how many are ticked, a
 * way to untick them, and what can be done with them. It goes in one cell that spans every column after the
 * tick box. Every table with tick boxes uses it, so the count and the actions are in the same place in all of
 * them, and no row moves when the first box is ticked.
 */
export const SelectionBar = ({ label, counted, onClear, size = 'sm', children }: SelectionBarProps) => (
    <Flex role="group" aria-label={label} alignItems="center" gap={3} minW={0}>
        <Text fontWeight="medium" role="status" whiteSpace="nowrap" data-selection-count>
            {counted} selected
        </Text>
        <Button
            variant="outline"
            size={size}
            onClick={(event) => {
                // Clear leaves with the bar. Focus goes to the tick box beside it, which stays.
                const tickAll = event.currentTarget.closest('tr')?.querySelector<HTMLElement>('input[type="checkbox"]');
                onClear();
                tickAll?.focus();
            }}
        >
            Clear
        </Button>
        <Box flex="1" />
        {children}
    </Flex>
);
