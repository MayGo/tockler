import randomcolor from 'randomcolor';

// The logo's purple.
export const BRAND_COLOR = '#8363FF';
// The darker step used for filled controls, where white text has to stay readable.
export const MAIN_THEME_COLOR = '#6A47E6';

// Hues for new tasks. Green, amber and red are left out: those mean online, idle and offline in the Status lane.
const TASK_HUES = ['blue', 'purple', 'pink'] as const;

/** A colour to start a new task with. */
export const newTaskColor = (): string =>
    randomcolor({ hue: TASK_HUES[Math.floor(Math.random() * TASK_HUES.length)], luminosity: 'bright' });
