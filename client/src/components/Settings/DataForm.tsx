import { yupResolver } from '@hookform/resolvers/yup';
import { useContext, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useDebouncedCallback } from 'use-debounce';
import * as yup from 'yup';
import { RootContext } from '../../RootContext';
import { DatabaseLockRow } from './DatabaseLockRow';
import { useReportSaved } from './SavedSign';
import { changedFields } from './savedSign.util';
import { NumberWithUnit, SettingRow, SettingsPanel, SettingsSection } from './SettingRow';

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
            .typeError('The check interval must be a number')
            .label('The check interval'),
    })
    .required();

export const DataForm = () => {
    const { dataSettings, updateDataSettings } = useContext(RootContext);
    const reportSaved = useReportSaved();

    const {
        watch,
        reset,
        setValue,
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
            // The whole form is saved at once; the sign goes beside the fields whose saved value changes.
            const changed = changedFields(dataSettings, value);
            updateDataSettings(value);
            changed.forEach((field) => reportSaved(`data.${field}`));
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
        <SettingsSection id="tracking" title="Tracking" description="How Tockler records what you do.">
            <SettingsPanel>
                <SettingRow
                    label="Check the active window every"
                    labelSuffix="(seconds)"
                    description="How often the active app and its window title are recorded. The default is 3 seconds."
                    error={errors.backgroundJobInterval?.message}
                    savedValue={dataSettings.backgroundJobInterval}
                    savedUnit="seconds"
                    savedKey="data.backgroundJobInterval"
                    onRestore={() =>
                        setValue('backgroundJobInterval', dataSettings.backgroundJobInterval, {
                            shouldValidate: true,
                            shouldDirty: false,
                        })
                    }
                >
                    <NumberWithUnit unit="seconds" {...register('backgroundJobInterval')} />
                </SettingRow>
                <SettingRow
                    label="Idle after"
                    labelSuffix="(seconds)"
                    description="With no keyboard or mouse input for this long, the timeline shows Idle."
                    error={errors.idleAfterSeconds?.message}
                    savedValue={dataSettings.idleAfterSeconds}
                    savedUnit="seconds"
                    savedKey="data.idleAfterSeconds"
                    onRestore={() =>
                        setValue('idleAfterSeconds', dataSettings.idleAfterSeconds, {
                            shouldValidate: true,
                            shouldDirty: false,
                        })
                    }
                >
                    <NumberWithUnit unit="seconds" {...register('idleAfterSeconds')} />
                </SettingRow>
                <DatabaseLockRow />
            </SettingsPanel>
        </SettingsSection>
    );
};
