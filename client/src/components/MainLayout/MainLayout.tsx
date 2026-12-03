import { Box, chakra, VisuallyHidden } from '@chakra-ui/react';
import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useRecordingPaused } from '../../hooks/useRecordingPaused';
import { RecordingPausedNotice } from '../RecordingPausedNotice';
import { HeaderMenu, NAV_ITEMS } from './HeaderMenu';

const DEFAULT_TITLE = 'Timeline';

// Hidden until it has keyboard focus; lets keyboard users jump past the navigation.
const SkipLink = chakra('a', {
    base: {
        position: 'fixed',
        top: '2',
        left: '2',
        zIndex: 200,
        px: '3',
        py: '1.5',
        borderRadius: 'md',
        bg: 'brand.solid',
        color: 'white',
        fontWeight: 'medium',
        transform: 'translateY(-200%)',
        _focusVisible: {
            transform: 'none',
            outline: '2px solid',
            outlineColor: 'brand.focusRing',
            outlineOffset: '2px',
        },
    },
});

// The app routes by URL hash, so the link moves focus itself instead of changing the hash.
const focusMain = (event: React.MouseEvent) => {
    event.preventDefault();
    document.getElementById('main-content')?.focus();
};

const usePageTitle = () => {
    const { pathname } = useLocation();
    return NAV_ITEMS.find((item) => pathname.startsWith(item.to))?.title ?? DEFAULT_TITLE;
};

// These pages show their own title; the others are named by the navigation and get a hidden one.
const PAGES_WITH_OWN_TITLE: string[] = ['/app/settings'];

export function MainLayout() {
    const title = usePageTitle();
    const { pathname } = useLocation();
    const { isPaused, setPaused } = useRecordingPaused();
    const hasOwnTitle = PAGES_WITH_OWN_TITLE.some((path) => pathname.startsWith(path));

    useEffect(() => {
        document.title = `${title} · Tockler`;
    }, [title]);

    return (
        <Box w="100%" minH="100vh">
            <SkipLink href="#main-content" onClick={focusMain}>
                Skip to content
            </SkipLink>
            <HeaderMenu />
            {isPaused && <RecordingPausedNotice onResume={() => void setPaused(false)} />}
            <Box as="main" id="main-content" tabIndex={-1} outline="0" maxW="1760px" mx="auto">
                {/* The navigation shows where you are; this names the page for screen readers. */}
                {!hasOwnTitle && (
                    <VisuallyHidden asChild>
                        <h1>{title}</h1>
                    </VisuallyHidden>
                )}
                <Outlet />
            </Box>
        </Box>
    );
}
