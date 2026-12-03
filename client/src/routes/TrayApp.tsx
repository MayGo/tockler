import { ErrorBoundary } from '../components/ErrorBoundary/ErrorBoundary';
import { TrayLayout } from '../components/TrayLayout/TrayLayout';
import { TrayAppPage } from './TrayAppPage';

/** The window that opens from the tray icon. */
export function TrayApp() {
    return (
        <TrayLayout>
            <ErrorBoundary>
                <TrayAppPage />
            </ErrorBoundary>
        </TrayLayout>
    );
}
