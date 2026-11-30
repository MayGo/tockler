import { Box, Button, Input, Text, Separator, Field } from '@chakra-ui/react';
import { yupResolver } from '@hookform/resolvers/yup';
import { useContext, useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useDebouncedCallback } from 'use-debounce';
import * as yup from 'yup';
import { RootContext } from '../../RootContext';
import { notifyUser } from '../../services/settings.api';
import { CardBox } from '../CardBox';
import { Switch } from '../ui/switch';

const schema = yup
    .object({
        hoursToWork: yup
            .number()
            .required()
            .positive()
            .max(24)
            .typeError('Hours to work must be a number')
            .label('Hours to work'),
        sessionLength: yup
            .number()
            .required()
            .positive()
            .integer()
            .typeError('Session Length must be a number')
            .label('Session Length'),
        notificationDuration: yup
            .number()
            .required()
            .positive()
            .integer()
            .typeError('Notification duration must be a number')
            .label('Notification duration'),
        minBreakTime: yup
            .number()
            .required()
            .positive()
            .integer()
            .typeError('Min break time must be a number')
            .label('Min break time'),
        reNotifyInterval: yup
            .number()
            .required()
            .integer()
            .typeError('Re-notify interval must be a number')
            .label('Re-notify interval'),
        smallNotificationsEnabled: yup.boolean().label('Notifications'),
    })
    .required();

export const WorkForm = () => {
    const { workSettings, updateWorkSettings } = useContext(RootContext);

    const {
        watch,
        reset,
        formState: { errors, isDirty, isValid, isValidating },
        register,
        control,
    } = useForm<yup.InferType<typeof schema>>({
        mode: 'onChange',
        // The form edits only the schema's fields; the other settings ride along as default values.
        defaultValues: workSettings,
        resolver: yupResolver(schema),
    });

    // Settings load asynchronously, so this form may have mounted with the defaults. Show the saved values once
    // they arrive; otherwise editing one field would save the defaults for all the others.
    useEffect(() => {
        reset(workSettings);
    }, [workSettings, reset]);

    const watchAllFields = watch();

    const debouncedUpdate = useDebouncedCallback(
        (value) => {
            console.info('Save values: ', value);
            updateWorkSettings(value);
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

    const smallNotificationsEnabled = watch('smallNotificationsEnabled');
    const minBreakTime = watch('minBreakTime');

    return (
        <CardBox title="Work settings" divider w="50%">
            <Field.Root invalid={!!errors.hoursToWork} pb={4}>
                <Field.Label>Workday length</Field.Label>
                <Input placeholder="Hour to work" {...register('hoursToWork')} />
                <Field.ErrorText>{errors.hoursToWork && errors.hoursToWork.message}</Field.ErrorText>
            </Field.Root>
            <Box>
                <Separator />
            </Box>

            <Box pt={4} pb={2}>
                <Text fontSize="lg" asChild>
                    <b>Break notify settings</b>
                </Text>
            </Box>
            <Box pt={2} pb={4}>
                <Text fontSize="sm" asChild>
                    <i>
                        Used to show one session progress in tray graphic and to notify about a break. The idea of this
                        notification is for you not to lose focus, but to remind you to take a break if you are in
                        between some work.
                    </i>
                </Text>
            </Box>
            <Field.Root invalid={!!errors.sessionLength} pb={4}>
                <Field.Label>Session length in minutes</Field.Label>
                <Input placeholder="Session length" {...register('sessionLength')} />
                <Field.ErrorText>{errors.sessionLength && errors.sessionLength.message}</Field.ErrorText>
                {smallNotificationsEnabled && (
                    <Field.HelperText>
                        You are notified if online time exceeds this. Ignoring idle times less than {minBreakTime}{' '}
                        minutes
                    </Field.HelperText>
                )}
            </Field.Root>
            <Box pb={4}>
                <Field.Root flexDirection="row" alignItems="center">
                    <Field.Label mb="0">Reminder notifications enabled</Field.Label>
                    {/* The switch draws its state from props, not from the hidden input, so it must be controlled. */}
                    <Controller
                        name="smallNotificationsEnabled"
                        control={control}
                        render={({ field: { onChange, onBlur, value, ref } }) => (
                            <Switch
                                id="enabled"
                                checked={!!value}
                                onChange={(e) => onChange(e.target.checked)}
                                onBlur={onBlur}
                                ref={ref}
                                size="lg"
                            />
                        )}
                    />
                </Field.Root>
            </Box>
            <Field.Root invalid={!!errors.reNotifyInterval} pb={4}>
                <Field.Label>Re-Notify interval minutes</Field.Label>
                <Input
                    placeholder="Re-Notify interval"
                    {...register('reNotifyInterval')}
                    disabled={!smallNotificationsEnabled}
                />
                <Field.ErrorText>{errors.reNotifyInterval && errors.reNotifyInterval.message}</Field.ErrorText>
            </Field.Root>
            <Field.Root invalid={!!errors.notificationDuration} pb={4}>
                <Field.Label>Notification duration in seconds</Field.Label>
                <Input
                    placeholder="Notification duration"
                    {...register('notificationDuration')}
                    disabled={!smallNotificationsEnabled}
                />
                <Field.ErrorText>{errors.notificationDuration && errors.notificationDuration.message}</Field.ErrorText>
            </Field.Root>
            <Field.Root invalid={!!errors.minBreakTime}>
                <Field.Label>Min break time in minutes</Field.Label>
                <Input
                    placeholder="Min break time"
                    {...register('minBreakTime')}
                    disabled={!smallNotificationsEnabled}
                />
                <Field.ErrorText>{errors.minBreakTime && errors.minBreakTime.message}</Field.ErrorText>
            </Field.Root>
            <Box pt={5}>
                <Button variant="outline" onClick={() => notifyUser(1999999)}>
                    Show me the minimal notification
                </Button>
            </Box>
        </CardBox>
    );
};
