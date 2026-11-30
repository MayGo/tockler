import { Text } from '@chakra-ui/react';
import { useEffect, useState } from 'react';
import '../../types/electron-bridge';

export const AppVersion = () => {
    const [appVersion, setAppVersion] = useState('');

    useEffect(() => {
        const fetchVersion = async () => {
            try {
                if (window?.electronBridge?.appVersion) {
                    const version = await window.electronBridge.appVersion();
                    setAppVersion(version);
                }
            } catch (error) {
                console.error('Error fetching app version:', error);
            }
        };

        void fetchVersion();
    }, []);

    return (
        <Text textStyle="xs" color="fg.muted">
            Tockler {appVersion}
        </Text>
    );
};
