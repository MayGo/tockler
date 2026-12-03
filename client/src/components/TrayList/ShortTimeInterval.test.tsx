import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ShortTimeInterval } from './ShortTimeInterval';

describe('ShortTimeInterval', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('shows the time that passed, also when the timer ran late in a hidden window', () => {
        render(<ShortTimeInterval totalMs={10_000} />);
        expect(screen.getByText('10s')).toBeInTheDocument();

        // The clock moves on by 40 seconds, the timer fires once.
        vi.setSystemTime(Date.now() + 40_000);
        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(screen.getByText('51s')).toBeInTheDocument();
    });

    it('stands still when it is not ticking', () => {
        render(<ShortTimeInterval totalMs={10_000} ticking={false} />);
        act(() => {
            vi.advanceTimersByTime(5000);
        });

        expect(screen.getByText('10s')).toBeInTheDocument();
    });
});
