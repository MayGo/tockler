import {
    Box,
    Button,
    Field,
    Flex,
    Heading,
    Input,
    InputGroup,
    InputProps,
    Text,
    VisuallyHidden,
} from '@chakra-ui/react';
import { forwardRef, ReactNode } from 'react';
import { SavedSign } from './SavedSign';

interface SettingsSectionProps {
    id: string;
    title: string;
    description?: ReactNode;
    extra?: ReactNode;
    children: ReactNode;
}

/** A named group of settings. The id is the target of the section links beside the page. */
export const SettingsSection = ({ id, title, description, extra, children }: SettingsSectionProps) => (
    <Box as="section" id={id} aria-labelledby={`${id}-title`} scrollMarginTop="4rem">
        {/* No inset: the heading and its introduction start at the left edge of the card under them. */}
        <Flex alignItems="flex-end" justifyContent="space-between" gap={3} mb={2}>
            <Box>
                <Heading as="h2" size="md" id={`${id}-title`}>
                    {title}
                </Heading>
                {description && (
                    <Text color="fg.muted" mt={0.5}>
                        {description}
                    </Text>
                )}
            </Box>
            {extra}
        </Flex>
        {children}
    </Box>
);

/** The bordered surface that holds a section's rows. */
export const SettingsPanel = ({ children, ...rest }: { children: ReactNode } & Record<string, unknown>) => (
    <Box borderWidth="1px" borderColor="border" borderRadius="lg" bg="bg" overflow="hidden" {...rest}>
        {children}
    </Box>
);

const rowDivider = { '&:not(:first-child)': { borderTopWidth: '1px', borderColor: 'border' } };

interface SettingRowProps {
    label: ReactNode;
    /** Added to the label for screen readers, e.g. the unit shown beside the field. */
    labelSuffix?: string;
    description?: ReactNode;
    error?: ReactNode;
    /** The value in effect while the field holds an invalid entry, its unit, and a way to put it back. */
    savedValue?: string | number;
    savedUnit?: string;
    onRestore?: () => void;
    disabled?: boolean;
    /** The name the control reports its saves under. With it the row shows "Saved" beside the control. */
    savedKey?: string;
    /** The control: a switch, or a short input with its unit. */
    children: ReactNode;
}

/** One setting: what it is on the left, its control on the right. */
export const SettingRow = ({
    label,
    labelSuffix,
    description,
    error,
    savedValue,
    savedUnit,
    onRestore,
    disabled,
    savedKey,
    children,
}: SettingRowProps) => (
    <Field.Root
        invalid={!!error}
        disabled={disabled}
        flexDirection="row"
        alignItems="center"
        justifyContent="space-between"
        gap={4}
        px={4}
        py={3}
        css={rowDivider}
    >
        <Box flex="1" minW={0}>
            <Field.Label mb={0} fontWeight="medium" opacity={disabled ? 0.6 : 1}>
                {label}
                {labelSuffix && <VisuallyHidden> {labelSuffix}</VisuallyHidden>}
            </Field.Label>
            {description && (
                <Field.HelperText mt={0.5} display="block">
                    {description}
                </Field.HelperText>
            )}
            {error && (
                // The whole width of the row's text before it wraps: balanced lines left "use." and the button
                // on a line of their own with room to spare.
                <Field.ErrorText mt={1} display="block" role="alert" textWrap="wrap">
                    {error}. Not saved
                    {savedValue !== undefined
                        ? `: ${savedValue}${savedUnit ? ` ${savedUnit}` : ''} is still in use.`
                        : '.'}
                    {/* Always on a line of its own, under the start of the message: beside a short message
                        and under a long one, it stood in two places in one form. */}
                    {onRestore && (
                        <Button
                            variant="outline"
                            size="xs"
                            h={7}
                            px={2.5}
                            mt={1}
                            display="flex"
                            color="fg"
                            onClick={onRestore}
                        >
                            Restore
                        </Button>
                    )}
                </Field.ErrorText>
            )}
        </Box>
        <Flex flexShrink={0} alignItems="center" gap={2}>
            {savedKey && <SavedSign name={savedKey} suppressed={!!error} />}
            {children}
        </Flex>
    </Field.Root>
);

/** A row that holds something other than a single labelled control, such as a button. */
export const SettingActionRow = ({ children }: { children: ReactNode }) => (
    <Flex alignItems="center" gap={3} px={4} py={3} css={rowDivider}>
        {children}
    </Flex>
);

interface NumberWithUnitProps extends InputProps {
    unit: string;
}

/**
 * A short number field with its unit inside the box. Every field is one width and ends at the edge the switches
 * end at; inside it the unit ends at one inset, whatever its length.
 */
export const NumberWithUnit = forwardRef<HTMLInputElement, NumberWithUnitProps>(function NumberWithUnit(
    { unit, ...inputProps },
    ref,
) {
    return (
        <InputGroup
            w="8.5rem"
            endElement={
                <Text color="fg.muted" aria-hidden>
                    {unit}
                </Text>
            }
            endElementProps={{ px: 0, pe: 3 }}
        >
            <Input
                ref={ref}
                textAlign="right"
                inputMode="numeric"
                autoComplete="off"
                {...inputProps}
                // The unit ends at one inset in every field and the number ends just before it.
                pe={`calc(${unit.length}ch + 1.25rem)`}
            />
        </InputGroup>
    );
});
