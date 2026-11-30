import { createSystem, defaultConfig, defineConfig, defineRecipe, defineSlotRecipe } from '@chakra-ui/react';
import { legacyPalette } from './legacyPalette';
import { MAIN_THEME_COLOR } from './theme.utils';

const FONT_FAMILY =
    'Inter, -apple-system, system-ui, "Segoe UI", Helvetica, Arial, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol"';

type ColorScale = Record<string, string>;

const toTokens = (scale: ColorScale) =>
    Object.fromEntries(Object.entries(scale).map(([step, value]) => [step, { value }]));

const colorTokens = Object.fromEntries(Object.entries(legacyPalette).map(([name, scale]) => [name, toTokens(scale)]));

// Text inputs, textareas and selects share one look.
const fieldSurface = {
    bg: { base: 'white', _dark: 'gray.900' },
    borderColor: { base: 'gray.300', _dark: 'gray.400' },
    _hover: { borderColor: { base: 'gray.300', _dark: 'whiteAlpha.400' } },
};

const fieldFocus = {
    '--focus-color': { base: 'colors.blue.500', _dark: 'colors.blue.300' },
    '--error-color': { base: 'colors.red.500', _dark: 'colors.red.300' },
};

const placeholder = { color: { base: 'gray.500', _dark: 'gray.400' } };

// Icons inside buttons follow the button's font size, as they did in Chakra UI v2.
// IconButton would otherwise enlarge them to 1.2em.
const iconSize = { width: '1em', height: '1em', fontSize: '1em !important' };

const button = defineRecipe({
    base: {
        fontWeight: 'normal',
        borderRadius: 'md',
        borderWidth: '0',
        _disabled: { opacity: 0.4, cursor: 'not-allowed', boxShadow: 'none' },
    },
    variants: {
        size: {
            xs: { h: '6', minW: '6', textStyle: 'button.xs', px: '2', _icon: iconSize },
            sm: { h: '8', minW: '8', textStyle: 'button.sm', px: '3', _icon: iconSize },
            md: { h: '10', minW: '10', textStyle: 'button.md', px: '4', _icon: iconSize },
            lg: { h: '12', minW: '12', textStyle: 'button.lg', px: '6', _icon: iconSize },
        },
        variant: {
            solid: {
                bg: 'colorPalette.500',
                color: 'white',
                boxShadow: 'inset 0 -1px 0 0 rgba(0,0,0),inset 0 1px 0 0 rgba(255,255,255,0.30)',
                _hover: { bg: { base: 'colorPalette.700/70', _dark: 'colorPalette.500/70' } },
                _expanded: { bg: { base: 'colorPalette.700/70', _dark: 'colorPalette.500/70' } },
            },
            outline: {
                borderWidth: '1px',
                borderColor: { base: 'colorPalette.300', _dark: 'colorPalette.900' },
                _active: { bg: { base: 'colorPalette.200', _dark: 'whiteAlpha.300' } },
            },
        },
    },
});

const input = defineRecipe({
    base: {
        borderRadius: 'md',
        _placeholder: placeholder,
        ...fieldFocus,
    },
    variants: {
        size: {
            xs: { textStyle: 'xs', px: '2', '--input-height': 'sizes.6', borderRadius: 'xs' },
            sm: { textStyle: 'sm', px: '3', '--input-height': 'sizes.8', borderRadius: 'xs' },
            md: { textStyle: 'md', px: '4', '--input-height': 'sizes.10' },
            lg: { textStyle: 'lg', px: '4', '--input-height': 'sizes.12' },
        },
        variant: {
            outline: fieldSurface,
        },
    },
});

const textarea = defineRecipe({
    base: {
        borderRadius: 'md',
        _placeholder: placeholder,
        ...fieldFocus,
    },
    variants: {
        size: {
            md: { textStyle: 'textarea', px: '4', py: '2', minH: '20' },
        },
        variant: {
            outline: fieldSurface,
        },
    },
});

const nativeSelect = defineSlotRecipe({
    slots: ['root', 'field', 'indicator'],
    base: {
        field: { borderRadius: 'md', ...fieldFocus },
        indicator: { color: 'inherit', _icon: { width: '1.25rem', height: '1.25rem' } },
    },
    variants: {
        variant: {
            outline: { field: { borderWidth: '1px', ...fieldSurface } },
        },
        size: {
            xs: {
                root: { '--select-field-height': 'sizes.6' },
                field: { textStyle: 'xs', ps: '2', pe: '6', borderRadius: 'xs' },
            },
            sm: {
                root: { '--select-field-height': 'sizes.8' },
                field: { textStyle: 'sm', ps: '3', pe: '8', borderRadius: 'xs' },
            },
            md: {
                root: { '--select-field-height': 'sizes.10' },
                field: { textStyle: 'md', ps: '4', pe: '8' },
                indicator: { textStyle: 'xl' },
            },
            lg: { root: { '--select-field-height': 'sizes.12' }, field: { textStyle: 'lg', ps: '4', pe: '8' } },
        },
    },
});

