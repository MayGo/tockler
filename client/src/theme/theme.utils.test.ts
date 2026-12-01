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
});
