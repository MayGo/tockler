import { Stack, Text } from '@chakra-ui/react';
import { getInputValue } from '@datepicker-react/hooks';
import { useDatepickerContext } from '../context/DatepickerContext';
import { useStyleProps } from '../context/StylesContext';
import { InputDate, SelectDateStyles } from '../types';
import { getStateStyle } from '../utils/getStateStyle';

export interface SelectedDateProps {
    isFocused: boolean;
    date: InputDate;
    label: string;
}

export const SelectedDate = ({ isFocused, date, label }: SelectedDateProps) => {
    const { phrases, displayFormat } = useDatepickerContext();

    const styleProps = useStyleProps<SelectDateStyles>({
        selectDateContainer: {
            base: {
                width: '100%',
                gap: 0,
                borderBottom: '2px solid',
                borderColor: 'border.emphasized',
                paddingBottom: 2,
            },
            active: {
                borderColor: 'brand.solid',
            },
        },
        selectDateText: {
            base: {
                fontSize: 'xs',
                color: 'fg.muted',
            },
            active: {},
        },
        selectDateDateText: {
            base: {
                fontWeight: 'semibold',
                fontSize: 'sm',
            },
            active: {},
        },
    });

    return (
        <Stack {...getStateStyle(styleProps.selectDateContainer, isFocused)}>
            <Text {...getStateStyle(styleProps.selectDateText, isFocused)}>{label}</Text>
            <Text {...getStateStyle(styleProps.selectDateDateText, isFocused)}>
                {getInputValue(date, displayFormat, phrases.datepickerStartDatePlaceholder)}
            </Text>
        </Stack>
    );
};
