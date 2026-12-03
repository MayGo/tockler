import { Box, chakra, Flex, Text, VisuallyHidden, VStack } from '@chakra-ui/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import '../../types/electron-bridge';
import { HEADER_HEIGHT } from '../Header/Header';
import { AnalyserForm } from './AnalyserForm';
import { AppCategoryForm } from './AppCategoryForm';
import { AppForm } from './AppForm';
import { AppVersion } from './AppVersion';
import { CategoryForm } from './CategoryForm';
import { DataForm } from './DataForm';
import { PrivacyForm } from './PrivacyForm';
import { SavedProvider } from './SavedSign';
import { WorkForm } from './WorkForm';

const SECTIONS = [
    { id: 'general', title: 'General' },
    { id: 'workday', title: 'Workday and breaks' },
    { id: 'tracking', title: 'Tracking' },
    { id: 'privacy', title: 'Privacy' },
    { id: 'categories', title: 'Categories' },
    { id: 'analyser', title: 'Task suggestions' },
];

const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']);

const SectionLink = chakra('button', {
    base: {
        display: 'block',
        textAlign: 'left',
        px: '2.5',
        py: '1.5',
        borderRadius: 'md',
        textStyle: 'sm',
        color: 'fg.muted',
        whiteSpace: 'nowrap',
        cursor: 'pointer',
        outline: '0',
        _hover: { bg: 'bg.muted', color: 'fg' },
        _focusVisible: { outline: '2px solid', outlineColor: 'brand.focusRing', outlineOffset: '-2px' },
        // The section being read.
        _currentPage: { bg: 'brand.subtle', color: 'brand.fg', fontWeight: 'medium' },
    },
});

const goToSection = (id: string) => {
    const section = document.getElementById(id);
    section?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    // Move keyboard focus with the scroll, so Tab continues inside the section.
    section?.querySelector<HTMLElement>('input, button, select')?.focus({ preventScroll: true });
};

/**
 * The section to mark in the section links: the last one whose heading has passed a line a third of the way down
 * the window. A section chosen from the links stays marked until the user scrolls, because a short last section
 * can never reach that line.
 */
const useCurrentSection = () => {
    const [current, setCurrent] = useState(SECTIONS[0].id);
    const chosenRef = useRef<string | null>(null);

    useEffect(() => {
        const update = () => {
            if (chosenRef.current) {
                return;
            }
            const line = window.innerHeight * 0.35;
            const passed = SECTIONS.filter(({ id }) => {
                const top = document.getElementById(id)?.getBoundingClientRect().top;
                return top !== undefined && top <= line;
            });
            setCurrent(passed[passed.length - 1]?.id ?? SECTIONS[0].id);
        };
        // Scrolling by hand ends the choice; the scroll the link itself starts does not.
        const release = () => {
            chosenRef.current = null;
        };
        const releaseOnKey = (event: KeyboardEvent) => {
            if (SCROLL_KEYS.has(event.key)) {
                release();
            }
        };
        update();
        window.addEventListener('scroll', update, { passive: true });
        window.addEventListener('resize', update);
        window.addEventListener('wheel', release, { passive: true });
        window.addEventListener('touchmove', release, { passive: true });
        window.addEventListener('keydown', releaseOnKey);
        return () => {
            window.removeEventListener('scroll', update);
            window.removeEventListener('resize', update);
            window.removeEventListener('wheel', release);
            window.removeEventListener('touchmove', release);
            window.removeEventListener('keydown', releaseOnKey);
        };
    }, []);

    const choose = useCallback((id: string) => {
        chosenRef.current = id;
        setCurrent(id);
    }, []);

    return [current, choose] as const;
};

export const SettingsForm = () => {
    // Other pages can link straight to a section, e.g. App usage to Categories.
    const { state } = useLocation();
    const requestedSection = (state as { section?: string } | null)?.section;
    useEffect(() => {
        if (requestedSection) {
            document.getElementById(requestedSection)?.scrollIntoView({ block: 'start' });
        }
    }, [requestedSection]);

    const [currentSection, chooseSection] = useCurrentSection();

    const links = SECTIONS.map(({ id, title }) => (
        <SectionLink
            key={id}
            type="button"
            aria-current={currentSection === id ? 'page' : undefined}
            onClick={() => {
                chooseSection(id);
                goToSection(id);
            }}
        >
            {title}
        </SectionLink>
    ));

    return (
        <SavedProvider>
            {/* Narrow windows: the section links run across the top and stay there while the page scrolls. */}
            <Flex
                as="nav"
                aria-label="Settings sections"
                display={{ base: 'flex', lg: 'none' }}
                position="sticky"
                top={HEADER_HEIGHT}
                zIndex={10}
                gap={1}
                px={3}
                py={1.5}
                bg="bg"
                borderBottomWidth="1px"
                borderColor="border"
                overflowX="auto"
            >
                {links}
            </Flex>
            {/* A reading width, centred in the window. */}
            <Flex p={4} gap={8} alignItems="flex-start" maxW="66rem" mx="auto">
                <Box
                    as="nav"
                    aria-label="Settings sections"
                    display={{ base: 'none', lg: 'block' }}
                    position="sticky"
                    top="4.5rem"
                    w="12rem"
                    flexShrink={0}
                >
                    <VStack gap={0.5} alignItems="stretch">
                        {links}
                    </VStack>
                    {/* Set apart from the links by a line: it is a fact about the app, not a place to go. */}
                    <Box px={2.5} pt={3} mt={4} borderTopWidth="1px" borderColor="border">
                        <AppVersion />
                    </Box>
                </Box>
                <VStack gap={8} alignItems="stretch" flex="1" minW={0} pb={12}>
                    {/* Like the other pages, this one is named by its tab; the heading is there for screen readers.
                        What a visitor most needs to know about the page comes first. It starts at the left edge
                        of the cards, as the section headings do. */}
                    <Box mb={-3}>
                        <VisuallyHidden asChild>
                            <h1>Settings</h1>
                        </VisuallyHidden>
                        <Text color="fg.muted">Changes are saved as you make them.</Text>
                    </Box>
                    <AppForm />
                    <WorkForm />
                    <DataForm />
                    <PrivacyForm />
                    <Box>
                        <CategoryForm />
                        <AppCategoryForm />
                    </Box>
                    <AnalyserForm />
                    <Box display={{ base: 'block', lg: 'none' }}>
                        <AppVersion />
                    </Box>
                </VStack>
            </Flex>
        </SavedProvider>
    );
};
