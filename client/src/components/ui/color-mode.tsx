import { createContext, ReactNode, useCallback, useContext, useLayoutEffect, useMemo, useState } from 'react';

export type ColorMode = 'light' | 'dark';

interface ColorModeContextValue {
    colorMode: ColorMode;
    setColorMode: (colorMode: string) => void;
    toggleColorMode: () => void;
}

export const toColorMode = (value: unknown): ColorMode => (value === 'dark' ? 'dark' : 'light');

// Chakra UI v2 remembered the mode here. Older versions of the app never wrote it to the config.
const LEGACY_STORAGE_KEY = 'chakra-ui-color-mode';

/** The mode to start in: the saved theme, or what a version built on Chakra UI v2 left behind. */
export const readInitialColorMode = (savedTheme: unknown): ColorMode =>
    toColorMode(savedTheme ?? window.localStorage.getItem(LEGACY_STORAGE_KEY));

// Components rendered without the provider (unit tests) get light mode and inert setters.
const ColorModeContext = createContext<ColorModeContextValue>({
    colorMode: 'light',
    setColorMode: () => {},
    toggleColorMode: () => {},
});

const applyToDocument = (colorMode: ColorMode) => {
    const root = document.documentElement;
    // Chakra's `_dark` and `_light` conditions match these class names.
    root.classList.toggle('dark', colorMode === 'dark');
    root.classList.toggle('light', colorMode === 'light');
    root.dataset.theme = colorMode;
    root.style.colorScheme = colorMode;
};

interface ColorModeProviderProps {
    children: ReactNode;
    initialColorMode?: ColorMode;
}

/**
 * The saved theme lives in the Electron config and the main process broadcasts changes,
 * so this provider only holds the current mode and mirrors it onto the document.
 */
export const ColorModeProvider = ({ children, initialColorMode = 'light' }: ColorModeProviderProps) => {
    const [colorMode, setColorModeState] = useState<ColorMode>(initialColorMode);

    useLayoutEffect(() => {
        applyToDocument(colorMode);
    }, [colorMode]);

    const setColorMode = useCallback((next: string) => setColorModeState(toColorMode(next)), []);
    const toggleColorMode = useCallback(
        () => setColorModeState((current) => (current === 'dark' ? 'light' : 'dark')),
        [],
    );

    const value = useMemo(
        () => ({ colorMode, setColorMode, toggleColorMode }),
        [colorMode, setColorMode, toggleColorMode],
    );

    return <ColorModeContext.Provider value={value}>{children}</ColorModeContext.Provider>;
};

export const useColorMode = () => useContext(ColorModeContext);

export function useColorModeValue<TLight, TDark>(light: TLight, dark: TDark): TLight | TDark {
    const { colorMode } = useColorMode();
    return colorMode === 'dark' ? dark : light;
}
