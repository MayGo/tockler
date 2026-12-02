import { DateTime } from 'luxon';
import { describe, expect, it } from 'vitest';
import { clippedEndNotes } from './clippedEnds';

describe('clippedEndNotes', () => {
    const at = (time: string, day = '2025-10-24') => DateTime.fromISO(`${day}T${time}`).toMillis();
    const range: [number, number] = [at('15:40:00'), at('17:40:00')];

    it('has no note for an item inside the range, or one that ends exactly with it', () => {
        expect(clippedEndNotes({ beginDate: at('15:40:00'), endDate: at('17:40:00') }, range)).toEqual({});
    });

    it('names the start of an item that began before the range', () => {
        expect(clippedEndNotes({ beginDate: at('14:35:20'), endDate: at('16:00:00') }, range)).toEqual({
            start: 'Starts at 14:35',
        });
    });

    it('names the end of an item that goes on after the range', () => {
        expect(clippedEndNotes({ beginDate: at('16:00:00'), endDate: at('18:10:00') }, range)).toEqual({
            end: 'Ends at 18:10',
        });
    });

    it('names both ends, and the day of an end that is on another day', () => {
        expect(clippedEndNotes({ beginDate: at('23:10:00', '2025-10-23'), endDate: at('18:10:00') }, range)).toEqual({
            start: 'Starts on 23 Oct at 23:10',
            end: 'Ends at 18:10',
        });
    });
});
