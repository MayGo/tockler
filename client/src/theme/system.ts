import { createSystem, defaultConfig, defineConfig, defineRecipe, defineSlotRecipe } from '@chakra-ui/react';
import { legacyPalette } from './legacyPalette';
import { BRAND_COLOR, MAIN_THEME_COLOR, SHORT_WINDOW } from './theme.utils';

const FONT_FAMILY =
    'Inter, -apple-system, system-ui, "Segoe UI", Helvetica, Arial, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol"';

type ColorScale = Record<string, string>;

const toTokens = (scale: ColorScale) =>
    Object.fromEntries(Object.entries(scale).map(([step, value]) => [step, { value }]));

const colorTokens = Object.fromEntries(Object.entries(legacyPalette).map(([name, scale]) => [name, toTokens(scale)]));

// Neutrals carry a little of the logo's violet, so surfaces and the brand colour sit together.
const neutral: ColorScale = {
    50: '#F7F7FA',
    100: '#F0F0F5',
    200: '#E4E4EC',
    300: '#D0D0DB',
    400: '#A4A4B5',
    500: '#6B6B82',
    600: '#53536A',
    700: '#3A3A4D',
    800: '#272732',
    900: '#1B1B24',
    950: '#121218',
};

// Built around the logo colour (500). 600 is the darkest step that keeps white text readable.
const brand: ColorScale = {
    50: '#F3F0FF',
    100: '#E8E2FF',
    200: '#D3C8FF',
    300: '#B6A4FF',
    400: '#9A82FF',
    500: BRAND_COLOR,
    600: MAIN_THEME_COLOR,
    700: '#5536C0',
    800: '#412A93',
    900: '#2D1E66',
    950: '#1D1342',
};

// Text inputs, textareas and selects share one look.
const fieldSurface = {
    bg: 'bg',
    borderColor: 'border.control',
    _hover: { borderColor: { base: 'gray.600', _dark: 'gray.400' } },
    _readOnly: { bg: 'bg.subtle', _hover: { borderColor: 'border.control' } },
};

const fieldFocus = {
    '--focus-color': { base: 'colors.brand.600', _dark: 'colors.brand.400' },
    '--error-color': { base: 'colors.red.600', _dark: 'colors.red.300' },
};

const placeholder = { color: 'fg.subtle' };

// Icons inside buttons follow the button's font size.
const iconSize = { width: '1em', height: '1em', fontSize: '1em !important' };

const button = defineRecipe({
    base: {
        colorPalette: 'brand',
        fontWeight: 'medium',
        borderRadius: 'md',
        _disabled: { opacity: 0.45, cursor: 'not-allowed', boxShadow: 'none' },
    },
    variants: {
        size: {
            xs: { h: '6', minW: '6', textStyle: 'button.xs', px: '2', gap: '1', _icon: iconSize },
            sm: { h: '8', minW: '8', textStyle: 'button.sm', px: '3', gap: '1.5', _icon: iconSize },
            md: { h: '9', minW: '9', textStyle: 'button.sm', px: '4', gap: '2', _icon: iconSize },
            lg: { h: '10', minW: '10', textStyle: 'button.md', px: '5', gap: '2', _icon: iconSize },
        },
        variant: {
            solid: {
                bg: 'colorPalette.solid',
                color: 'colorPalette.contrast',
                _hover: { bg: 'colorPalette.emphasized' },
                _active: { bg: 'colorPalette.emphasized' },
                _expanded: { bg: 'colorPalette.emphasized' },
                // Neutral, not a faded brand colour: the label has to stay readable.
                _disabled: { bg: 'bg.muted', color: 'fg.muted', opacity: 1 },
            },
            // The quiet default for secondary actions: neutral whatever the colour palette.
            outline: {
                borderWidth: '1px',
                '--outline-color': 'colors.border.emphasized',
                borderColor: 'border.emphasized',
                bg: 'bg',
                color: 'fg',
                // A step darker than the page's quiet panels, so the button under the pointer is plain to see.
                _hover: { bg: 'bg.muted', borderColor: { base: 'gray.400', _dark: 'gray.500' } },
                _active: { bg: { base: 'gray.300', _dark: 'gray.700' } },
                _expanded: { bg: 'bg.subtle' },
            },
            // Marks the chosen option in a group of outline buttons.
            subtle: {
                borderWidth: '1px',
                bg: 'colorPalette.subtle',
                color: 'colorPalette.fg',
                fontWeight: 'semibold',
                borderColor: 'colorPalette.border',
                // A pressed option still answers the pointer: a darker fill and a strong outline. The fill stops at
                // the step where its label still passes 4.5:1.
                _hover: { bg: 'colorPalette.muted', borderColor: 'colorPalette.focusRing' },
            },
            ghost: {
                color: 'fg',
                _hover: { bg: 'bg.muted' },
                _active: { bg: 'bg.emphasized' },
                _expanded: { bg: 'bg.muted' },
            },
            plain: { color: 'colorPalette.fg' },
        },
    },
    defaultVariants: { size: 'sm', variant: 'solid' },
});

