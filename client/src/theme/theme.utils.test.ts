import { describe, expect, it } from 'vitest';
import { MAIN_THEME_COLOR, newTaskColor } from './theme.utils';

describe('newTaskColor', () => {
    it('starts with the same colour every time', () => {
        expect(newTaskColor()).toBe(newTaskColor([]));
    });

    it('gives a colour no task in view has, whatever the case it was saved in', () => {
        const first = newTaskColor();
        const second = newTaskColor([first.toUpperCase()]);
        expect(second).not.toBe(first);
        expect(newTaskColor([first, second, undefined])).not.toBe(first);
        expect(newTaskColor([first, second])).not.toBe(second);
    });

    it('never starts a task in the violet of buttons and selection', () => {
        const handedOut: string[] = [];
        for (let index = 0; index < 6; index++) {
            handedOut.push(newTaskColor(handedOut));
        }
        expect(new Set(handedOut).size).toBe(6);
        expect(handedOut).not.toContain(MAIN_THEME_COLOR.toLowerCase());
    });

    it('keeps out of blue, indigo and violet, which the interface uses', () => {
        const hueOf = (hex: string) => {
            const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
            const max = Math.max(red, green, blue);
            const spread = max - Math.min(red, green, blue);
            const sixth =
                max === red
                    ? ((green - blue) / spread) % 6
                    : max === green
                      ? (blue - red) / spread + 2
                      : (red - green) / spread + 4;
            return (sixth * 60 + 360) % 360;
        };
        const handedOut: string[] = [];
        for (let index = 0; index < 6; index++) {
            handedOut.push(newTaskColor(handedOut));
        }
        for (const color of handedOut) {
            const hue = hueOf(color);
            expect(hue < 205 || hue > 285, `${color} has hue ${Math.round(hue)}`).toBe(true);
        }
    });
});
