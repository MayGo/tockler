import { SystemStyleObject } from '@chakra-ui/react';

const cellStyle: SystemStyleObject = {
    height: '156px',
    width: '100%',
    minWidth: 'unset',
    border: '2px solid',
    borderColor: 'transparent',
};

export const calendarStyles = {
    separator: {
        bg: { base: 'gray.200', _dark: 'gray.500' },
        h: '1px',
    },
    weekdayLabel: {
        bg: 'gray.500',
        color: 'white',
        p: 3,
        pl: 4,
        fontWeight: 'bold',
        fontSize: 'md',
    },
    grid: {
        bg: { base: 'gray.200', _dark: 'gray.500' },
    },
    emptyDay: {
        bg: { base: 'gray.100', _dark: 'gray.800' },
        ...cellStyle,
    },
} satisfies Record<string, SystemStyleObject>;

export type CalendarDayVariant = 'normal' | 'rangeHover' | 'selected' | 'firstOrLast';

const hoverBorder: SystemStyleObject = {
    _hover: {
        borderColor: { base: 'gray.700', _dark: 'white' },
    },
};

const invertedColors: SystemStyleObject = {
    color: { base: 'white', _dark: 'black' },
    background: { base: 'black', _dark: 'white' },
};

export const calendarDayStyle: SystemStyleObject = {
    ...cellStyle,
    fontWeight: 'medium',
    fontSize: 'md',
    background: { base: 'white', _dark: 'gray.700' },
    overflow: 'hidden',
    _hover: {
        borderColor: 'transparent',
        background: 'transparent',
        cursor: 'pointer',
    },
};

export const calendarDayVariants: Record<CalendarDayVariant, SystemStyleObject> = {
    normal: hoverBorder,
    rangeHover: hoverBorder,
    selected: {
        borderColor: 'brand.mainColor',
        ...hoverBorder,
    },
    firstOrLast: {
        ...invertedColors,
        _hover: invertedColors,
    },
};
