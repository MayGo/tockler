import { Button } from '@chakra-ui/react';

import { useStyleProps } from '../context/StylesContext';
import { ResetDatesButtonStyles } from '../types';
import { RepeatIcon } from '../../ui/icons';

interface ResetDatesProps {
    onResetDates: () => void;
    text: string;
}

export function ResetDatesButton({ onResetDates, text }: ResetDatesProps) {
    const styleProps = useStyleProps<ResetDatesButtonStyles>({
        resetDatesButton: {},
    });

    return (
        <Button
            variant="ghost"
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
