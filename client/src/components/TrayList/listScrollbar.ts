import { SystemStyleObject } from '@chakra-ui/react';
import { useCallback, useEffect, useRef, useState } from 'react';

/** The width of the list's scrollbar. The rows give it up from their right padding, see TrayListItem. */
export const LIST_SCROLLBAR_WIDTH_PX = 6;

/** How long the scrollbar stays in view after the list last moved. */
export const SCROLLBAR_LINGER_MS = 800;

const SHOWN_THUMB = { bg: 'border.emphasized' };

/**
 * A thin scrollbar for the list in the tray popup: no track, and a rounded thumb that shows only while the
 * pointer is over the list or the list is moving (`data-scrolling`, see useIsScrolling).
 */
export const LIST_SCROLLBAR: SystemStyleObject = {
    // The bar's width is set aside whether or not the list is long enough to scroll, so the rows end at one
    // place in both cases and nothing moves when the thumb comes and goes.
    scrollbarGutter: 'stable',
    '&::-webkit-scrollbar': { width: `${LIST_SCROLLBAR_WIDTH_PX}px` },
    '&::-webkit-scrollbar-track': { bg: 'transparent' },
    '&::-webkit-scrollbar-thumb': { bg: 'transparent', borderRadius: 'full' },
    '&:hover::-webkit-scrollbar-thumb': SHOWN_THUMB,
    '&[data-scrolling]::-webkit-scrollbar-thumb': SHOWN_THUMB,
};

/**
 * True while a list is being scrolled and for a moment after. The keyboard and the trackpad can move a list
 * that the pointer is not over, and its scrollbar should show then too.
 */
export const useIsScrolling = () => {
    const [isScrolling, setIsScrolling] = useState(false);
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

    const onScroll = useCallback(() => {
        setIsScrolling(true);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setIsScrolling(false), SCROLLBAR_LINGER_MS);
    }, []);

    useEffect(() => () => clearTimeout(timer.current), []);

    return { isScrolling, onScroll };
};
