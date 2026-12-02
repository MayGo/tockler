import { Box, BoxProps, chakra, HTMLChakraProps } from '@chakra-ui/react';
import { LuChevronRight } from 'react-icons/lu';

const NameButton = chakra('button', {
    base: {
        minW: '0',
        p: '0',
        bg: 'transparent',
        font: 'inherit',
        color: 'inherit',
        textAlign: 'start',
        cursor: 'pointer',
        // The row shows the focus, see SHOW_ITEMS_ROW in showItemsRowStyle.
        outline: '0',
    },
});

interface ShowItemsNameProps extends Omit<HTMLChakraProps<'button'>, 'aria-label' | 'onClick'> {
    /** What the row is about. Screen readers hear "Show items for Slack". */
    label: string;
}

/**
 * The name of a row that lists its items when chosen (see SHOW_ITEMS_ROW in showItemsRowStyle), as the row's
 * one control for the keyboard and for screen readers. It has no click handler of its own: a click on it, or
 * Enter or Space, reaches the row like a click anywhere else in the row, and the row acts once.
 */
export const ShowItemsName = ({ label, children, ...rest }: ShowItemsNameProps) => (
    <NameButton type="button" aria-label={`Show items for ${label}`} {...rest}>
        {children}
    </NameButton>
);

/** The mark at the right end of such a row: there is more behind it. */
export const RowChevron = (props: BoxProps) => (
    <Box as="span" display="flex" color="fg.muted" aria-hidden {...props}>
        <LuChevronRight size={16} />
    </Box>
);
