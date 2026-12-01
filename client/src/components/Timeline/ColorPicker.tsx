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
    /** Only the swatch, without the hex value next to it. */
    compact?: boolean;
    /** What the colour is for. A bare swatch shows it on hover; screen readers hear it first. */
    label?: string;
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
    display: 'inline-flex',
    alignItems: 'center',
    gap: '2',
    height: '8',
    padding: '3px',
    paddingRight: '2.5',
    background: 'bg',
    border: '1px solid',
    borderColor: 'border.control',
    borderRadius: 'md',
    cursor: 'pointer',
    position: 'relative',
    textStyle: 'sm',
    // A value, not a placeholder: the colour of typed text.
    color: 'fg',
    fontVariantNumeric: 'tabular-nums',
    _hover: { borderColor: { base: 'gray.400', _dark: 'gray.500' } },
    _focusVisible: { outline: '2px solid', outlineColor: 'brand.focusRing', outlineOffset: '2px' },
} as const;

export const ColorPicker = ({ color = defaultColor, onChange, compact = false, label = 'Colour' }: IProps) => {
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
                    <Button
                        unstyled
                        css={swatchButtonStyle}
                        paddingRight={compact ? '3px' : undefined}
                        title={compact ? label : undefined}
                        aria-label={`${label}: ${pickerColor.hex}. Choose another`}
                    >
                        <Box width="24px" height="24px" borderRadius="sm" background={pickerColor.hex} />
                        {!compact && pickerColor.hex.toUpperCase()}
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
