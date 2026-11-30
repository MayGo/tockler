import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ColorModeProvider, readInitialColorMode, useColorMode, useColorModeValue } from './color-mode';

const Probe = () => {
    const { colorMode, setColorMode, toggleColorMode } = useColorMode();
    const label = useColorModeValue('light value', 'dark value');
    return (
        <div>
            <span data-testid="mode">{colorMode}</span>
            <span data-testid="value">{label}</span>
            <button onClick={() => setColorMode('dark')}>dark</button>
            <button onClick={toggleColorMode}>toggle</button>
        </div>
    );
};

afterEach(() => {
    window.localStorage.clear();
    document.documentElement.className = '';
});

describe('readInitialColorMode', () => {
    it('uses the saved theme', () => {
        window.localStorage.setItem('chakra-ui-color-mode', 'light');
        expect(readInitialColorMode('dark')).toBe('dark');
    });

    it('falls back to the mode Chakra UI v2 stored', () => {
        window.localStorage.setItem('chakra-ui-color-mode', 'dark');
        expect(readInitialColorMode(undefined)).toBe('dark');
    });

    it('defaults to light', () => {
        expect(readInitialColorMode(undefined)).toBe('light');
        expect(readInitialColorMode('something else')).toBe('light');
    });
});

describe('ColorModeProvider', () => {
    it('starts in the given mode and marks the document', () => {
        render(
            <ColorModeProvider initialColorMode="dark">
                <Probe />
            </ColorModeProvider>,
        );

        expect(screen.getByTestId('mode')).toHaveTextContent('dark');
        expect(screen.getByTestId('value')).toHaveTextContent('dark value');
        expect(document.documentElement).toHaveClass('dark');
        expect(document.documentElement).not.toHaveClass('light');
    });

    it('switches mode and updates the document', () => {
        render(
            <ColorModeProvider>
                <Probe />
            </ColorModeProvider>,
        );
        expect(document.documentElement).toHaveClass('light');

        act(() => screen.getByText('dark').click());
        expect(screen.getByTestId('mode')).toHaveTextContent('dark');
        expect(document.documentElement).toHaveClass('dark');

        act(() => screen.getByText('toggle').click());
        expect(screen.getByTestId('mode')).toHaveTextContent('light');
        expect(document.documentElement).toHaveClass('light');
    });
});