const input = defineRecipe({
    base: {
        borderRadius: 'md',
        _placeholder: placeholder,
        ...fieldFocus,
    },
    variants: {
        size: {
            xs: { textStyle: 'xs', px: '2', '--input-height': 'sizes.6', borderRadius: 'sm' },
            sm: { textStyle: 'sm', px: '2.5', '--input-height': 'sizes.8' },
            md: { textStyle: 'sm', px: '3', '--input-height': 'sizes.9' },
            lg: { textStyle: 'md', px: '4', '--input-height': 'sizes.10' },
        },
        variant: {
            outline: fieldSurface,
        },
    },
    defaultVariants: { size: 'sm', variant: 'outline' },
});

const textarea = defineRecipe({
    base: {
        borderRadius: 'md',
        _placeholder: placeholder,
        ...fieldFocus,
    },
    variants: {
        size: {
            sm: { textStyle: 'sm', px: '2.5', py: '2', minH: '20' },
            md: { textStyle: 'sm', px: '3', py: '2', minH: '24' },
        },
        variant: {
            outline: fieldSurface,
        },
    },
    defaultVariants: { size: 'sm', variant: 'outline' },
});

/**
 * Every part of a built-in component. A recipe here must name them all: a shorter list replaces the built-in one
 * position by position, and the parts pushed out lose their styles. The dialog lost its positioner that way and
 * opened below the page, out of sight.
 */
const partsOf = (component: keyof NonNullable<NonNullable<typeof defaultConfig.theme>['slotRecipes']>): string[] => [
    ...new Set(defaultConfig.theme?.slotRecipes?.[component]?.slots ?? []),
];

const nativeSelect = defineSlotRecipe({
    slots: partsOf('nativeSelect'),
    base: {
        field: { borderRadius: 'md', ...fieldFocus },
        indicator: { color: 'fg.muted', _icon: { width: '1rem', height: '1rem' } },
    },
    variants: {
        variant: {
            outline: { field: { borderWidth: '1px', ...fieldSurface } },
        },
        size: {
            xs: {
                root: { '--select-field-height': 'sizes.6' },
                field: { textStyle: 'xs', ps: '2', pe: '6', borderRadius: 'sm' },
            },
            sm: {
                root: { '--select-field-height': 'sizes.8' },
                field: { textStyle: 'sm', ps: '2.5', pe: '7' },
            },
            md: {
                root: { '--select-field-height': 'sizes.9' },
                field: { textStyle: 'sm', ps: '3', pe: '8' },
            },
            lg: { root: { '--select-field-height': 'sizes.10' }, field: { textStyle: 'md', ps: '4', pe: '8' } },
        },
    },
    defaultVariants: { size: 'sm', variant: 'outline' },
});

