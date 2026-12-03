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
import { preloadWindowPage } from './routes/windowPages';
import { initSentry } from './sentry';
import { getThemeFromStorage } from './services/settings.api';
import { setAppParams } from './useGoogleAnalytics.utils';

initSentry();
setAppParams();

const root = createRoot(document.getElementById('root') as HTMLElement);

// A failed load is not handled here: rendering then tries again and shows the error boundary's message.
void preloadWindowPage(window.location.hash)
    .catch(() => undefined)
    .then(() => {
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
    });
