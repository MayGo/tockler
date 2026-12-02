import { describe, expect, it } from 'vitest';
import { clockDuration, diffAndFormatShort } from './utils';

const at = (time: string, ms = 0) => new Date(`2025-10-24T${time}`).getTime() + ms;

describe('clockDuration', () => {
    it('is the difference between the two times as they are shown, to the second', () => {
        // 17:13:38.900 to 17:16:00.200 lasted 141.3 seconds, but the times on screen are 142 seconds apart.
        expect(clockDuration(at('17:13:38', 900), at('17:16:00', 200))).toBe(142_000);
        expect(diffAndFormatShort(at('17:13:38', 900), at('17:16:00', 200))).toBe('2m 22s');
    });

    it('leaves whole seconds as they are', () => {
        expect(clockDuration(at('16:32:28'), at('16:47:10'))).toBe(882_000);
    });

    it('is never negative', () => {
        expect(clockDuration(at('17:00:01'), at('17:00:00'))).toBe(0);
    });
});
