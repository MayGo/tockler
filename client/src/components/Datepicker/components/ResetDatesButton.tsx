import { Button } from '@chakra-ui/react';

import { useDatepickerContext } from '../context/DatepickerContext';
import { useStyleProps } from '../context/StylesContext';
import { ResetDatesButtonStyles } from '../types';
import { RepeatIcon } from '../../ui/icons';

interface ResetDatesProps {
    onResetDates: () => void;
    text: string;
}

export function ResetDatesButton({ onResetDates, text }: ResetDatesProps) {
    const { phrases } = useDatepickerContext();

    const styleProps = useStyleProps<ResetDatesButtonStyles>({
        resetDatesButton: {},
    });

    return (
        <Button
            tabIndex={-1}
            aria-label={phrases.resetDates}
            {...styleProps.resetDatesButton}
            onClick={onResetDates}
            onMouseUp={(e) => {
                e.currentTarget.blur();
            }}
        >
            <RepeatIcon />
            {text}
        </Button>
    );
}
