import { Text, Field } from '@chakra-ui/react';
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
import { CardBox } from '../CardBox';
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
        <CardBox title="App settings" divider w="50%">
            <Field.Root flexDirection="row" alignItems="center" py={2}>
                <Field.Label mb="0" flex="1">
                    Use OS theme?
                </Field.Label>
                <Switch
                    id="os-theme"
                    defaultChecked={isNativeThemeEnabled}
                    onChange={onChangeNativeThemeChange}
                    size="lg"
                />
            </Field.Root>
            <Field.Root flexDirection="row" alignItems="center" py={2}>
                <Field.Label mb="0" flex="1">
                    Run at login?
                </Field.Label>
                <Switch id="run-login" defaultChecked={openAtLogin} onChange={onChangeOpenAtLogin} size="lg" />
            </Field.Root>
            <Field.Root flexDirection="row" alignItems="center" py={2}>
                <Field.Label mb="0" flex="1">
                    Auto update?
                </Field.Label>
                <Switch id="auto-update" defaultChecked={isAutoUpdateEnabled} onChange={onChangeAutoUpdate} size="lg" />
            </Field.Root>

            <Field.Root flexDirection="row" alignItems="center" py={2}>
                <Field.Label mb="0" flex="1">
                    Use purple tray icon?
                </Field.Label>
                <Switch
                    id="enable-purple-tray"
                    defaultChecked={usePurpleTrayIcon}
                    onChange={onChangeUsePurpleTrayIcon}
                    size="lg"
                />
            </Field.Root>

            <Field.Root flexDirection="row" alignItems="center" py={2}>
                <Field.Label mb="0" flex="1">
                    Enable logging? (Applies after restart)
                </Field.Label>
                <Switch id="enable-logging" defaultChecked={isLoggingEnabled} onChange={onChangeLogging} size="lg" />
            </Field.Root>
            <Text fontSize="xs" color="gray.500" pt={1}>
                Log path: {logPath ?? '…'}
            </Text>
            {window.electronBridge.platform === 'darwin' && (
                <>
                    <Field.Root flexDirection="row" alignItems="center" py={2}>
                        <Field.Label mb="0" flex="1">
                            Enable tray positioning for auto-hide menu bar
                        </Field.Label>
                        <Switch
                            id="macAutoHideMenuBarEnabled"
                            defaultChecked={macAutoHideMenuBarEnabled}
                            onChange={onChangeMacAutoHideMenuBarEnabled}
                            size="lg"
                        />
                    </Field.Root>
                    <Text fontSize="xs" color="gray.500" pt={1}>
                        Enable this if you use "Automatically hide and show the menu bar" in macOS settings
                    </Text>
                </>
            )}
        </CardBox>
    );
};
