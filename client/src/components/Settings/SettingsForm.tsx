import { Box, chakra, Flex, Heading, HeadingProps, Text, VStack } from '@chakra-ui/react';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import '../../types/electron-bridge';
import { HEADER_HEIGHT } from '../Header/Header';
import { AnalyserForm } from './AnalyserForm';
import { AppCategoryForm } from './AppCategoryForm';
import { AppForm } from './AppForm';
import { AppVersion } from './AppVersion';
import { CategoryForm } from './CategoryForm';
import { DataForm } from './DataForm';
import { WorkForm } from './WorkForm';

const SECTIONS = [
    { id: 'general', title: 'General' },
    { id: 'workday', title: 'Workday and breaks' },
    { id: 'tracking', title: 'Tracking' },
    { id: 'categories', title: 'Categories' },
    { id: 'analyser', title: 'Task suggestions' },
];

const PageTitle = (props: HeadingProps) => (
    <Heading as="h1" size="xl" fontWeight="semibold" {...props}>
        Settings
    </Heading>
);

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

/** The section nearest the top of the window, for marking it in the section links. */
const useCurrentSection = () => {
    const [current, setCurrent] = useState(SECTIONS[0].id);

    useEffect(() => {
        const update = () => {
            const line = window.innerHeight * 0.35;
            // The end only counts once the page has been scrolled; a page that fits the window starts at the top.
            const reachedEnd =
                window.scrollY > 8 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
            const passed = SECTIONS.filter(({ id }) => {
                const top = document.getElementById(id)?.getBoundingClientRect().top;
                return top !== undefined && top <= line;
            });
            if (window.scrollY <= 8) {
                setCurrent(SECTIONS[0].id);
                return;
            }
            setCurrent(
                reachedEnd ? SECTIONS[SECTIONS.length - 1].id : (passed[passed.length - 1]?.id ?? SECTIONS[0].id),
            );
        };
        update();
        window.addEventListener('scroll', update, { passive: true });
        window.addEventListener('resize', update);
        return () => {
            window.removeEventListener('scroll', update);
            window.removeEventListener('resize', update);
        };
    }, []);

    return current;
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

    const currentSection = useCurrentSection();

    const links = SECTIONS.map(({ id, title }) => (
        <SectionLink
            key={id}
            type="button"
            aria-current={currentSection === id ? 'page' : undefined}
            onClick={() => goToSection(id)}
        >
            {title}
        </SectionLink>
    ));

    return (
        <>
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
                    <PageTitle px={2.5} mb={3} />
                    <VStack gap={0.5} alignItems="stretch">
                        {links}
                    </VStack>
                    <Box px={2.5} pt={4}>
                        <AppVersion />
                    </Box>
                </Box>
                <VStack gap={8} alignItems="stretch" flex="1" minW={0} maxW="48rem" pb={12}>
                    <Box mb={-4}>
                        <PageTitle display={{ base: 'block', lg: 'none' }} px={1} mb={1} />
                        <Text color="fg.muted" px={1} lineHeight="1.75rem">
                            Changes are saved as you make them.
                        </Text>
                    </Box>
                    <AppForm />
                    <WorkForm />
                    <DataForm />
                    <Box>
                        <CategoryForm />
                        <AppCategoryForm />
                    </Box>
                    <AnalyserForm />
                    <Box display={{ base: 'block', lg: 'none' }} px={1}>
                        <AppVersion />
                    </Box>
                </VStack>
            </Flex>
        </>
    );
};
