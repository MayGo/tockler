import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Provider } from '../ui/provider';
import { SavedProvider, SavedSign, useReportSaved } from './SavedSign';

const Control = ({ name }: { name: string }) => {
    const reportSaved = useReportSaved();
    return (
        <div data-testid={`row-${name}`}>
            <button type="button" onClick={() => reportSaved(name)}>
                Save {name}
            </button>
            <SavedSign name={name} />
        </div>
    );
};

const SuppressedControl = () => {
    const reportSaved = useReportSaved();
    return (
        <>
            <button type="button" onClick={() => reportSaved('field')}>
                Save field
            </button>
            <SavedSign name="field" suppressed />
        </>
    );
};

const renderControls = () =>
    render(
        <Provider>
            <SavedProvider>
                <Control name="first" />
                <Control name="second" />
            </SavedProvider>
        </Provider>,
    );

const save = (name: string) => fireEvent.click(screen.getByRole('button', { name: `Save ${name}` }));
const pass = (ms: number) => {
    act(() => {
        vi.advanceTimersByTime(ms);
    });
};
const status = () => screen.getByRole('status').textContent?.trim();

describe('SavedSign', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('shows nothing and says nothing before a save', () => {
        renderControls();

        expect(screen.queryByText('Saved')).not.toBeInTheDocument();
        expect(status()).toBe('');
    });

    it('shows "Saved" beside the control that was saved, and says it once in the live region', () => {
        renderControls();

        save('first');

        expect(screen.getByTestId('row-first')).toHaveTextContent('Saved');
        expect(screen.getByTestId('row-second')).not.toHaveTextContent('Saved');
        expect(screen.getAllByRole('status')).toHaveLength(1);
        expect(status()).toBe('Saved');
    });

    it('takes the sign away after two seconds', () => {
        renderControls();

        save('first');
        pass(1999);
        expect(screen.getByTestId('row-first')).toHaveTextContent('Saved');

        pass(1);
        expect(screen.queryByText('Saved')).not.toBeInTheDocument();
        expect(status()).toBe('');
    });

    it('starts the two seconds over when the control is saved again', () => {
        renderControls();

        save('first');
        pass(1500);
        const spoken = screen.getByRole('status').textContent;
        save('first');
        // The text has to change for a screen reader to speak the second save.
        expect(screen.getByRole('status').textContent).not.toBe(spoken);

        pass(1500);
        expect(screen.getByTestId('row-first')).toHaveTextContent('Saved');

        pass(500);
        expect(screen.queryByText('Saved')).not.toBeInTheDocument();
    });

    it('times each control by its own save', () => {
        renderControls();

        save('first');
        pass(1000);
        save('second');
        pass(1000);

        expect(screen.getByTestId('row-first')).not.toHaveTextContent('Saved');
        expect(screen.getByTestId('row-second')).toHaveTextContent('Saved');
    });

    it('stays away while the control shows an error', () => {
        render(
            <Provider>
                <SavedProvider>
                    <SuppressedControl />
                </SavedProvider>
            </Provider>,
        );

        save('field');

        expect(screen.getByTestId('saved-sign')).toBeEmptyDOMElement();
    });
});