// Chakra UI v2 form controls stacked label, control and messages as plain blocks.
const field = defineSlotRecipe({
    slots: ['root', 'label', 'errorText', 'helperText', 'requiredIndicator'],
    base: {
        root: { gap: '0' },
        label: {
            textStyle: 'md',
            fontWeight: 'medium',
            marginEnd: '3',
            mb: '2',
            color: { base: 'gray.700', _dark: 'gray.300' },
        },
        errorText: {
            mt: '2',
            fontSize: 'sm',
            fontWeight: 'normal',
            lineHeight: 'normal',
            color: { base: 'red.500', _dark: 'red.300' },
        },
        helperText: {
            mt: '2',
            fontSize: 'sm',
            lineHeight: 'normal',
            color: { base: 'gray.600', _dark: 'whiteAlpha.600' },
        },
    },
    variants: {
        orientation: {
            vertical: { root: { alignItems: 'stretch' } },
        },
    },
});

const heading = defineRecipe({
    base: { fontWeight: 'bold', lineHeight: '1.2' },
    variants: {
        size: {
            md: { textStyle: 'heading' },
        },
    },
});

// Overlays keep the page's 16px text, a 1px border and a 6px radius, as in Chakra UI v2.
const popover = defineSlotRecipe({
    slots: ['content', 'header', 'body', 'footer', 'arrow', 'arrowTip'],
    base: {
        content: {
            textStyle: 'md',
            borderWidth: '1px',
            borderColor: 'border',
            borderRadius: 'md',
        },
    },
});

const menu = defineSlotRecipe({
    slots: ['content', 'item'],
    base: {
        content: {
            textStyle: 'md',
            borderWidth: '1px',
            borderColor: 'border',
            borderRadius: 'md',
            boxShadow: 'sm',
            py: '2',
            minW: '3xs',
        },
        item: {
            borderRadius: '0',
            py: '1.5',
            px: '3',
            _highlighted: { bg: { base: 'gray.100', _dark: 'whiteAlpha.100' } },
        },
    },
    variants: {
        size: {
            md: { content: { padding: '0', py: '2' }, item: { textStyle: 'md', py: '1.5', px: '3' } },
        },
    },
});

const dialog = defineSlotRecipe({
    slots: ['content', 'header', 'body', 'footer'],
    base: {
        content: { textStyle: 'md', borderRadius: 'md' },
        header: { px: '6', py: '4' },
        body: { px: '6', py: '2' },
        footer: { px: '6', py: '4' },
    },
});

const tooltip = defineSlotRecipe({
    slots: ['content', 'arrow', 'arrowTip'],
    base: {
        content: {
            '--tooltip-bg': { base: 'colors.gray.700', _dark: 'colors.gray.300' },
            color: { base: 'whiteAlpha.900', _dark: 'gray.900' },
            px: '2',
            py: '0.5',
            borderRadius: 'xs',
            textStyle: 'sm',
        },
    },
});

// Chakra UI v2 switch sizes: the track plus its 2px padding, with a white thumb inside.
const switchRecipe = defineSlotRecipe({
    slots: ['root', 'label', 'control', 'thumb', 'indicator'],
    variants: {
        variant: {
            solid: {
                control: { bg: { base: 'gray.300', _dark: 'whiteAlpha.400' } },
                thumb: { boxShadow: 'none', _checked: { bg: 'white' } },
            },
        },
        size: {
            sm: {
                root: { '--switch-width': '1.625rem', '--switch-height': '1rem' },
                thumb: { scale: '0.75' },
            },
            md: {
                root: { '--switch-width': '2.125rem', '--switch-height': '1.25rem' },
                thumb: { scale: '0.8' },
            },
            lg: {
                root: { '--switch-width': '3.125rem', '--switch-height': '1.75rem' },
                thumb: { scale: '0.857' },
            },
        },
    },
});

// Headers and cells share this inset, so cell text lines up with its column header.
const alignWithHeader = { '&:not(:first-of-type)': { paddingInlineStart: '2' } };

const table = defineSlotRecipe({
    slots: ['root', 'header', 'body', 'row', 'columnHeader', 'cell', 'footer', 'caption'],
    base: {
        root: { tableLayout: 'fixed' },
        header: { bg: { base: 'gray.300', _dark: 'gray.500' } },
        columnHeader: {
            fontWeight: 'bold',
            textTransform: 'uppercase',
            letterSpacing: 'wider',
            color: { base: 'gray.600', _dark: 'gray.400' },
            borderColor: { base: 'gray.100', _dark: 'gray.700' },
        },
        cell: {
            borderColor: { base: 'gray.300', _dark: 'gray.500' },
        },
        row: { bg: 'transparent' },
    },
    variants: {
        variant: {
            line: { row: { bg: 'transparent' } },
        },
        size: {
            sm: {
                root: { textStyle: 'sm' },
                columnHeader: { px: '4', py: '1', lineHeight: '1rem', fontSize: 'xs', ...alignWithHeader },
                cell: { px: '4', py: '2', lineHeight: '1rem', ...alignWithHeader },
            },
            md: {
                root: { textStyle: 'md' },
                columnHeader: {
                    px: '6',
                    py: '3',
                    lineHeight: '1rem',
                    fontSize: 'xs',
                    ...alignWithHeader,
                },
                cell: {
                    px: '6',
                    py: '4',
                    lineHeight: '1.25rem',
                    ...alignWithHeader,
                },
            },
        },
    },
});

