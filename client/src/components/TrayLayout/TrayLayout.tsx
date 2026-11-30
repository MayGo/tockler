import { Box, Flex, VisuallyHidden } from '@chakra-ui/react';
import { TrayMenu } from './TrayMenu';

interface TrayLayoutProps {
    children: React.ReactNode;
}

export function TrayLayout({ children }: TrayLayoutProps) {
    return (
        <Flex flexDirection="column" w="100%" h="100vh" overflow="hidden" bg="bg">
            <TrayMenu />
            <Box as="main" flex="1" overflowY="auto">
                <VisuallyHidden asChild>
                    <h1>Tockler</h1>
                </VisuallyHidden>
                {children}
            </Box>
        </Flex>
    );
}
