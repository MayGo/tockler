import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SCROLLBAR_LINGER_MS, useIsScrolling } from './listScrollbar';

describe('useIsScrolling', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('is false until the list moves', () => {
        const { result } = renderHook(() => useIsScrolling());

        expect(result.current.isScrolling).toBe(false);
    });

    it('is true from a scroll until a moment after it', () => {
        const { result } = renderHook(() => useIsScrolling());

        act(() => result.current.onScroll());
        expect(result.current.isScrolling).toBe(true);

        act(() => {
            vi.advanceTimersByTime(SCROLLBAR_LINGER_MS - 1);
        });
        expect(result.current.isScrolling).toBe(true);

        act(() => {
            vi.advanceTimersByTime(1);
        });
        expect(result.current.isScrolling).toBe(false);
    });

    it('counts the moment from the last scroll, not the first', () => {
        const { result } = renderHook(() => useIsScrolling());

        act(() => result.current.onScroll());
        act(() => {
            vi.advanceTimersByTime(SCROLLBAR_LINGER_MS - 100);
        });
        act(() => result.current.onScroll());
        act(() => {
            vi.advanceTimersByTime(SCROLLBAR_LINGER_MS - 100);
        });

        expect(result.current.isScrolling).toBe(true);

        act(() => {
            vi.advanceTimersByTime(100);
        });
        expect(result.current.isScrolling).toBe(false);
    });

    it('leaves no timer behind when the list goes away', () => {
        const { result, unmount } = renderHook(() => useIsScrolling());

        act(() => result.current.onScroll());
        unmount();

        expect(vi.getTimerCount()).toBe(0);
    });
});
