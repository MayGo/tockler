import { Box, Flex, Link } from '@chakra-ui/react';
import { ReactNode } from 'react';
import { TocklerLogo } from './TocklerLogo';
import { TocklerLogoText } from './TocklerLogoText';

interface HeaderProps {
    children: ReactNode;
    brandLinkProps?: Record<string, unknown>;
    brandLabel?: string;
}

export const HEADER_HEIGHT = '48px';

export const Header = ({ children, brandLinkProps, brandLabel = 'Tockler, go to timeline' }: HeaderProps) => (
    <Flex
        as="header"
        bg="bg"
        w="100%"
        h={HEADER_HEIGHT}
        alignItems="stretch"
        zIndex={100}
        borderBottomWidth="1px"
        borderBottomColor="border"
        position="sticky"
        top={0}
        px={{ base: 3, md: 4 }}
        gap={{ base: 2, md: 4 }}
    >
        <Link
            as={brandLinkProps ? undefined : 'div'}
            {...brandLinkProps}
            aria-label={brandLinkProps ? brandLabel : undefined}
            display="flex"
            alignItems="center"
            gap={2.5}
            color="fg"
            borderRadius="md"
            _hover={{ textDecoration: 'none' }}
            flexShrink={0}
        >
            <TocklerLogo boxSize="24px" aria-hidden />
            <Box pt="3px" display={{ base: 'none', sm: 'block' }}>
                <TocklerLogoText aria-hidden />
            </Box>
        </Link>
        {children}
    </Flex>
);
