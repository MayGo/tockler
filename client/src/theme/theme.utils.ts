// The logo's purple.
export const BRAND_COLOR = '#8363FF';
// The darker step used for filled controls, where white text has to stay readable.
export const MAIN_THEME_COLOR = '#6A47E6';

// Colours for new tasks, from indigo round to rose. Apps get their default colours from the rest of the wheel
// (see distinct-color.ts in the main process), so a task never looks like an app. Neighbours in the list are far
// apart, so the first few tasks are told apart at a glance: magenta, indigo, rose, plum. The violet of buttons,
// selection and the "now" line is left out, so a task bar never looks like a pressed control. Green, amber and
// red mean online, idle and offline in the Status lane. Each carries its label at 4.5:1 or better.
const TASK_COLORS = ['#b9488f', '#5464d6', '#e0708a', '#8d4fb0', '#c58fe0', '#f0a3c4'];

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
