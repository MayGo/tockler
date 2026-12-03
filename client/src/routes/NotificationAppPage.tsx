import { Box, Text } from '@chakra-ui/react';
import { memo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ShortTimeInterval } from '../components/TrayList/ShortTimeInterval';

const NotificationAppPageTemp = () => {
    // The main process opens this page with the session's length in the address.
    const [searchParams] = useSearchParams();
    const currentSession = Number(searchParams.get('durationMs')) || 0;

    return (
        <Box
            p={1}
            bg={'brand.mainColor'}
            height="100vh"
            width="full"
            overflow="hidden"
            display="flex"
            justifyContent="center"
            alignItems="center"
        >
            <Text fontSize="sm" color="white" textAlign="center">
                {currentSession > 0 && <ShortTimeInterval totalMs={currentSession} />}
            </Text>
        </Box>
    );
};

export const NotificationAppPage = memo(NotificationAppPageTemp);
