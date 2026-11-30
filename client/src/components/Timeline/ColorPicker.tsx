import { Box, Button, Popover } from '@chakra-ui/react';
import { useColorMode } from '../ui/color-mode';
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

const swatchButtonStyle = {
    padding: '4px',
    background: { base: 'white', _dark: 'black' },
    border: '1px solid',
    borderColor: { base: 'gray.300', _dark: 'gray.400' },
    borderRadius: 'md',
    cursor: 'pointer',
    position: 'relative',
} as const;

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

    return (
        <>
            <Popover.Root>
                <Popover.Trigger asChild>
                    <Button unstyled css={swatchButtonStyle} aria-label="Choose color">
                        <Box width="30px" height="30px" borderRadius="4px" background={pickerColor.hex} />
                    </Button>
                </Popover.Trigger>
                <Popover.Positioner>
                    <Popover.Content p={0} mx={2} border="none" background="transparent" boxShadow="lg">
                        <Box css={colorMode === THEMES.DARK ? undefined : lightPickerTheme}>
                            <ReactPicker
                                height={200}
                                color={pickerColor}
                                onChange={handleChange}
                                hideInput={['hsv']}
                                hideAlpha
                            />
                        </Box>
                    </Popover.Content>
                </Popover.Positioner>
            </Popover.Root>
        </>
    );
};
