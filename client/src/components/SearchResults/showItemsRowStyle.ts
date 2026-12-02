import { SystemStyleObject } from '@chakra-ui/react';

/**
 * A row that stands for many items and lists them when chosen: an app on the Summary page, a group in Search.
 * The whole row takes the click. The fill under the pointer is the one table rows have, and the ring goes
 * around the row while its name has keyboard focus.
 */
export const SHOW_ITEMS_ROW: SystemStyleObject = {
    cursor: 'pointer',
    _hover: { bg: 'bg.subtle' },
    '&:has(button:focus-visible)': {
        outline: '2px solid',
        outlineColor: 'brand.focusRing',
        // Inside the row, so a scrolling table does not cut the ring off.
        outlineOffset: '-2px',
    },
};
