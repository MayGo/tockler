import { useColorMode } from './components/ui/color-mode';
import { Settings } from 'luxon';
import { Suspense, useCallback, useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Logger } from './logger';
import { RootProvider } from './RootContext';
import { ChartThemeProvider } from './routes/ChartThemeProvider';
import { MainAppPage, NotificationAppPage, TrayApp } from './routes/windowPages';
import { ElectronEventEmitter } from './services/ElectronEventEmitter';
import { useGoogleAnalytics } from './useGoogleAnalytics';

Settings.defaultLocale = 'en-GB';

export function MainRouter() {
    useGoogleAnalytics();
    const { setColorMode } = useColorMode();

    const changeActiveTheme = useCallback(
        (themeName) => {
            setColorMode(themeName);
        },
        [setColorMode],
    );

    useEffect(() => {
        ElectronEventEmitter.on('activeThemeChanged', changeActiveTheme);

        return () => {
            Logger.debug('Clearing eventEmitter');
            ElectronEventEmitter.off('activeThemeChanged', changeActiveTheme);
        };
    }, [changeActiveTheme]);

    return (
        <ChartThemeProvider>
            <RootProvider>
                <Suspense fallback={null}>
                    <Routes>
                        <Route path="/app/*" element={<MainAppPage />} />

                        {/* Redirect from root to /app */}
                        <Route path="/" element={<Navigate to="/app" replace />} />

                        <Route path="/trayApp" element={<TrayApp />} />

                        <Route path="/notificationApp" element={<NotificationAppPage />} />

                        {/* Fallback redirect to /app */}
                        <Route path="*" element={<Navigate to="/app" replace />} />
                    </Routes>
                </Suspense>
            </RootProvider>
        </ChartThemeProvider>
    );
}
