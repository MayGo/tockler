import { Box, BoxProps } from '@chakra-ui/react';
import { KeyboardEventHandler } from 'react';
import { calendarDayStyle, CalendarDayVariant, calendarDayVariants } from '../CalendarStyle';

interface DayWrapperProps extends Omit<BoxProps, 'onKeyDown'> {
    variant?: CalendarDayVariant;
    // The date hooks type their handlers for a button; this cell is a div.
    onKeyDown?: KeyboardEventHandler<HTMLElement>;
    disabled?: boolean;
}

export const DayWrapper = ({ variant = 'normal', disabled, ...rest }: DayWrapperProps) => (
    <Box
        css={[calendarDayStyle, calendarDayVariants[variant]]}
        as="button"
        data-testid="Day"
        aria-disabled={disabled || undefined}
        {...rest}
    />
);
