import { Link as RouterLink } from 'react-router-dom';
import { Box, Center } from '@chakra-ui/react';
import { Button } from '@chakra-ui/react';

export const MenuItem = ({ to, icon, title }) => (
    <Box>
        <Button variant="ghost" asChild>
            <RouterLink to={to}>
                <Center>
                    <Box pr={2}>{icon}</Box>
                    {title}
                </Center>
            </RouterLink>
        </Button>
    </Box>
);
