import { Button, Text } from '@chakra-ui/react';
import { yupResolver } from '@hookform/resolvers/yup';
import { useContext, useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useDebouncedCallback } from 'use-debounce';
import * as yup from 'yup';
import { RootContext } from '../../RootContext';
import { useReportSaved } from './SavedSign';
import { changedFields } from './savedSign.util';
import { notifyUser } from '../../services/settings.api';
import { NumberWithUnit, SettingActionRow, SettingRow, SettingsPanel, SettingsSection } from './SettingRow';
import { Switch } from '../ui/switch';
import { NativeSelect } from '../ui/native-select';

/** The hours a workday can end at, after midnight. */
const WORKDAY_END_HOURS = [1, 2, 3, 4, 5, 6, 7, 8];

const schema = yup
    .object({
        hoursToWork: yup
            .number()
            .required()
            .positive()
            .max(24)
            .typeError('Workday length must be a number')
            .label('Workday length'),
        sessionLength: yup
            .number()
            .required()
            .positive()
            .integer()
            .typeError('Session length must be a number')
            .label('Session length'),
        notificationDuration: yup
            .number()
            .required()
            .positive()
            .integer()
            .typeError('Reminder duration must be a number')
            .label('Reminder duration'),
        minBreakTime: yup
            .number()
            .required()
            .positive()
            .integer()
            .typeError('Shortest break must be a number')
            .label('Shortest break'),
        reNotifyInterval: yup
            .number()
            .required()
            .integer()
            .typeError('Reminder interval must be a number')
            .label('Reminder interval'),
        smallNotificationsEnabled: yup.boolean().label('Notifications'),
        workdayEndsAtHour: yup.number().required().oneOf(WORKDAY_END_HOURS).label('Workday ends at'),
    })
    .required();

export const WorkForm = () => {
    const { workSettings, updateWorkSettings } = useContext(RootContext);
    const reportSaved = useReportSaved();

    const {
        watch,
        reset,
        setValue,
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
            // The whole form is saved at once; the sign goes beside the fields whose saved value changes.
            const changed = changedFields(workSettings, value);
            updateWorkSettings(value);
            changed.forEach((field) => reportSaved(`work.${field}`));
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

    const remindersOff = !smallNotificationsEnabled;

    return (
        <SettingsSection
            id="workday"
            title="Workday and breaks"
            description="A session is one stretch of time at the computer. The menu bar dial shows the day's online time and how far into the current session you are."
        >
            <SettingsPanel>
                <SettingRow
                    label="Workday length"
                    labelSuffix="(hours)"
                    description="The hours you plan to work in a day."
                    error={errors.hoursToWork?.message}
                    savedValue={workSettings.hoursToWork}
                    savedUnit="hours"
                    savedKey="work.hoursToWork"
                    onRestore={() =>
                        setValue('hoursToWork', workSettings.hoursToWork, { shouldValidate: true, shouldDirty: false })
                    }
                >
                    <NumberWithUnit unit="hours" {...register('hoursToWork')} />
                </SettingRow>
                <SettingRow
                    label="Workday ends at"
                    description="Pick an hour you are never at work. Time after midnight, up to this hour, counts towards the day before in Summary's workday view."
                    savedKey="work.workdayEndsAtHour"
                >
                    <NativeSelect w="8.5rem" {...register('workdayEndsAtHour', { valueAsNumber: true })}>
                        {WORKDAY_END_HOURS.map((hour) => (
                            <option key={hour} value={hour}>
                                {String(hour).padStart(2, '0')}:00
                            </option>
                        ))}
                    </NativeSelect>
                </SettingRow>
                <SettingRow
                    label="Session length"
                    labelSuffix="(minutes)"
                    description="How long you work before a break is due."
                    error={errors.sessionLength?.message}
                    savedValue={workSettings.sessionLength}
                    savedUnit="minutes"
                    savedKey="work.sessionLength"
                    onRestore={() =>
                        setValue('sessionLength', workSettings.sessionLength, {
                            shouldValidate: true,
                            shouldDirty: false,
                        })
                    }
                >
                    <NumberWithUnit unit="minutes" {...register('sessionLength')} />
                </SettingRow>
                <SettingRow
                    label="Break reminders"
                    description={`Shows a small reminder when a session runs past its length. Idle time under ${minBreakTime} minutes does not count as a break.`}
                    savedKey="work.smallNotificationsEnabled"
                >
                    {/* The switch draws its state from props, not from the hidden input, so it must be controlled. */}
                    <Controller
                        name="smallNotificationsEnabled"
                        control={control}
                        render={({ field: { onChange, onBlur, value, ref } }) => (
                            <Switch
                                checked={!!value}
                                onChange={(e) => onChange(e.target.checked)}
                                onBlur={onBlur}
                                ref={ref}
                            />
                        )}
                    />
                </SettingRow>
                <SettingRow
                    label="Remind again every"
                    labelSuffix="(minutes)"
                    description="While the session continues without a break."
                    error={errors.reNotifyInterval?.message}
                    savedValue={workSettings.reNotifyInterval}
                    savedUnit="minutes"
                    savedKey="work.reNotifyInterval"
                    onRestore={() =>
                        setValue('reNotifyInterval', workSettings.reNotifyInterval, {
                            shouldValidate: true,
                            shouldDirty: false,
                        })
                    }
                    disabled={remindersOff}
                >
                    <NumberWithUnit unit="minutes" {...register('reNotifyInterval')} disabled={remindersOff} />
                </SettingRow>
                <SettingRow
                    label="Show each reminder for"
                    description="How long a reminder stays on screen."
                    labelSuffix="(seconds)"
                    error={errors.notificationDuration?.message}
                    savedValue={workSettings.notificationDuration}
                    savedUnit="seconds"
                    savedKey="work.notificationDuration"
                    onRestore={() =>
                        setValue('notificationDuration', workSettings.notificationDuration, {
                            shouldValidate: true,
                            shouldDirty: false,
                        })
                    }
                    disabled={remindersOff}
                >
                    <NumberWithUnit unit="seconds" {...register('notificationDuration')} disabled={remindersOff} />
                </SettingRow>
                <SettingRow
                    label="Shortest break"
                    labelSuffix="(minutes)"
                    description="Time away from the computer that ends a session."
                    error={errors.minBreakTime?.message}
                    savedValue={workSettings.minBreakTime}
                    savedUnit="minutes"
                    savedKey="work.minBreakTime"
                    onRestore={() =>
                        setValue('minBreakTime', workSettings.minBreakTime, {
                            shouldValidate: true,
                            shouldDirty: false,
                        })
                    }
                    disabled={remindersOff}
                >
                    <NumberWithUnit unit="minutes" {...register('minBreakTime')} disabled={remindersOff} />
                </SettingRow>
                <SettingActionRow>
                    <Button variant="outline" onClick={() => notifyUser(1999999)}>
                        Show a sample reminder
                    </Button>
                    <Text color="fg.muted" textStyle="xs">
                        It appears as a small box at the edge of the screen.
                    </Text>
                </SettingActionRow>
            </SettingsPanel>
        </SettingsSection>
    );
};
