import { Text } from '@chakra-ui/react';
import { ChangeEvent, useEffect, useState } from 'react';

import {
    getIsAutoUpdateEnabled,
    getIsLoggingEnabled,
    getMacAutoHideMenuBarEnabled,
    getNativeThemeChange,
    getOpenAtLogin,
    getLogFilePath,
    getUsePurpleTrayIcon,
    saveIsAutoUpdateEnabled,
    saveIsLoggingEnabled,
    saveMacAutoHideMenuBarEnabled,
    saveNativeThemeChange,
    saveOpenAtLogin,
    saveUsePurpleTrayIcon,
} from '../../services/settings.api';
import { Logger } from '../../logger';
import '../../types/electron-bridge';
import { SettingRow, SettingsPanel, SettingsSection } from './SettingRow';
import { Switch } from '../ui/switch';

export const AppForm = () => {
    const isNativeThemeEnabled = getNativeThemeChange();
    const openAtLogin = getOpenAtLogin();
    const isAutoUpdateEnabled = getIsAutoUpdateEnabled();
    const isLoggingEnabled = getIsLoggingEnabled();
    const usePurpleTrayIcon = getUsePurpleTrayIcon();
    const macAutoHideMenuBarEnabled = getMacAutoHideMenuBarEnabled();
    const onChangeNativeThemeChange = (event: ChangeEvent<HTMLInputElement>) => {
        saveNativeThemeChange(event.target.checked);
    };
    const onChangeOpenAtLogin = (event: ChangeEvent<HTMLInputElement>) => {
        saveOpenAtLogin(event.target.checked);
    };

    const onChangeAutoUpdate = (event: ChangeEvent<HTMLInputElement>) => {
        saveIsAutoUpdateEnabled(event.target.checked);
    };
    const onChangeLogging = (event: ChangeEvent<HTMLInputElement>) => {
        saveIsLoggingEnabled(event.target.checked);
    };
    const onChangeUsePurpleTrayIcon = (event: ChangeEvent<HTMLInputElement>) => {
        saveUsePurpleTrayIcon(event.target.checked);
    };
    const onChangeMacAutoHideMenuBarEnabled = (event: ChangeEvent<HTMLInputElement>) => {
        saveMacAutoHideMenuBarEnabled(event.target.checked);
    };

    const [logPath, setLogPath] = useState<string | null>(null);

    useEffect(() => {
        getLogFilePath()
            .then(setLogPath)
            .catch((error) => Logger.error('Failed to get log file path', error));
    }, []);

    return (
        <SettingsSection id="general" title="General">
            <SettingsPanel>
                <SettingRow
                    label="Follow the system theme"
                    description="Switch between light and dark with the operating system."
                >
                    <Switch defaultChecked={isNativeThemeEnabled} onChange={onChangeNativeThemeChange} />
                </SettingRow>
                <SettingRow label="Open Tockler at login" description="Start recording as soon as you sign in.">
                    <Switch defaultChecked={openAtLogin} onChange={onChangeOpenAtLogin} />
                </SettingRow>
                <SettingRow
                    label="Update automatically"
                    description="Download and install new versions in the background."
                >
                    <Switch defaultChecked={isAutoUpdateEnabled} onChange={onChangeAutoUpdate} />
                </SettingRow>
                <SettingRow label="Purple menu bar icon" description="Use the coloured icon instead of the plain one.">
                    <Switch defaultChecked={usePurpleTrayIcon} onChange={onChangeUsePurpleTrayIcon} />
                </SettingRow>
                <SettingRow
                    label="Write a log file"
                    description={
                        <>
                            Helps when reporting a problem. Takes effect after a restart.
                            <Text as="span" display="block" wordBreak="break-all" mt={0.5}>
                                {logPath ? logPath.replace(/^\/(Users|home)\/[^/]+/, '~') : '…'}
                            </Text>
                        </>
                    }
                >
                    <Switch defaultChecked={isLoggingEnabled} onChange={onChangeLogging} />
                </SettingRow>
                {window.electronBridge.platform === 'darwin' && (
                    <SettingRow
                        label="Adjust the popup for a hidden menu bar"
                        description="Turn on if macOS is set to automatically hide and show the menu bar."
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