// Label, control and messages stack as plain blocks.
const field = defineSlotRecipe({
    slots: partsOf('field'),
    base: {
        root: { gap: '0' },
        label: {
            textStyle: 'sm',
            fontWeight: 'medium',
            marginEnd: '3',
            mb: '1.5',
            color: 'fg',
        },
        errorText: {
            mt: '1.5',
            textStyle: 'xs',
            fontWeight: 'normal',
            color: 'fg.error',
        },
        helperText: {
            mt: '1.5',
            textStyle: 'xs',
            color: 'fg.muted',
        },
    },
    variants: {
        orientation: {
            vertical: { root: { alignItems: 'stretch' } },
        },
    },
});

const heading = defineRecipe({
    base: { fontWeight: 'semibold', lineHeight: '1.25', letterSpacing: '-0.01em' },
    variants: {
        size: {
            sm: { textStyle: 'heading.sm' },
            md: { textStyle: 'heading.md' },
            lg: { textStyle: 'heading.lg' },
        },
    },
    defaultVariants: { size: 'md' },
});

// Overlays keep the page's 16px text, a 1px border and a 6px radius, as in Chakra UI v2.
const popover = defineSlotRecipe({
    slots: partsOf('popover'),
    base: {
        content: {
            textStyle: 'sm',
            bg: 'bg.panel',
            borderWidth: '1px',
            borderColor: 'border',
            borderRadius: 'lg',
            boxShadow: 'lg',
        },
    },
});

const menu = defineSlotRecipe({
    slots: partsOf('menu'),
    base: {
        content: {
            textStyle: 'sm',
            bg: 'bg.panel',
            borderWidth: '1px',
            borderColor: 'border',
            borderRadius: 'lg',
            boxShadow: 'lg',
            minW: '3xs',
        },
        item: {
            borderRadius: 'sm',
            _highlighted: { bg: 'bg.muted' },
        },
    },
    variants: {
        size: {
            md: { content: { padding: '1' }, item: { textStyle: 'sm', py: '1.5', px: '2.5' } },
        },
    },
});

const dialog = defineSlotRecipe({
    slots: partsOf('dialog'),
    base: {
        // Dark on both themes: a pale veil over a pale page left the page as readable as the dialog.
        backdrop: { bg: { base: 'rgba(20, 20, 30, 0.4)', _dark: 'rgba(0, 0, 0, 0.6)' } },
        content: { textStyle: 'sm', bg: 'bg.panel', borderRadius: 'xl', boxShadow: 'xl' },
        header: { px: '5', pt: '5', pb: '2' },
        body: { px: '5', py: '1', color: 'fg.muted' },
        footer: { px: '5', pt: '5', pb: '5', gap: '2' },
    },
});

const tooltip = defineSlotRecipe({
    slots: partsOf('tooltip'),
    base: {
        content: {
            '--tooltip-bg': { base: 'colors.gray.800', _dark: 'colors.gray.200' },
            color: { base: 'white', _dark: 'gray.900' },
            px: '2',
            py: '1',
            borderRadius: 'sm',
            textStyle: 'xs',
            fontWeight: 'medium',
            maxW: '64',
        },
    },
});

