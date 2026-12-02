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

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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

const columnNames = () => screen.getAllByRole('columnheader').map((heading) => heading.textContent);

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

    it('shows the count, Clear and the category controls above the column names once an app is ticked', async () => {
        await renderForm();
        // The first heading holds the tick box and no text.
        expect(columnNames()).toEqual(['', 'App', 'Category']);

        fireEvent.click(screen.getByRole('checkbox', { name: 'Tick Slack' }));

        const bar = screen.getByRole('group', { name: 'Set a category for the ticked apps' });
        expect(within(bar).getByRole('status')).toHaveTextContent(/^1 app selected$/);
        expect(within(bar).getByRole('button', { name: 'Clear' })).toBeInTheDocument();
        expect(within(bar).getByRole('combobox', { name: 'Category for the ticked apps' })).toBeInTheDocument();
        expect(within(bar).getByRole('button', { name: 'Apply to 1 app' })).toBeInTheDocument();
        // The bar is outside the table and before it, and the column names stay.
        const table = screen.getByRole('table');
        expect(table).not.toContainElement(bar);
        expect(bar.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(columnNames()).toEqual(['', 'App', 'Category']);
    });

    it('keeps the title and the filter field in place, unseen, while the bar is over them', async () => {
        await renderForm();
        const title = screen.getByText('Category for each app');
        const topRow = title.parentElement?.parentElement;
        expect(topRow).toBeVisible();

        fireEvent.click(screen.getByRole('checkbox', { name: 'Tick Slack' }));

        // Still in the page, so the row keeps the height they give it.
        expect(title).toBeInTheDocument();
        expect(topRow).not.toBeVisible();
        expect(screen.getByRole('group', { name: 'Set a category for the ticked apps' })).toBeVisible();
    });

    it('unticks every app on Clear and moves focus to the tick box for every app', async () => {
        await renderForm();
        fireEvent.click(screen.getByRole('checkbox', { name: 'Tick every app in the list' }));

        fireEvent.click(screen.getByRole('button', { name: 'Clear' }));

        expect(screen.getByRole('checkbox', { name: 'Tick Slack' })).not.toBeChecked();
        const tickAll = screen.getByRole('checkbox', { name: 'Tick every app in the list' });
        expect(tickAll).not.toBeChecked();
        expect(tickAll).toHaveFocus();
        expect(screen.queryByText(/ selected$/)).not.toBeInTheDocument();
        expect(columnNames()).toEqual(['', 'App', 'Category']);
    });

    it('sets the chosen category for the ticked apps from the bar', async () => {
        await renderForm();
        fireEvent.click(screen.getByRole('checkbox', { name: 'Tick Slack' }));

        fireEvent.change(screen.getByRole('combobox', { name: 'Category for the ticked apps' }), {
            target: { value: String(WORK.id) },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Apply to 1 app' }));

        // Once the apps are set nothing is ticked, and the bar is gone.
        await waitFor(() =>
            expect(screen.queryByRole('group', { name: 'Set a category for the ticked apps' })).not.toBeInTheDocument(),
        );
        expect(screen.getByRole('checkbox', { name: 'Tick Slack' })).not.toBeChecked();
        expect(invokeIpc).toHaveBeenCalledWith('setCategoryForApps', { appNames: ['Slack'], categoryId: WORK.id });
    });
});
