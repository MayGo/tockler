import { ChakraProvider } from '@chakra-ui/react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { system } from '../../theme/system';
import { MainLayout } from './MainLayout';

vi.mock('../../hooks/useRecordingPaused', () => ({
    useRecordingPaused: () => ({ isPaused: false, setPaused: vi.fn() }),
}));
vi.mock('./HeaderMenu', () => ({ NAV_ITEMS: [], HeaderMenu: () => <nav /> }));

const open = (path: string) =>
    render(
        <ChakraProvider value={system}>
            <MemoryRouter initialEntries={[path]}>
                <Routes>
                    <Route path="/app" element={<MainLayout />}>
                        <Route path="*" element={<p>Page</p>} />
                    </Route>
                </Routes>
            </MemoryRouter>
        </ChakraProvider>,
    );

describe('MainLayout', () => {
    it('leaves the whole window to Wrapped, and shows the navigation elsewhere', () => {
        const { unmount } = open('/app/wrapped/2026');
        expect(screen.getByText('Page')).toBeInTheDocument();
        expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
        unmount();
        open('/app/summary');
        expect(screen.getByRole('navigation')).toBeInTheDocument();
    });
});