// The track plus its 2px padding, with a white thumb inside.
const switchRecipe = defineSlotRecipe({
    slots: partsOf('switch'),
    variants: {
        variant: {
            solid: {
                control: {
                    bg: 'border.control',
                    _checked: { bg: { base: 'brand.600', _dark: 'brand.500' } },
                },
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
    slots: partsOf('table'),
    base: {
        root: { tableLayout: 'fixed' },
        header: { bg: 'bg.subtle' },
        columnHeader: {
            fontWeight: 'semibold',
            color: 'fg.muted',
            borderColor: 'border',
            whiteSpace: 'nowrap',
        },
        // Tabular figures are set per column: across a whole table they also widen the hyphens in titles.
        cell: { borderColor: 'border', fontVariantNumeric: 'normal' },
        row: { bg: 'transparent' },
    },
    variants: {
        variant: {
            line: { row: { bg: 'transparent' } },
        },
        size: {
            sm: {
                root: { textStyle: 'sm' },
                columnHeader: { px: '3', py: '1.5', textStyle: 'xs', ...alignWithHeader },
                cell: { px: '3', py: '1.5', ...alignWithHeader },
            },
            md: {
                root: { textStyle: 'sm' },
                columnHeader: { px: '4', py: '1.5', textStyle: 'xs', ...alignWithHeader, [SHORT_WINDOW]: { py: '1' } },
                // 36px rows; 32px in a short window, where every row on the first screen counts.
                cell: { px: '4', py: '2', lineHeight: '1.25rem', ...alignWithHeader, [SHORT_WINDOW]: { py: '1.5' } },
            },
        },
    },
});

const tabs = defineSlotRecipe({
    slots: partsOf('tabs'),
    base: {
        trigger: { fontWeight: 'medium', color: 'fg.muted', _selected: { color: 'fg' } },
    },
    variants: {
        size: {
            md: {
                root: { '--tabs-content-padding': '0px', '--tabs-height': 'sizes.9' },
                trigger: { py: '2', px: '3', textStyle: 'sm' },
            },
        },
        variant: {
            line: {
                list: { borderColor: 'border' },
                trigger: {
                    _hover: { color: 'fg' },
                    _selected: {
                        color: 'fg',
                        _horizontal: { '--indicator-color': 'colors.brand.solid' },
                    },
                },
            },
        },
    },
    defaultVariants: { size: 'md', variant: 'line' },
});

// Section containers: a quiet surface with a hairline border.
const card = defineSlotRecipe({
    slots: partsOf('card'),
    base: {
        root: { bg: 'bg', borderRadius: 'lg', borderColor: 'border' },
    },
});

const config = defineConfig({
    globalCss: {
        html: { bg: 'bg.canvas' },
        body: {
            bg: 'bg.canvas',
            color: 'fg',
            fontFamily: FONT_FAMILY,
            // 14px text on a 16px rem: dense enough for a desktop tool, with spacing left on the usual scale.
            fontSize: '0.875rem',
            lineHeight: '1.25rem',
            fontFeatureSettings: '"cv11", "ss03"',
            // Wrapped text does not leave one short word alone on its last line.
            textWrap: 'pretty',
        },
        '::selection': { bg: { base: 'brand.200', _dark: 'brand.800' } },
        // The bar under the pointer darkens a little, so it is clear what the tooltip describes.
        'svg path[role="button"]': { cursor: 'pointer' },
        'svg path[role="button"]:hover': { filter: 'brightness(0.9)' },
        // A bar clicked with the mouse shows its selection outline, not also a focus ring over the axis labels.
        'svg [role="button"]:focus:not(:focus-visible)': { outline: 'none' },
        // Chart bars: a ring tight to the bar, so it does not cover the axis labels under the lanes.
        'svg [role="button"]:focus-visible': {
            outline: '2px solid',
            outlineColor: 'brand.focusRing',
            outlineOffset: '0px',
        },
        '*, *::before, *::after': {
            _motionReduce: {
                animationDuration: '0.01ms !important',
                animationIterationCount: '1 !important',
                transitionDuration: '0.01ms !important',
            },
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
                gray: toTokens(neutral),
                brand: {
                    ...toTokens(brand),
                    mainColor: { value: MAIN_THEME_COLOR },
                },
                // Chakra UI v3 uses an off-black here.
                black: { value: '#000000' },
            },
            fonts: {
                body: { value: FONT_FAMILY },
                heading: { value: FONT_FAMILY },
            },
        },
        // The whole app runs on four sizes: 13 (xs), 14 (sm, the default), 16 (md) and 20 (lg) pixels.
        textStyles: {
            xs: { value: { fontSize: '0.8125rem', lineHeight: '1.125rem' } },
            sm: { value: { fontSize: '0.875rem', lineHeight: '1.25rem' } },
            md: { value: { fontSize: '1rem', lineHeight: '1.5rem' } },
            lg: { value: { fontSize: '1.25rem', lineHeight: '1.75rem' } },
            heading: {
                sm: { value: { fontSize: '0.875rem', lineHeight: '1.25rem' } },
                md: { value: { fontSize: '1rem', lineHeight: '1.5rem' } },
                lg: { value: { fontSize: '1.25rem', lineHeight: '1.75rem' } },
            },
            button: {
                xs: { value: { fontSize: '0.75rem', lineHeight: '1rem' } },
                sm: { value: { fontSize: '0.875rem', lineHeight: '1.25rem' } },
                md: { value: { fontSize: '1rem', lineHeight: '1.5rem' } },
            },
        },
        semanticTokens: {
            colors: {
                bg: {
                    DEFAULT: { value: { _light: '{colors.white}', _dark: '{colors.gray.900}' } },
                    // The window behind the cards.
                    canvas: { value: { _light: '{colors.gray.50}', _dark: '{colors.gray.950}' } },
                    // Wells inside a card: chart backgrounds, table headers, read-only fields.
                    subtle: { value: { _light: '{colors.gray.100}', _dark: '#22222C' } },
                    muted: { value: { _light: '{colors.gray.200}', _dark: '{colors.gray.800}' } },
                    emphasized: { value: { _light: '{colors.gray.300}', _dark: '{colors.gray.700}' } },
                    // Menus, popovers and dialogs float above the cards.
                    panel: { value: { _light: '{colors.white}', _dark: '#20202A' } },
                },
                fg: {
                    DEFAULT: { value: { _light: '{colors.gray.900}', _dark: '#EDEDF3' } },
                    muted: { value: { _light: '{colors.gray.600}', _dark: '#B0B0C2' } },
                    subtle: { value: { _light: '{colors.gray.500}', _dark: '#8E8EA3' } },
                    error: { value: { _light: '{colors.red.600}', _dark: '{colors.red.300}' } },
                    success: { value: { _light: '{colors.green.700}', _dark: '{colors.green.300}' } },
                },
                border: {
                    DEFAULT: { value: { _light: '{colors.gray.200}', _dark: '#2E2E3B' } },
                    muted: { value: { _light: '{colors.gray.100}', _dark: '#262631' } },
                    emphasized: { value: { _light: '{colors.gray.300}', _dark: '#414154' } },
                    // The outline of inputs, selects, checkboxes and switched-off switches. Text fields have no
                    // label inside them, so this line is what shows where they are: 3:1 against the surface.
                    control: { value: { _light: '#8A8AA0', _dark: '#737389' } },
                },
                // Task time as a total (the Summary charts and calendar). A slate with no hue of its own: blue to
                // purple belongs to the interface, and every other hue may be an app's or a task's colour.
                series: {
                    tasks: { value: { _light: '#5B6478', _dark: '#9AA5BD' } },
                },
                brand: {
                    solid: { value: { _light: '{colors.brand.600}', _dark: '{colors.brand.600}' } },
                    contrast: { value: 'white' },
                    fg: { value: { _light: '{colors.brand.700}', _dark: '{colors.brand.300}' } },
                    subtle: { value: { _light: '{colors.brand.50}', _dark: '#262040' } },
                    muted: { value: { _light: '{colors.brand.200}', _dark: '{colors.brand.800}' } },
                    emphasized: { value: { _light: '{colors.brand.700}', _dark: '{colors.brand.500}' } },
                    focusRing: { value: { _light: '{colors.brand.600}', _dark: '{colors.brand.400}' } },
                    border: { value: { _light: '{colors.brand.300}', _dark: '{colors.brand.700}' } },
                },
                gray: {
                    solid: { value: { _light: '{colors.gray.700}', _dark: '{colors.gray.600}' } },
                    contrast: { value: 'white' },
                    fg: { value: { _light: '{colors.gray.900}', _dark: '#EDEDF3' } },
                    subtle: { value: { _light: '{colors.gray.100}', _dark: '{colors.gray.800}' } },
                    muted: { value: { _light: '{colors.gray.200}', _dark: '{colors.gray.700}' } },
                    emphasized: { value: { _light: '{colors.gray.800}', _dark: '{colors.gray.500}' } },
                    focusRing: { value: { _light: '{colors.brand.600}', _dark: '{colors.brand.400}' } },
                },
                red: {
                    solid: { value: { _light: '{colors.red.600}', _dark: '{colors.red.600}' } },
                    contrast: { value: 'white' },
                    fg: { value: { _light: '{colors.red.700}', _dark: '{colors.red.300}' } },
                    subtle: { value: { _light: '{colors.red.50}', _dark: '#3A1D22' } },
                    muted: { value: { _light: '{colors.red.200}', _dark: '{colors.red.800}' } },
                    emphasized: { value: { _light: '{colors.red.700}', _dark: '{colors.red.500}' } },
                    focusRing: { value: { _light: '{colors.red.600}', _dark: '{colors.red.400}' } },
                },
                green: {
                    solid: { value: { _light: '{colors.green.600}', _dark: '{colors.green.600}' } },
                    contrast: { value: 'white' },
                    fg: { value: { _light: '{colors.green.700}', _dark: '{colors.green.300}' } },
                    subtle: { value: { _light: '{colors.green.50}', _dark: '#17301F' } },
                    muted: { value: { _light: '{colors.green.200}', _dark: '{colors.green.800}' } },
                    emphasized: { value: { _light: '{colors.green.700}', _dark: '{colors.green.500}' } },
                    focusRing: { value: { _light: '{colors.green.600}', _dark: '{colors.green.400}' } },
                },
            },
            radii: {
                l1: { value: '{radii.sm}' },
                l2: { value: '{radii.md}' },
                l3: { value: '{radii.lg}' },
            },
            shadows: {
                sm: {
                    value: { _light: '0 1px 2px 0 rgba(18, 18, 24, 0.06)', _dark: '0 1px 2px 0 rgba(0, 0, 0, 0.4)' },
                },
                md: {
                    value: {
                        _light: '0 4px 8px -2px rgba(18, 18, 24, 0.1), 0 2px 4px -2px rgba(18, 18, 24, 0.06)',
                        _dark: '0 4px 8px -2px rgba(0, 0, 0, 0.5)',
                    },
                },
                lg: {
                    value: {
                        _light: '0 12px 24px -6px rgba(18, 18, 24, 0.14), 0 4px 8px -4px rgba(18, 18, 24, 0.08)',
                        _dark: '0 12px 24px -6px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(255, 255, 255, 0.04)',
                    },
                },
                xl: {
                    value: {
                        _light: '0 24px 48px -12px rgba(18, 18, 24, 0.22)',
                        _dark: '0 24px 48px -12px rgba(0, 0, 0, 0.7), 0 0 0 1px rgba(255, 255, 255, 0.05)',
                    },
                },
                '2xl': {
                    value: {
                        _light: '0 24px 48px -12px rgba(18, 18, 24, 0.22)',
                        _dark: '0 24px 48px -12px rgba(0, 0, 0, 0.7), 0 0 0 1px rgba(255, 255, 255, 0.05)',
                    },
                },
            },
        },
        recipes: { button, heading, input, textarea },
        slotRecipes: { card, dialog, field, menu, nativeSelect, popover, switch: switchRecipe, table, tabs, tooltip },
    },
});

export const system = createSystem(defaultConfig, config);
