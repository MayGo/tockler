import { Button, Dialog, Portal, Textarea } from '@chakra-ui/react';
import { ChangeEvent, FocusEvent, useEffect, useRef, useState } from 'react';
import { MANAGED_NOTE, useManagedPolicy } from '../../hooks/useManagedPolicy';
import { Logger } from '../../logger';
import {
    countItemsOlderThan,
    getIsCrashReportingEnabled,
    getRecordingSettings,
    RecordingSettings,
    saveIsCrashReportingEnabled,
    saveRecordingSettings,
    UrlDetail,
} from '../../services/settings.api';
import '../../types/electron-bridge';
import { NativeSelect } from '../ui/native-select';
import { Switch } from '../ui/switch';
import {
    effectiveRetention,
    keepsLess,
    linesToList,
    listToLines,
    RecordingChange,
    retentionChoices,
    retentionLabel,
} from './PrivacyForm.util';
import { useReportSaved } from './SavedSign';
import { SettingRow, SettingsPanel, SettingsSection } from './SettingRow';

const URL_DETAILS: { value: UrlDetail; label: string }[] = [
    { value: 'full', label: 'Full address' },
    { value: 'page', label: 'Without the part after ?' },
    { value: 'site', label: 'Site only' },
    { value: 'none', label: 'Nothing' },
];

/** A shorter period that would delete records, waiting for a yes. */
interface PendingRetention {
    days: number;
    count: number;
}

