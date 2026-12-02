import { Box, Button, Flex, Text } from '@chakra-ui/react';
import { ReactNode } from 'react';

/** Finds the bar from the row it stands in, for a row that makes room for it while it shows. */
export const SELECTION_BAR = '[data-selection-bar]';

interface SelectionBarProps {
    /** Names the bar for screen readers, e.g. "Set a category for the ticked apps". */
    label: string;
    /** What is ticked, e.g. "2" or "3 apps". The bar adds "selected". */
    counted: string;
    /** Unticks every row. */
    onClear: () => void;
    /** The table's tick box for every row. Keyboard focus goes there on Clear, because the bar leaves with it. */
    focusAfterClear: () => HTMLElement | null | undefined;
    /** The actions for the ticked rows. They stand at the right end. */
    children?: ReactNode;
}

/**
 * What the row above a table's column names shows while rows are ticked: how many are ticked, a way to untick
 * them, and what can be done with them. Every table with tick boxes uses it, so the count and the actions look
 * the same and are in the same place in all of them. The column names and their sort buttons stay under it.
 *
 * The strip is 40px high and takes the room of a 32px button: it reaches 4px past its place above and below,
 * so a toolbar made for buttons keeps its height when the bar comes and goes.
 */
export const SelectionBar = ({ label, counted, onClear, focusAfterClear, children }: SelectionBarProps) => (
    <Flex
        role="group"
        aria-label={label}
        data-selection-bar
        alignItems="center"
        gap={3}
        flex="1"
        minW={0}
        h="10"
        my="-1"
        ps={3}
        // The buttons are 4px from the strip's top and bottom; the last one is as far from its end.
        pe={1}
        bg="brand.subtle"
        borderRadius="md"
    >
        <Text fontWeight="medium" role="status" whiteSpace="nowrap" data-selection-count>
            {counted} selected
        </Text>
        <Button
            variant="outline"
            onClick={(event) => {
                const tickAll = focusAfterClear();
                onClear();
                // A click with the pointer leaves the page where it is, however far down the list it was made.
                // From the keyboard the page follows the focus.
                tickAll?.focus({ preventScroll: event.detail > 0 });
            }}
        >
            Clear
        </Button>
        <Box flex="1" />
        {children}
    </Flex>
);
