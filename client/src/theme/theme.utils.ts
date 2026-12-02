// The logo's purple.
export const BRAND_COLOR = '#8363FF';
// The darker step used for filled controls, where white text has to stay readable.
export const MAIN_THEME_COLOR = '#6A47E6';

// Colours for new tasks. The first four differ in hue as well as in lightness (magenta, deep teal, rose, rust),
// so tasks in a list of small squares are told apart at a glance; a set from one family of pinks was not. Blue,
// indigo and violet are left to the interface (buttons, selection, the visible range and the "now" line), so a
// task bar never looks like a pressed control. The green, amber and red of the Status lane are left out too.
const TASK_COLORS = ['#b9488f', '#1f7a8c', '#e0708a', '#b5622a', '#7d3f8c', '#f0a3c4'];

/**
 * A colour to start a new task with: the first of the set that no task in `inUse` has, so two tasks in one view
 * do not share a colour by default. With every colour taken the set starts over.
 */
export const newTaskColor = (inUse: readonly (string | undefined)[] = []): string => {
    const taken = new Set(inUse.map((color) => color?.toLowerCase()));
    return (
        TASK_COLORS.find((color) => !taken.has(color)) ?? TASK_COLORS[taken.size % TASK_COLORS.length] ?? BRAND_COLOR
    );
};

/**
 * A window too short to show the timeline and much of the list under it at the usual spacing.
 * Pages tighten their vertical spacing in it; nothing is hidden.
 */
export const SHORT_WINDOW_QUERY = '(max-height: 820px)';
export const SHORT_WINDOW = `@media ${SHORT_WINDOW_QUERY}`;
