import { Box, FormControl, FormErrorMessage, FormLabel, Input, Text } from '@chakra-ui/react';
import { yupResolver } from '@hookform/resolvers/yup';
import { useContext, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useDebouncedCallback } from 'use-debounce';
import * as yup from 'yup';
import { RootContext } from '../../RootContext';
import { CardBox } from '../CardBox';

const schema = yup
    .object({
        idleAfterSeconds: yup
            .number()
            .required()
            .positive()
            .integer()
            .typeError('Idle after must be a number')
            .label('Idle after'),
        backgroundJobInterval: yup
            .number()
            .required()
            .positive()
            .integer()
            .typeError('Background job interval must be a number')
            .label('Background job interval'),
    })
    .required();

export const DataForm = () => {
    const { dataSettings, updateDataSettings } = useContext(RootContext);

    const {
        watch,
        reset,
        formState: { errors, isDirty, isValid, isValidating },
        register,
    } = useForm<yup.InferType<typeof schema>>({
        mode: 'onChange',
        // The form edits only the schema's fields; the other settings ride along as default values.
        defaultValues: dataSettings,
        resolver: yupResolver(schema),
    });

    // Settings load asynchronously, so this form may have mounted with the defaults. Show the saved values once
    // they arrive; otherwise editing one field would save the defaults for all the others.
    useEffect(() => {
        reset(dataSettings);
    }, [dataSettings, reset]);

    const watchAllFields = watch();

    const debouncedUpdate = useDebouncedCallback(
        (value) => {
            console.info('Save values: ', value);
            updateDataSettings(value);
        },
        1000,
        { leading: false, trailing: true },
    );

    useEffect(() => {
        // While the resolver runs, `isValid` still describes the previous values, and reset() would cancel the run.
        if (isValidating) {
            return;
        }
        if (isDirty && isValid) {
            const formValues = watchAllFields;
            debouncedUpdate(formValues);
            reset(formValues);
        } else if (isDirty) {
            debouncedUpdate.cancel();
        }
    }, [watchAllFields, isDirty, isValid, isValidating, debouncedUpdate, reset]);

    return (
        <CardBox title="Data settings" divider w="50%">
            <FormControl isInvalid={!!errors.backgroundJobInterval} pb={4}>
                <FormLabel htmlFor="backgroundJobInterval">Background job interval (in seconds)</FormLabel>
                <Input placeholder="Background job interval" {...register('backgroundJobInterval')} />
                <FormErrorMessage>
                    {errors.backgroundJobInterval && errors.backgroundJobInterval.message}
                </FormErrorMessage>
            </FormControl>
            <Box pt={0} pb={6}>
                <Text fontSize="sm" as="i">
                    Background job runs every 3 seconds by default. In there application checks active window title and
                    the state of system (idle, offline, online)
                </Text>
            </Box>

            <FormControl isInvalid={!!errors.idleAfterSeconds} pb={4}>
                <FormLabel htmlFor="idleAfterSeconds">Idle after (in seconds)</FormLabel>
                <Input placeholder="Idle after" {...register('idleAfterSeconds')} />
                <FormErrorMessage>{errors.idleAfterSeconds && errors.idleAfterSeconds.message}</FormErrorMessage>
            </FormControl>

            <Box pt={0} pb={6}>
                <Text fontSize="sm" as="i">
                    Time when system adds "Idle" item to timeline.
                </Text>
            </Box>
        </CardBox>
    );
};
