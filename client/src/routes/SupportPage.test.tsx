import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Provider } from '../components/ui/provider';
import { sendEmail } from '../services/email.service';
import { SupportPage } from './SupportPage';

vi.mock('../services/email.service', () => ({ sendEmail: vi.fn() }));
vi.mock('../services/settings.api', () => ({
    getManagedPolicy: async () => ({}),
    getLogFilePath: vi.fn().mockResolvedValue('/Users/someone/Library/Logs/tockler/main.log'),
}));

const openUrlInExternalWindow = vi.fn();

const SettingsStub = () => {
    const { state } = useLocation();
    return <p>Settings page, section {JSON.stringify(state)}</p>;
};

const renderPage = () =>
    render(
        <Provider>
            <MemoryRouter initialEntries={['/app/support']}>
                <Routes>
                    <Route path="/app/support" element={<SupportPage />} />
                    <Route path="/app/settings" element={<SettingsStub />} />
                </Routes>
            </MemoryRouter>
        </Provider>,
    );

describe('SupportPage links', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.stubGlobal('electronBridge', {
            platform: 'darwin',
            appVersion: vi.fn().mockResolvedValue('4.0.0'),
            openUrlInExternalWindow,
        });
    });

    it.each([
        ['Open on GitHub', 'https://github.com/MayGo/tockler'],
        ['Donate', 'https://github.com/sponsors/MayGo'],
    ])('"%s" is a link that says it opens in the browser', (name, href) => {
        renderPage();

        const link = screen.getByRole('link', { name });

        expect(link).toHaveAttribute('href', href);
        expect(link).toHaveAttribute('title', 'Opens in your browser');
        expect(link).toHaveAccessibleDescription('Opens in your browser');
        expect(link).not.toHaveAttribute('type');
        expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    });

    it('hands an outside link to the system browser and keeps the app on its page', () => {
        renderPage();

        const notPrevented = fireEvent.click(screen.getByRole('link', { name: 'Donate' }));

        expect(openUrlInExternalWindow).toHaveBeenCalledWith('https://github.com/sponsors/MayGo');
        expect(notPrevented).toBe(false);
    });

    it('"Settings" is a link to the General section of the Settings page', () => {
        renderPage();

        const link = screen.getByRole('link', { name: 'Settings' });
        expect(link).toHaveAttribute('href', '/app/settings');

        fireEvent.click(link);

        expect(screen.getByText('Settings page, section {"section":"general"}')).toBeInTheDocument();
    });
});

/** The row the form ends with: what came of sending, then the button at its right end. */
const sendRow = () => {
    const row = screen.getByRole('button', { name: 'Send message' }).parentElement;
    if (!row) {
        throw new Error('The Send message button has no row');
    }
    return row;
};

const writeMessage = (text: string) =>
    fireEvent.change(screen.getByRole('textbox', { name: /Message/ }), { target: { value: text } });

describe('SupportPage contact form', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.stubGlobal('electronBridge', {
            platform: 'darwin',
            appVersion: vi.fn().mockResolvedValue('4.0.0'),
            openUrlInExternalWindow,
        });
    });

    it('ends its last row with the Send message button', () => {
        renderPage();

        expect(sendRow().lastElementChild).toBe(screen.getByRole('button', { name: 'Send message' }));
    });

    it('says the message was sent in the row of the button', async () => {
        vi.mocked(sendEmail).mockResolvedValue(new Response());
        renderPage();

        writeMessage('It works well.');
        // Found before the click: while the message is on its way the button says "Sending".
        const row = sendRow();
        fireEvent.click(screen.getByRole('button', { name: 'Send message' }));

        expect(await within(row).findByRole('status')).toHaveTextContent('Message sent. Thank you.');
    });

    it('says why the message was not sent in the row of the button', async () => {
        vi.mocked(sendEmail).mockRejectedValue(new Error('offline'));
        renderPage();

        writeMessage('It works well.');
        const row = sendRow();
        fireEvent.click(screen.getByRole('button', { name: 'Send message' }));

        expect(await within(row).findByRole('alert')).toHaveTextContent(
            'The message was not sent: Error: offline. Check your connection and send it again.',
        );
    });
});
