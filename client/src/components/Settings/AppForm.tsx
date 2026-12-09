import { Button, Text } from '@chakra-ui/react';
import { ChangeEvent } from 'react';

import { MANAGED_NOTE, useManagedPolicy } from '../../hooks/useManagedPolicy';
import {
    checkForUpdates,
    getIsAutoUpdateEnabled,
    getIsLoggingEnabled,
    getMacAutoHideMenuBarEnabled,
    getNativeThemeChange,
    getOpenAtLogin,
    getUsePurpleTrayIcon,
    saveIsAutoUpdateEnabled,
    saveIsLoggingEnabled,
    saveMacAutoHideMenuBarEnabled,
    saveNativeThemeChange,
    saveOpenAtLogin,
    saveUsePurpleTrayIcon,
} from '../../services/settings.api';
import '../../types/electron-bridge';
import { useLogPath } from './logPath';
import { useReportSaved } from './SavedSign';
import { SettingActionRow, SettingRow, SettingsPanel, SettingsSection } from './SettingRow';
import { Switch } from '../ui/switch';

export const AppForm = () => {
    const isNativeThemeEnabled = getNativeThemeChange();
    const openAtLogin = getOpenAtLogin();
    const isAutoUpdateEnabled = getIsAutoUpdateEnabled();
    const isLoggingEnabled = getIsLoggingEnabled();
    const usePurpleTrayIcon = getUsePurpleTrayIcon();
    const macAutoHideMenuBarEnabled = getMacAutoHideMenuBarEnabled();
    const reportSaved = useReportSaved();
    const isUpdateManaged = useManagedPolicy().autoUpdate !== undefined;
    const { distribution } = window.electronBridge;
    const onChangeNativeThemeChange = (event: ChangeEvent<HTMLInputElement>) => {
        saveNativeThemeChange(event.target.checked);
        reportSaved('general.nativeTheme');
    };
    const onChangeOpenAtLogin = (event: ChangeEvent<HTMLInputElement>) => {
        saveOpenAtLogin(event.target.checked);
        reportSaved('general.openAtLogin');
    };

    const onChangeAutoUpdate = (event: ChangeEvent<HTMLInputElement>) => {
        saveIsAutoUpdateEnabled(event.target.checked);
        reportSaved('general.autoUpdate');
    };
    const onChangeLogging = (event: ChangeEvent<HTMLInputElement>) => {
        saveIsLoggingEnabled(event.target.checked);
        reportSaved('general.logging');
    };
    const onChangeUsePurpleTrayIcon = (event: ChangeEvent<HTMLInputElement>) => {
        saveUsePurpleTrayIcon(event.target.checked);
        reportSaved('general.purpleTrayIcon');
    };
    const onChangeMacAutoHideMenuBarEnabled = (event: ChangeEvent<HTMLInputElement>) => {
        saveMacAutoHideMenuBarEnabled(event.target.checked);
        reportSaved('general.macAutoHideMenuBar');
    };

    const logPath = useLogPath();

    return (
        <SettingsSection id="general" title="General">
            <SettingsPanel>
                <SettingRow
                    label="Follow the system theme"
                    description="Switch between light and dark with the operating system."
                    savedKey="general.nativeTheme"
                >
                    <Switch defaultChecked={isNativeThemeEnabled} onChange={onChangeNativeThemeChange} />
                </SettingRow>
                {distribution === 'microsoft-store' ? (
                    <SettingActionRow>
                        <Text flex="1" color="fg.muted">
                            Windows starts Tockler when you sign in. To stop that, turn Tockler off in Windows Settings
                            under Apps &gt; Startup.
                        </Text>
                    </SettingActionRow>
                ) : (
                    <SettingRow
                        label="Open Tockler at login"
                        description="Start recording as soon as you sign in."
                        savedKey="general.openAtLogin"
                    >
                        <Switch defaultChecked={openAtLogin} onChange={onChangeOpenAtLogin} />
                    </SettingRow>
                )}
                {distribution === 'direct' && (
                    <>
                        <SettingRow
                            label="Update automatically"
                            description={`Download and install new versions in the background.${isUpdateManaged ? ` ${MANAGED_NOTE}` : ''}`}
                            savedKey="general.autoUpdate"
                            disabled={isUpdateManaged}
                        >
                            <Switch
                                defaultChecked={isAutoUpdateEnabled}
                                disabled={isUpdateManaged}
                                onChange={onChangeAutoUpdate}
                            />
                        </SettingRow>
                        <SettingActionRow>
                            <Text flex="1" color="fg.muted">
                                The answer comes as a notification.
                            </Text>
                            <Button variant="outline" onClick={() => void checkForUpdates()}>
                                Check for updates
                            </Button>
                        </SettingActionRow>
                    </>
                )}
                <SettingRow
                    label="Purple menu bar icon"
                    description="Use the coloured icon instead of the plain one."
                    savedKey="general.purpleTrayIcon"
                >
                    <Switch defaultChecked={usePurpleTrayIcon} onChange={onChangeUsePurpleTrayIcon} />
                </SettingRow>
                <SettingRow
                    label="Write a log file"
                    description={
                        <>
                            Helps when reporting a problem. Takes effect after a restart.
                            <Text as="span" display="block" wordBreak="break-all" mt={0.5}>
                                {logPath ?? '…'}
                            </Text>
                        </>
                    }
                    savedKey="general.logging"
                >
                    <Switch defaultChecked={isLoggingEnabled} onChange={onChangeLogging} />
                </SettingRow>
                {window.electronBridge.platform === 'darwin' && (
                    <SettingRow
                        label="Adjust the popup for a hidden menu bar"
                        description="Turn on if macOS is set to automatically hide and show the menu bar."
                        savedKey="general.macAutoHideMenuBar"
                    >
                        <Switch
                            defaultChecked={macAutoHideMenuBarEnabled}
                            onChange={onChangeMacAutoHideMenuBarEnabled}
                        />
                    </SettingRow>
                )}
            </SettingsPanel>
        </SettingsSection>
    );
};
