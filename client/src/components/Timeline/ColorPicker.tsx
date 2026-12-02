import { Box, Button, Popover } from '@chakra-ui/react';
import { useColorMode } from '../ui/color-mode';
import { colorName } from '../../color.util';
import { useEffect } from 'react';
import { LuChevronDown } from 'react-icons/lu';
import { ColorPicker as ReactPicker, ColorService, useColor } from 'react-color-palette';
import 'react-color-palette/dist/css/rcp.css';
import { THEMES } from '../../store/theme.util';

interface IProps {
    color: any;
    onChange: any;
    readOnly?: boolean;
    /** What the colour is for. Shown on hover; screen readers hear it first. */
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

// The same button wherever a colour is chosen: the colour itself and a chevron. The hex value is a detail for
// the few who want it, and it is in the picker that opens.
const swatchButtonStyle = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '1',
    height: '8',
    padding: '3px',
    paddingRight: '1.5',
    background: 'bg',
    border: '1px solid',
    borderColor: 'border.control',
    borderRadius: 'md',
    cursor: 'pointer',
    position: 'relative',
    color: 'fg.muted',
    _hover: { borderColor: { base: 'gray.400', _dark: 'gray.500' }, color: 'fg' },
    _focusVisible: { outline: '2px solid', outlineColor: 'brand.focusRing', outlineOffset: '2px' },
} as const;

export const ColorPicker = ({ color = defaultColor, onChange, label = 'Colour' }: IProps) => {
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
                        title={label}
                        aria-label={`${label}: ${colorName(pickerColor.hex)}. Choose another`}
                    >
                        <Box
                            width="24px"
                            height="24px"
                            borderRadius="sm"
                            background={pickerColor.hex}
                            // A pale colour on the light theme, or a deep one on the dark, still has an edge.
                            boxShadow={{
                                base: 'inset 0 0 0 1px rgba(0, 0, 0, 0.12)',
                                _dark: 'inset 0 0 0 1px rgba(255, 255, 255, 0.35)',
                            }}
                        />
                        <LuChevronDown size={14} aria-hidden />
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