const tabs = defineSlotRecipe({
    slots: ['root', 'list', 'trigger', 'content', 'indicator', 'contentGroup'],
    base: {
        list: { alignItems: 'stretch' },
        trigger: {
            textTransform: 'uppercase',
            fontWeight: 'bold',
            letterSpacing: '1px',
            height: 'auto',
            minH: 'var(--tabs-height)',
        },
    },
    variants: {
        size: {
            md: {
                root: { '--tabs-content-padding': '0px' },
                trigger: { py: '2', px: '6', textStyle: 'md' },
            },
        },
        variant: {
            enclosed: {
                list: {
                    bg: 'transparent',
                    padding: '0',
                    borderRadius: '0',
                    display: 'flex',
                    borderBottomWidth: '1px',
                    borderColor: 'border',
                    minH: 'var(--tabs-height)',
                },
                trigger: {
                    borderTopRadius: 'md',
                    borderBottomRadius: '0',
                    borderWidth: '1px',
                    borderColor: 'transparent',
                    marginBottom: '-1px',
                    bg: { base: 'gray.100', _dark: 'gray.800' },
                    color: { base: 'black', _dark: 'white' },
                    _selected: {
                        bg: { base: 'gray.300', _dark: 'gray.500' },
                        color: { base: 'black', _dark: 'white' },
                        borderColor: 'border',
                        borderBottomColor: { base: 'white', _dark: 'gray.800' },
                        shadow: 'none',
                    },
                },
            },
        },
    },
});

const config = defineConfig({
    globalCss: {
        'html, body': {
            bg: { base: 'gray.50', _dark: 'gray.800' },
            fontFamily: FONT_FAMILY,
        },
    },
    theme: {
        // Chakra UI v2 breakpoints, so responsive layouts switch at the same widths as before.
        breakpoints: {
            sm: '30em',
            md: '48em',
            lg: '62em',
            xl: '80em',
            '2xl': '96em',
        },
        tokens: {
            colors: {
                ...colorTokens,
                // Chakra UI v3 uses an off-black here.
                black: { value: '#000000' },
                brand: {
                    mainColor: { value: MAIN_THEME_COLOR },
                },
            },
            fonts: {
                body: { value: FONT_FAMILY },
                heading: { value: FONT_FAMILY },
            },
        },
        // Chakra UI v2 buttons used a tight line height with the body font sizes.
        textStyles: {
            textarea: { value: { fontSize: 'md', lineHeight: 'short' } },
            heading: { value: { fontSize: 'xl', lineHeight: '1.2' } },
            button: {
                xs: { value: { fontSize: 'xs', lineHeight: '1.2' } },
                sm: { value: { fontSize: 'sm', lineHeight: '1.2' } },
                md: { value: { fontSize: 'md', lineHeight: '1.2' } },
                lg: { value: { fontSize: 'lg', lineHeight: '1.2' } },
            },
        },
        semanticTokens: {
            colors: {
                bg: {
                    DEFAULT: { value: { _light: '{colors.white}', _dark: '{colors.gray.800}' } },
                    panel: { value: { _light: '{colors.white}', _dark: '{colors.gray.700}' } },
                    muted: { value: { _light: '{colors.gray.100}', _dark: '{colors.gray.700}' } },
                },
                fg: {
                    DEFAULT: { value: { _light: '{colors.gray.800}', _dark: '{colors.whiteAlpha.900}' } },
                },
                border: {
                    DEFAULT: { value: { _light: '{colors.gray.200}', _dark: '{colors.whiteAlpha.300}' } },
                },
                gray: {
                    fg: { value: { _light: '{colors.gray.800}', _dark: '{colors.whiteAlpha.900}' } },
                    subtle: { value: { _light: '{colors.gray.100}', _dark: '{colors.whiteAlpha.200}' } },
                    muted: { value: { _light: '{colors.gray.200}', _dark: '{colors.whiteAlpha.300}' } },
                },
                blue: {
                    solid: { value: { _light: '{colors.blue.500}', _dark: '{colors.blue.200}' } },
                    contrast: { value: { _light: 'white', _dark: '{colors.gray.800}' } },
                },
            },
            radii: {
                l1: { value: '{radii.xs}' },
                l2: { value: '{radii.md}' },
                l3: { value: '{radii.md}' },
            },
            shadows: {
                sm: { value: '0 1px 2px 0 rgba(0, 0, 0, 0.05)' },
                md: { value: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)' },
                lg: { value: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)' },
                xl: { value: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)' },
                '2xl': { value: '0 25px 50px -12px rgba(0, 0, 0, 0.25)' },
            },
        },
        recipes: { button, heading, input, textarea },
        slotRecipes: { dialog, field, menu, nativeSelect, popover, switch: switchRecipe, table, tabs, tooltip },
    },
});

export const system = createSystem(defaultConfig, config);
