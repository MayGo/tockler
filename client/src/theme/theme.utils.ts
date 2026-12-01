// The logo's purple.
export const BRAND_COLOR = '#8363FF';
// The darker step used for filled controls, where white text has to stay readable.
export const MAIN_THEME_COLOR = '#6A47E6';

// Colours for new tasks: moderate in saturation, readable on both themes. Green, amber and red are left out,
// because those mean online, idle and offline in the Status lane.
const TASK_COLORS = ['#7a5cff', '#3c8dd9', '#c2569b', '#4aa3a0', '#9a6fd0', '#5b6ee1', '#b0679a'];

/** A colour to start a new task with: the set in order, so the first is always the same. */
export const newTaskColor = (position = 0): string => TASK_COLORS[position % TASK_COLORS.length];

/**
 * A window too short to show the timeline and much of the list under it at the usual spacing.
 * Pages tighten their vertical spacing in it; nothing is hidden.
 */
export const SHORT_WINDOW_QUERY = '(max-height: 820px)';
export const SHORT_WINDOW = `@media ${SHORT_WINDOW_QUERY}`;

/** The smallest windows: the list of items comes straight after the timeline, ahead of the summaries. */
export const VERY_SHORT_WINDOW_QUERY = '(max-height: 640px)';
