import { Box, Flex, HStack, IconButton, Input, Text, Field } from '@chakra-ui/react';
import { useEffect, useId, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { AiOutlineDelete } from 'react-icons/ai';
import { ITrackItem } from '../../@types/ITrackItem';
import { Tooltip } from '../ui/tooltip';
import { AnalyserItem, AnalyserTestItemI, testAnalyserItem } from './AnalyserForm.util';
import { SavedSign } from './SavedSign';
import { Switch } from '../ui/switch';

interface AnalyserTestItemProps {
    item: AnalyserTestItemI;
}

const AnalyserTestItem = ({ item }: AnalyserTestItemProps) => (
    <Box py={1}>
        <Text fontWeight="medium">{item.title}</Text>
        <Text color="fg.muted">
            Match: {item.findRe || '–'} · Task: {item.takeGroup || '–'} · Description: {item.takeTitle || '–'}
        </Text>
    </Box>
);

type Inputs = {
    findRe: string;
    takeGroup: string;
    takeTitle: string;
    enabled: boolean;
};

interface AnalyserFormItemProps {
    analyserItem: AnalyserItem;
    removeItem: () => void;
    appItems: ITrackItem[];
    saveItem: (data: Inputs) => void;
    /** The name the pattern's saves are reported under. */
    savedKey: string;
    /** Only the first row shows the column labels; the rest keep them for screen readers. */
    showLabels?: boolean;
}

const visuallyHidden = {
    position: 'absolute',
    width: '1px',
    height: '1px',
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
} as const;

const validateRegex = (value: string) => {
    if (!value) return true; // Empty is valid
    try {
        new RegExp(value);
        return true;
    } catch (e: unknown) {
        if (e instanceof Error) {
            return `Invalid regular expression pattern: ${e.message}`;
        }
        return 'Invalid regular expression pattern';
    }
};

export const AnalyserFormItem = ({
    analyserItem,
    removeItem,
    appItems,
    saveItem,
    savedKey,
    showLabels = true,
}: AnalyserFormItemProps) => {
    // Generate unique IDs for this component instance
    // Use React.useId instead (available in React 18+)
    const id = useId();
    const enabledSwitchId = `enabled-switch-${id}`;
    const testSwitchId = `test-switch-${id}`;

    const [showTests, setShowTests] = useState(false);
    const toggleShowTests = () => {
        setShowTests(!showTests);
    };

    const {
        watch,
        getValues,
        reset,
        register,
        control,
        formState: { isDirty, isValid, errors },
    } = useForm<Inputs>({
        mode: 'onChange',
        defaultValues: analyserItem,
        reValidateMode: 'onChange',
    });

    const watchAllFields = watch();

    useEffect(() => {
        if (isDirty && isValid) {
            console.info('Save values,', getValues(), analyserItem);
            saveItem(getValues());
            reset(getValues());
        }
    }, [getValues, saveItem, watchAllFields, isDirty, analyserItem, reset, isValid]);

    const analysedItems = (showTests && testAnalyserItem(appItems, analyserItem)) || [];

    const patternField = (name: 'findRe' | 'takeGroup' | 'takeTitle', label: string, placeholder: string) => (
        // The starting width leaves room on the row for the sign's place in a window 800 wide.
        <Field.Root invalid={!!errors[name]} flex="1 1 8rem" minW={0}>
            <Field.Label {...(showLabels ? {} : visuallyHidden)}>{label}</Field.Label>
            <Input
                placeholder={placeholder}
                fontFamily="mono"
                spellCheck={false}
                {...register(name, { validate: validateRegex })}
            />
            <Field.ErrorText>{errors[name]?.message}</Field.ErrorText>
        </Field.Root>
    );

    return (
        <Box>
            <Flex gap={2} alignItems="flex-end" flexWrap="wrap">
                {patternField('findRe', 'Window title matches', 'Regular expression')}
                {patternField('takeGroup', 'Task name from', 'Regular expression')}
                {patternField('takeTitle', 'Description from', 'Regular expression')}
                <HStack gap={3} h={8} flexShrink={0}>
                    {/* A pattern is saved whole, so one sign answers for its three fields and its switch. */}
                    <SavedSign name={savedKey} suppressed={Object.keys(errors).length > 0} />
                    <Controller
                        name="enabled"
                        control={control}
                        render={({ field: { onChange, value, ref } }) => (
                            <Switch
                                id={enabledSwitchId}
                                size="sm"
                                checked={value}
                                onChange={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    onChange(e.target.checked);
                                }}
                                onClick={(e) => e.stopPropagation()}
                                ref={ref}
                            >
                                Active
                            </Switch>
                        )}
                    />
                    <Tooltip content="List today’s window titles that match this pattern">
                        <Box>
                            <Switch
                                id={testSwitchId}
                                size="sm"
                                onChange={(e) => {
                                    e.preventDefault();
                                    toggleShowTests();
                                }}
                                onClick={(e) => e.stopPropagation()}
                            >
                                Test
                            </Switch>
                        </Box>
                    </Tooltip>
                    <Tooltip content="Remove pattern">
                        <IconButton
                            variant="ghost"
                            size="xs"
                            onClick={(e) => {
                                e.preventDefault();
                                removeItem();
                            }}
                            aria-label="Remove pattern"
                        >
                            <AiOutlineDelete />
                        </IconButton>
                    </Tooltip>
                </HStack>
            </Flex>
            {showTests && (
                <Box mt={2} p={3} bg="bg.subtle" borderRadius="md" textStyle="xs">
                    {analysedItems.length === 0 && (
                        <Text color="fg.muted">No window title recorded today matches this pattern.</Text>
                    )}
                    {analysedItems.map((item) => (
                        <AnalyserTestItem item={item} key={item.title} />
                    ))}
                </Box>
            )}
        </Box>
    );
};
