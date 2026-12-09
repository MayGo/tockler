import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Provider } from '../ui/provider';
import { AppForm } from './AppForm';
import { SavedProvider } from './SavedSign';

vi.mock('../../services/settings.api', () => ({
    checkForUpdates: vi.fn(),
    getIsAutoUpdateEnabled: () => true,
    getIsLoggingEnabled: () => false,
    getMacAutoHideMenuBarEnabled: () => false,
    getNativeThemeChange: () => true,
    getOpenAtLogin: () => true,
    getUsePurpleTrayIcon: () => false,
    saveIsAutoUpdateEnabled: vi.fn(),
    saveIsLoggingEnabled: vi.fn(),
    saveMacAutoHideMenuBarEnabled: vi.fn(),
    saveNativeThemeChange: vi.fn(),
    saveOpenAtLogin: vi.fn(),
    saveUsePurpleTrayIcon: vi.fn(),
    getLogFilePath: async () => 'C:\\Users\\someone\\AppData\\Roaming\\Tockler\\logs\\main.log',
    getManagedPolicy: async () => ({}),
}));

const renderForm = (distribution: Window['electronBridge']['distribution']) => {
    vi.stubGlobal('electronBridge', { platform: 'win32', distribution });
    render(
        <Provider>
            <SavedProvider>
                <AppForm />
            </SavedProvider>
        </Provider>,
    );
};

describe('AppForm', () => {
    it('offers login and update settings in a downloaded copy', () => {
        renderForm('direct');

        expect(screen.getByRole('switch', { name: /Open Tockler at login/ })).toBeInTheDocument();
        expect(screen.getByRole('switch', { name: /Update automatically/ })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Check for updates' })).toBeInTheDocument();
    });

    it('leaves updates and starting at sign-in to Windows in a Microsoft Store copy', () => {
        renderForm('microsoft-store');

        expect(screen.queryByRole('switch', { name: /Open Tockler at login/ })).not.toBeInTheDocument();
        expect(screen.getByText(/Apps > Startup/)).toBeInTheDocument();
        expect(screen.queryByRole('switch', { name: /Update automatically/ })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Check for updates' })).not.toBeInTheDocument();
    });

    it('keeps the login setting but not the updates in an App Store copy', () => {
        renderForm('mac-app-store');

        expect(screen.getByRole('switch', { name: /Open Tockler at login/ })).toBeInTheDocument();
        expect(screen.queryByRole('switch', { name: /Update automatically/ })).not.toBeInTheDocument();
    });
});
