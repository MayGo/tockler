import { DateTime } from 'luxon';

const clockOf = (ms: number, edge: number) => {
    const time = DateTime.fromMillis(ms);
    // On the day the range shows, the time says it all. Another day is named.
    return time.hasSame(DateTime.fromMillis(edge), 'day')
        ? `at ${time.toFormat('HH:mm')}`
        : `on ${time.toFormat('d MMM')} at ${time.toFormat('HH:mm')}`;
};

/** The mark at an end the visible range cuts off: how far from the bar's end it stands, and how wide it is. */
export const CLIPPED_MARK = { inset: 3, width: 14 };
/** The room that mark takes at the end of a bar, for a label that has to start after it. */
export const CLIPPED_MARK_ROOM = CLIPPED_MARK.inset + CLIPPED_MARK.width;

/**
 * What to say about the ends of an item that the visible range cuts off: "Starts at 14:35" for one that began
 * before the range, "Ends at 18:10" for one that goes on after it. An end inside the range has no note.
 */
export const clippedEndNotes = (
    item: { beginDate: number; endDate: number },
    [rangeStart, rangeEnd]: [number, number],
): { start?: string; end?: string } => ({
    ...(item.beginDate < rangeStart ? { start: `Starts ${clockOf(item.beginDate, rangeStart)}` } : {}),
    ...(item.endDate > rangeEnd ? { end: `Ends ${clockOf(item.endDate, rangeEnd)}` } : {}),
});
