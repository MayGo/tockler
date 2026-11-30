import { ChakraProvider } from '@chakra-ui/react';
import { ReactNode } from 'react';
import { system } from '../../theme/system';
import { ColorMode, ColorModeProvider } from './color-mode';

interface ProviderProps {
    children: ReactNode;
    initialColorMode?: ColorMode;
}

export const Provider = ({ children, initialColorMode }: ProviderProps) => (
    <ChakraProvider value={system}>
        <ColorModeProvider initialColorMode={initialColorMode}>{children}</ColorModeProvider>
    </ChakraProvider>
);