const SettingsRows = ({ initial }: { initial: RecordingSettings }) => {
    const policy = useManagedPolicy();
    const reportSaved = useReportSaved();
    const [settings, setSettings] = useState(initial);
    const [error, setError] = useState<string | null>(null);
    const [pending, setPending] = useState<PendingRetention | null>(null);
    const cancelRef = useRef<HTMLButtonElement>(null!);

    const save = async (change: RecordingChange, savedKey: string) => {
        try {
            // Only what changed is sent: the main process keeps the rest.
            setSettings(await saveRecordingSettings(change));
            setError(null);
            reportSaved(savedKey);
        } catch (cause) {
            Logger.error('Could not save the recording settings', cause);
            setError('The last change did not go through');
        }
    };

    const retention = effectiveRetention(settings.retentionDays, policy.retentionDays);

    const changeRetention = async (event: ChangeEvent<HTMLSelectElement>) => {
        const days = Number(event.target.value);
        if (!keepsLess(days, retention)) {
            await save({ retentionDays: days }, 'privacy.retention');
            return;
        }
        try {
            const count = await countItemsOlderThan(days);
            if (count > 0) {
                setPending({ days, count });
            } else {
                await save({ retentionDays: days }, 'privacy.retention');
            }
        } catch (cause) {
            Logger.error('Could not count the old records', cause);
            setError('The old records could not be counted');
        }
    };

    const saveList = (key: 'excludedApps' | 'excludedText') => (event: FocusEvent<HTMLTextAreaElement>) => {
        const list = linesToList(event.target.value);
        if (listToLines(list) !== listToLines(settings[key])) {
            void save({ [key]: list }, `privacy.${key}`);
        }
    };

    const managed = (isManaged: boolean) => (isManaged ? ` ${MANAGED_NOTE}` : '');
    const alsoManaged = (list: string[] | undefined) =>
        list?.length ? ` Your organisation also leaves out: ${list.join(', ')}.` : '';

    return (
        <>
            <SettingRow
                label="Record window titles"
                description={`Turn off to record only which app was in front.${managed(policy.recordTitles !== undefined)}`}
                error={error ?? undefined}
                savedKey="privacy.recordTitles"
                disabled={policy.recordTitles !== undefined}
            >
                <Switch
                    checked={policy.recordTitles ?? settings.recordTitles}
                    disabled={policy.recordTitles !== undefined}
                    onChange={(event) => void save({ recordTitles: event.target.checked }, 'privacy.recordTitles')}
                />
            </SettingRow>
            {window.electronBridge.platform === 'darwin' && (
                <SettingRow
                    label="Browser addresses"
                    description={`How much of the address of a web page is recorded.${managed(policy.urlDetail !== undefined)}`}
                    savedKey="privacy.urlDetail"
                    disabled={policy.urlDetail !== undefined}
                >
                    <NativeSelect
                        w="14rem"
                        value={policy.urlDetail ?? settings.urlDetail}
                        disabled={policy.urlDetail !== undefined}
                        onChange={(event) =>
                            void save({ urlDetail: event.target.value as UrlDetail }, 'privacy.urlDetail')
                        }
                    >
                        {URL_DETAILS.map(({ value, label }) => (
                            <option key={value} value={value}>
                                {label}
                            </option>
                        ))}
                    </NativeSelect>
                </SettingRow>
            )}
            <SettingRow
                label="Apps that are not recorded"
                description={`One name per line, as the timeline shows it. What was recorded before stays.${alsoManaged(policy.excludedApps)}`}
                savedKey="privacy.excludedApps"
            >
                <Textarea
                    w="14rem"
                    rows={3}
                    defaultValue={listToLines(settings.excludedApps)}
                    onBlur={saveList('excludedApps')}
                />
            </SettingRow>
            <SettingRow
                label="Words that stop recording"
                description={`One per line. A window with any of them in its title or address is not recorded.${alsoManaged(policy.excludedText)}`}
                savedKey="privacy.excludedText"
            >
                <Textarea
                    w="14rem"
                    rows={3}
                    defaultValue={listToLines(settings.excludedText)}
                    onBlur={saveList('excludedText')}
                />
            </SettingRow>
            <SettingRow
                label="Keep records for"
                description={`Older records are deleted, tasks as well.${
                    policy.retentionDays
                        ? ` Your organisation allows ${retentionLabel(policy.retentionDays)} at most.`
                        : ''
                }`}
                savedKey="privacy.retention"
            >
                <NativeSelect w="14rem" value={retention} onChange={(event) => void changeRetention(event)}>
                    {retentionChoices(settings.retentionDays, policy.retentionDays).map((days) => (
                        <option key={days} value={days}>
                            {retentionLabel(days)}
                        </option>
                    ))}
                </NativeSelect>
            </SettingRow>
            <Dialog.Root
                open={pending !== null}
                initialFocusEl={() => cancelRef.current}
                role="alertdialog"
                placement="center"
                size="sm"
                onOpenChange={(event) => {
                    if (!event.open) {
                        setPending(null);
                    }
                }}
            >
                <Portal>
                    <Dialog.Backdrop />
                    <Dialog.Positioner>
                        <Dialog.Content>
                            <Dialog.Header>
                                <Dialog.Title textStyle="md" fontWeight="semibold">
                                    Delete older records?
                                </Dialog.Title>
                            </Dialog.Header>
                            <Dialog.Body>
                                <Dialog.Description>
                                    {pending?.count.toLocaleString('en-GB')} records are older than{' '}
                                    {retentionLabel(pending?.days ?? 0)}. They are deleted now and cannot be brought
                                    back. From then on, records are deleted as they reach that age.
                                </Dialog.Description>
                            </Dialog.Body>
                            <Dialog.Footer>
                                <Button variant="outline" ref={cancelRef} onClick={() => setPending(null)}>
                                    Cancel
                                </Button>
                                <Button
                                    colorPalette="red"
                                    onClick={() => {
                                        if (pending) {
                                            void save({ retentionDays: pending.days }, 'privacy.retention');
                                        }
                                        setPending(null);
                                    }}
                                >
                                    Delete
                                </Button>
                            </Dialog.Footer>
                        </Dialog.Content>
                    </Dialog.Positioner>
                </Portal>
            </Dialog.Root>
        </>
    );
};

/** What is recorded, how long it is kept, and what leaves the computer. */
export const PrivacyForm = () => {
    const policy = useManagedPolicy();
    const reportSaved = useReportSaved();
    const [recording, setRecording] = useState<RecordingSettings | null>(null);

    useEffect(() => {
        getRecordingSettings()
            .then(setRecording)
            .catch((error) => Logger.error('Could not read the recording settings', error));
    }, []);

    const isCrashManaged = policy.crashReports !== undefined;

    return (
        <SettingsSection
            id="privacy"
            title="Privacy"
            description="What is recorded, how long it is kept, and what leaves this computer."
        >
            <SettingsPanel>
                {recording && <SettingsRows initial={recording} />}
                <SettingRow
                    label="Send crash reports"
                    description={`Sends errors and warnings and your system's version to the developer through Sentry. Turning it on again takes a restart.${isCrashManaged ? ` ${MANAGED_NOTE}` : ''}`}
                    savedKey="privacy.crashReports"
                    disabled={isCrashManaged}
                >
                    <Switch
                        defaultChecked={getIsCrashReportingEnabled()}
                        disabled={isCrashManaged}
                        onChange={(event) => {
                            saveIsCrashReportingEnabled(event.target.checked);
                            reportSaved('privacy.crashReports');
                        }}
                    />
                </SettingRow>
            </SettingsPanel>
        </SettingsSection>
    );
};
