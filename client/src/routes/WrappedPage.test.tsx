import { ChakraProvider } from '@chakra-ui/react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Slide } from '../components/Wrapped/slides';
import { getWrapped, getWrappedPatterns } from '../services/wrapped.api';
import { system } from '../theme/system';
import { WrappedPage } from './WrappedPage';

vi.mock('../logger');
vi.mock('../services/wrapped.api');
vi.mock('../components/Wrapped/WrappedPlayer', () => ({
    WrappedPlayer: (props: {
        slides: Slide[];
        onHide: (id: string) => void;
        hiddenCount: number;
        onShowHidden: () => void;
    }) => (
        <div>
            {props.slides.map((slide) => (
                <p key={slide.id}>
                    {slide.title}
                    {slide.canHide && <button onClick={() => props.onHide(slide.id)}>Hide</button>}
                </p>
            ))}
            {props.hiddenCount > 0 && <button onClick={props.onShowHidden}>Show {props.hiddenCount}</button>}
        </div>
    ),
}));

const open = (path: string) =>
    render(
        <ChakraProvider value={system}>
            <MemoryRouter initialEntries={[path]}>
                <Routes>
                    <Route path="/app/wrapped/:year" element={<WrappedPage />} />
                </Routes>
            </MemoryRouter>
        </ChakraProvider>,
    );

const emptyYear = (days: number) => ({
    year: 2023,
    isYearOver: true,
    dayHours: Array.from({ length: 365 }, (_, day) => (day < days ? 5 : 0)),
    daySpans: Array.from({ length: 365 }, (_, day): [number, number] | null => (day < days ? [540, 1000] : null)),
    clockHours: Array.from({ length: 24 }, () => 1),
    years: [{ year: 2023, hours: 5 * days }],
    appHours: 0,
    appCount: 0,
    apps: [],
    visitCounts: [],
    medianVisitSeconds: 0,
    visitsOver25Minutes: 0,
    hops: [],
    switchesPerHour: Array.from({ length: 12 }, () => null),
    newApps: [],
    resumed: { days: 0, of: 0 },
    tasks: [],
});

describe('WrappedPage', () => {
    beforeEach(() => {
        localStorage.clear();
        vi.mocked(getWrapped).mockReset();
        vi.mocked(getWrappedPatterns).mockReset().mockResolvedValue([]);
    });

    it('asks for the year in the address and shows its slides', async () => {
        vi.mocked(getWrapped).mockResolvedValue(emptyYear(30));
        open('/app/wrapped/2023');
        expect(screen.getByRole('status')).toHaveTextContent('Adding up 2023');
        expect(await screen.findByText('Your 2023 came in waves.')).toBeInTheDocument();
        expect(getWrapped).toHaveBeenCalledWith(2023);
    });

    it('says so when there is too little to show', async () => {
        vi.mocked(getWrapped).mockResolvedValue(emptyYear(3));
        open('/app/wrapped/2023');
        expect(await screen.findByText('Not enough to wrap up in 2023 yet.')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Back to Summary' })).toHaveAttribute('href', '/app/summary');
    });

    it('says so when the figures could not be read', async () => {
        vi.mocked(getWrapped).mockRejectedValue(new Error('locked'));
        open('/app/wrapped/2023');
        expect(await screen.findByText('Could not add up 2023.')).toBeInTheDocument();
    });

    it('keeps a slide hidden until it is asked for again', async () => {
        vi.mocked(getWrapped).mockResolvedValue(emptyYear(30));
        vi.mocked(getWrappedPatterns).mockResolvedValue(
            (['Blender', 'Maps'] as const).map((name) => ({
                id: `one-day/${name}`,
                kind: 'one-day',
                thing: { kind: name === 'Maps' ? 'site' : 'app', name },
                date: '2023-05-01',
                hours: 5,
                share: 0.8,
                others: [],
            })),
        );
        const { unmount } = open('/app/wrapped/2023');
        expect(await screen.findByText('1 May belonged to Maps.')).toBeInTheDocument();
        expect(getWrappedPatterns).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
        expect(screen.queryByText('1 May belonged to Maps.')).not.toBeInTheDocument();
        const stored = localStorage.getItem('tockler-wrapped-hidden');
        expect(stored).toMatch(/^\["\w+"\]$/);
        expect(stored).not.toContain('Maps');

        unmount();
        open('/app/wrapped/2023');
        expect(await screen.findByText('1 May belonged to Blender.')).toBeInTheDocument();
        expect(screen.queryByText('1 May belonged to Maps.')).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Show 1' }));
        expect(screen.getByText('1 May belonged to Maps.')).toBeInTheDocument();
    });

    it('shows the rest when patterns could not be looked for', async () => {
        vi.mocked(getWrapped).mockResolvedValue(emptyYear(30));
        vi.mocked(getWrappedPatterns).mockRejectedValue(new Error('locked'));
        open('/app/wrapped/2023');
        expect(await screen.findByText('Your 2023 came in waves.')).toBeInTheDocument();
    });
});
