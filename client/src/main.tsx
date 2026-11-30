import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import { createRoot } from 'react-dom/client';
import { HashRouter as Router } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary/ErrorBoundary';
import { readInitialColorMode } from './components/ui/color-mode';
import { Provider } from './components/ui/provider';
import { Toaster } from './components/ui/toaster';
import { MainRouter } from './MainRouter';
import { initSentry } from './sentry';
import { getThemeFromStorage } from './services/settings.api';
import { setAppParams } from './useGoogleAnalytics.utils';

initSentry();
setAppParams();

const root = createRoot(document.getElementById('root') as HTMLElement);

root.render(
    <Provider initialColorMode={readInitialColorMode(getThemeFromStorage())}>
        <ErrorBoundary>
            <Router>
                <MainRouter />
            </Router>
        </ErrorBoundary>
        <Toaster />
    </Provider>,
);
