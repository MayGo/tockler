import { SystemStyleObject } from '@chakra-ui/react';

const cellStyle: SystemStyleObject = {
    minHeight: '4.5rem',
    width: '100%',
    minWidth: 'unset',
};

export const calendarStyles = {
    separator: {
        bg: 'border',
        h: '1px',
    },
    weekdayLabel: {
        bg: 'bg.subtle',
        color: 'fg.muted',
        px: 3,
        py: 1.5,
        fontWeight: 'semibold',
        textStyle: 'xs',
        borderTopWidth: '1px',
        borderBottomWidth: '1px',
        borderColor: 'border',
    },
    // The lines between cells are the grid showing through. On the dark page the hairline colour is too close to
    // the cells to follow a week across, so the stronger border stands in.
    grid: {
        bg: { base: 'border', _dark: 'border.emphasized' },
    },
    emptyDay: {
        bg: 'bg.canvas',
        ...cellStyle,
    },
    // The total of each week: figures to read, not a day to open. A column after Sunday when the window has
    // room for one, a line under the week when it does not.
    weekTotal: {
        bg: 'bg.subtle',
        width: '100%',
        minWidth: 'unset',
        gridColumn: { base: '1 / -1', lg: 'auto' },
        minHeight: { base: 'unset', lg: cellStyle.minHeight },
    },
} satisfies Record<string, SystemStyleObject>;

export type CalendarDayVariant = 'normal' | 'rangeHover' | 'selected' | 'firstOrLast';

export const calendarDayStyle: SystemStyleObject = {
    ...cellStyle,
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'flex-start',
    alignItems: 'stretch',
    textAlign: 'left',
    background: 'bg',
    overflow: 'hidden',
    cursor: 'pointer',
    outline: '0',
    transitionProperty: 'background-color',
    transitionDuration: 'fast',
    // The arrow that says a click opens the timeline shows while the cell is pointed at or focused.
    '& .open-hint': { opacity: 0, transitionProperty: 'opacity', transitionDuration: 'fast' },
    _hover: { background: 'bg.subtle', '& .open-hint': { opacity: 1 } },
    '&:focus-visible .open-hint': { opacity: 1 },
    _focusVisible: {
        outline: '2px solid',
        outlineColor: 'brand.focusRing',
        outlineOffset: '-2px',
    },
    // Days that have not happened yet.
    '&[data-future]': { background: 'bg.canvas', color: 'fg.subtle', cursor: 'default' },
    // A past month with nothing recorded: the same quiet surface, still openable.
    '&[data-empty]': { background: 'bg.canvas', color: 'fg.muted' },
    '&[data-future] .open-hint': { display: 'none' },
};

// The day that is open in the timeline carries a brand edge.
const current: SystemStyleObject = {
    boxShadow: 'inset 0 0 0 2px var(--chakra-colors-brand-solid)',
};

export const calendarDayVariants: Record<CalendarDayVariant, SystemStyleObject> = {
    normal: {},
    rangeHover: {},
    selected: current,
    firstOrLast: current,
};
