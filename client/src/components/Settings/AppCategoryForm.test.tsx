import { vi } from 'vitest';

// The store asks for the bridge to the main process as it is imported, so the bridge is set before that.
const { invokeIpc } = vi.hoisted(() => {
    const invoke = vi.fn();
    vi.stubGlobal('electronBridge', {
        configGet: vi.fn(),
        configSet: vi.fn(),
        invokeIpc: invoke,
        sendIpc: vi.fn(),
        onIpc: vi.fn(),
        removeListenerIpc: vi.fn(),
    });
    return { invokeIpc: invoke };
});

import { fireEvent, render, screen, within } from '@testing-library/react';
import { StoreProvider } from 'easy-peasy';
import { beforeEach, describe, expect, it } from 'vitest';
import { mainStore } from '../../store/mainStore';
import { Provider } from '../ui/provider';
import { AppCategoryForm } from './AppCategoryForm';
import { SavedProvider } from './SavedSign';

const WORK = { id: 1, name: 'Work', color: '#4a8fd9' };
const SLACK = { id: 7, name: 'Slack', color: '#b9488f', categoryId: null, category: null };

const answer = (channel: string) => {
    if (channel === 'retrieveAllAppSettingsWithCategory') {
        return Promise.resolve([SLACK]);
    }
    if (channel === 'getCategories') {
        return Promise.resolve([WORK]);
    }
    return Promise.resolve({});
};

const renderForm = async () => {
    // The form beside this one loads the categories on the Settings page.
    await mainStore.getActions().fetchCategories();
    render(
        <Provider>
            <StoreProvider store={mainStore}>
                <SavedProvider>
                    <AppCategoryForm />
                </SavedProvider>
            </StoreProvider>
        </Provider>,
    );
    return screen.findByRole('combobox', { name: 'Category for Slack' });
};

describe('AppCategoryForm', () => {
    beforeEach(() => {
        invokeIpc.mockReset();
        invokeIpc.mockImplementation(answer);
    });

    it('ends each row with the select, the place of the "Saved" sign before it', async () => {
        const select = await renderForm();

        const cell = select.closest('td');
        if (!cell) {
            throw new Error('The select is not in a table cell');
        }
        const sign = within(cell).getByTestId('saved-sign');
        // The sign comes first, so the select is the last thing in the row and ends at the card's inner edge.
        expect(sign.compareDocumentPosition(select) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        // Its place is kept while there is nothing to say.
        expect(sign).toBeEmptyDOMElement();
    });

    it('says "Saved" before the select once a category is chosen', async () => {
        const select = await renderForm();
        const cell = select.closest('td');
        if (!cell) {
            throw new Error('The select is not in a table cell');
        }

        fireEvent.change(select, { target: { value: String(WORK.id) } });

        // In the row's own sign: the page's live region says it as well, for screen readers.
        expect(await within(cell).findByText('Saved')).toBe(within(cell).getByTestId('saved-sign'));
        expect(invokeIpc).toHaveBeenCalledWith('setCategoryForApp', { appName: 'Slack', categoryId: WORK.id });
    });
});
