import { Box, chakra, Flex, Text, VStack } from '@chakra-ui/react';
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import '../../types/electron-bridge';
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

const SectionLink = chakra('button', {
    base: {
        display: 'block',
        width: '100%',
        textAlign: 'left',
        px: '2.5',
        py: '1.5',
        borderRadius: 'md',
        textStyle: 'sm',
        color: 'fg.muted',
        cursor: 'pointer',
        outline: '0',
        _hover: { bg: 'bg.muted', color: 'fg' },
        _focusVisible: { outline: '2px solid', outlineColor: 'brand.focusRing' },
    },
});

const goToSection = (id: string) => {
    const section = document.getElementById(id);
    section?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    // Move keyboard focus with the scroll, so Tab continues inside the section.
    section?.querySelector<HTMLElement>('input, button, select')?.focus({ preventScroll: true });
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

    return (
        <Flex p={4} gap={8} alignItems="flex-start" maxW="66rem" mx="auto">
            <Box
                as="nav"
                aria-label="Settings sections"
                display={{ base: 'none', lg: 'block' }}
                position="sticky"
                top="4rem"
                w="12rem"
                flexShrink={0}
            >
                <VStack gap={0.5} alignItems="stretch">
                    {SECTIONS.map(({ id, title }) => (
                        <SectionLink key={id} type="button" onClick={() => goToSection(id)}>
                            {title}
                        </SectionLink>
                    ))}
                </VStack>
                <Box px={2.5} pt={4}>
                    <AppVersion />
                </Box>
            </Box>
            <VStack gap={8} alignItems="stretch" flex="1" minW={0} maxW="48rem" pb={12}>
                <Text color="fg.muted" px={1} mb={-4}>
                    Changes are saved as you make them.
                </Text>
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
    );
};
