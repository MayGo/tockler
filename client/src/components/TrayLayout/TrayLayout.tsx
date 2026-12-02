import { Box, Flex, VisuallyHidden } from '@chakra-ui/react';
import { TrayMenu } from './TrayMenu';

interface TrayLayoutProps {
    children: React.ReactNode;
}

export function TrayLayout({ children }: TrayLayoutProps) {
    return (
        <Flex flexDirection="column" w="100%" h="100vh" overflow="hidden" bg="bg">
            <TrayMenu />
            {/* The page keeps its form and the dial in place and scrolls only its list of tasks. */}
            <Box as="main" flex="1" minH={0} display="flex" flexDirection="column" overflow="hidden">
                <VisuallyHidden asChild>
                    <h1>Tockler</h1>
                </VisuallyHidden>
                {children}
            </Box>
        </Flex>
    );
}
