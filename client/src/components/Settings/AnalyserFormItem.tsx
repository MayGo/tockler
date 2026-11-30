import { Box, Flex, HStack, IconButton, Input, Text, Field } from '@chakra-ui/react';
import { useEffect, useId, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { AiOutlineDelete } from 'react-icons/ai';
import { ITrackItem } from '../../@types/ITrackItem';
import { BlackBox } from '../BlackBox';
import { AnalyserItem, AnalyserTestItemI, testAnalyserItem } from './AnalyserForm.util';
import { Switch } from '../ui/switch';

interface AnalyserTestItemProps {
    item: AnalyserTestItemI;
}

const AnalyserTestItem = ({ item }: AnalyserTestItemProps) => (
    <Box>
        <Box>
            <b>{item.title}</b>
        </Box>
        <Flex>
            <span>{item.findRe}</span> <i>|</i>
            <span>{item.takeGroup}</span> <i>|</i>
            <span>{item.takeTitle}</span>
        </Flex>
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
}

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

export const AnalyserFormItem = ({ analyserItem, removeItem, appItems, saveItem }: AnalyserFormItemProps) => {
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

    return (
        <Box>
            <Flex justifyContent="space-between" py={2}>
                <HStack w="100%" gap={3} alignItems="flex-start">
                    <Field.Root invalid={!!errors.findRe}>
                        <Input
                            placeholder="Task"
                            {...register('findRe', {
                                validate: validateRegex,
                            })}
                            minWidth={200}
                        />
                        <Field.ErrorText>{errors.findRe && errors.findRe.message}</Field.ErrorText>
                    </Field.Root>

                    <Field.Root invalid={!!errors.takeGroup}>
                        <Input
                            placeholder="Group"
                            {...register('takeGroup', {
                                validate: validateRegex,
                            })}
                            minWidth={200}
                        />
                        <Field.ErrorText>{errors.takeGroup && errors.takeGroup.message}</Field.ErrorText>
                    </Field.Root>

                    <Field.Root invalid={!!errors.takeTitle}>
                        <Input
                            placeholder="Title"
                            {...register('takeTitle', {
                                validate: validateRegex,
                            })}
                            minWidth={200}
                        />
                        <Field.ErrorText>{errors.takeTitle && errors.takeTitle.message}</Field.ErrorText>
                    </Field.Root>
                    <Box px={3}>
                        <Field.Root flexDirection="row" alignItems="center" minWidth={100} maxWidth={100}>
                            <Field.Label mb="0">Active</Field.Label>
                            <Controller
                                name="enabled"
                                control={control}
                                render={({ field: { onChange, value, ref } }) => (
                                    <Switch
                                        id={enabledSwitchId}
                                        checked={value}
                                        onChange={(e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            onChange(e.target.checked);
                                        }}
                                        onClick={(e) => e.stopPropagation()}
                                        ref={ref}
                                        size="lg"
                                    />
                                )}
                            />
                        </Field.Root>
                    </Box>
                    <Box px={3}>
                        <Field.Root flexDirection="row" alignItems="center" minWidth={160} maxWidth={160}>
                            <Field.Label mb="0">Test mode</Field.Label>
                            <Switch
                                id={testSwitchId}
                                onChange={(e) => {
                                    e.preventDefault();
                                    toggleShowTests();
                                }}
                                onClick={(e) => e.stopPropagation()}
                                size="lg"
                            />
                        </Field.Root>
                    </Box>

                    <IconButton
                        variant="ghost"
                        onClick={(e) => {
                            e.preventDefault();
                            removeItem();
                        }}
                        aria-label="Add Item"
                    >
                        <AiOutlineDelete />
                    </IconButton>
                </HStack>
            </Flex>

            {showTests && (
                <BlackBox p={3}>
                    {analysedItems.length === 0 && <Text>No results</Text>}
                    {analysedItems.map((item) => (
                        <AnalyserTestItem item={item} key={item.title} />
                    ))}
                </BlackBox>
            )}
        </Box>
    );
};
