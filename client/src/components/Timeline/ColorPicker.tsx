import {
    Box,
    Button,
    Popover,
    PopoverContent,
    PopoverTrigger,
    useColorMode,
    useMultiStyleConfig,
} from '@chakra-ui/react';
import { useEffect } from 'react';
import { ColorPicker as ReactPicker, ColorService, useColor } from 'react-color-palette';
import 'react-color-palette/dist/css/rcp.css';
import { THEMES } from '../../store/theme.util';

interface IProps {
    color: any;
    onChange: any;
    readOnly?: boolean;
}

const defaultColor = '#000000';

// The picker ships dark only; these are the light theme values from react-color-palette 6.
const lightPickerTheme = {
    '.rcp-root': {
        '--rcp-background-color': '#ffffff',
        '--rcp-field-input-color': '#111111',
        '--rcp-field-input-border-color': 'rgba(0, 0, 0, 0.1)',
        '--rcp-field-label-color': '#717171',
    },
};

export const ColorPicker = ({ color = defaultColor, onChange }: IProps) => {
    const { colorMode } = useColorMode();
    const [pickerColor, setPickerColor] = useColor(color || defaultColor);

    useEffect(() => {
        setPickerColor(ColorService.convert('hex', color || defaultColor));
    }, [setPickerColor, color]);

    const handleChange = (value) => {
        setPickerColor(value);
        onChange(value.hex);
    };

    const styles = useMultiStyleConfig('ColorPicker', { bgColor: pickerColor.hex });

    return (
        <>
            <Popover>
                <PopoverTrigger>
                    <Button __css={styles.button} aria-label="Choose color">
                        <Box __css={styles.color}></Box>
                    </Button>
                </PopoverTrigger>
                <PopoverContent p={0} mx={2} border="none" background="transparent" boxShadow="lg">
                    <Box sx={colorMode === THEMES.DARK ? undefined : lightPickerTheme}>
                        <ReactPicker
                            height={200}
                            color={pickerColor}
                            onChange={handleChange}
                            hideInput={['hsv']}
                            hideAlpha
                        />
                    </Box>
                </PopoverContent>
            </Popover>
        </>
    );
};
