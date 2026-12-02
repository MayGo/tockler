import { Flex, VisuallyHidden } from '@chakra-ui/react';
import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { LuCheck } from 'react-icons/lu';
import { dropExpired, markSaved, nextExpiry, savedAnnouncement, SavedMarks } from './savedSign.util';

const NO_MARKS: SavedMarks = new Map();

const SavedMarksContext = createContext<SavedMarks>(NO_MARKS);
// Outside the Settings page there is nowhere to show the sign, and a report does nothing.
const ReportSavedContext = createContext<(key: string) => void>(() => {});

interface SavedState {
    marks: SavedMarks;
    /** Saves reported so far. The live region's text depends on it, so a second save is spoken too. */
    count: number;
}

/**
 * Collects the saves of every control on the Settings page. Each control reports its save under a name, the
 * sign with that name shows "Saved" for two seconds, and one live region says it to screen readers.
 */
export const SavedProvider = ({ children }: { children: ReactNode }) => {
    const [{ marks, count }, setState] = useState<SavedState>({ marks: NO_MARKS, count: 0 });

    const reportSaved = useCallback((key: string) => {
        setState((current) => ({ marks: markSaved(current.marks, key, Date.now()), count: current.count + 1 }));
    }, []);

    const expiry = nextExpiry(marks);
    useEffect(() => {
        if (expiry === null) {
            return undefined;
        }
        const timer = setTimeout(
            // A timer may fire a moment early. The sign it was set for goes all the same, or it would stay for good.
            () =>
                setState((current) => ({
                    ...current,
                    marks: dropExpired(current.marks, Math.max(Date.now(), expiry)),
                })),
            Math.max(expiry - Date.now(), 0),
        );
        return () => clearTimeout(timer);
    }, [expiry]);

    return (
        <ReportSavedContext.Provider value={reportSaved}>
            <SavedMarksContext.Provider value={marks}>{children}</SavedMarksContext.Provider>
            {/* Always in the page, and empty between saves: a region added together with its text is not read. */}
            <VisuallyHidden role="status" aria-live="polite" data-testid="settings-saved-status">
                {marks.size > 0 ? savedAnnouncement(count) : ''}
            </VisuallyHidden>
        </ReportSavedContext.Provider>
    );
};

/** Returns the function a control calls, with its sign's name, once its value has been saved. */
export const useReportSaved = () => useContext(ReportSavedContext);

interface SavedSignProps {
    /** The name the control reports its saves under. */
    name: string;
    /** Keeps the sign away while the control shows an error, which says the opposite. */
    suppressed?: boolean;
}

/**
 * The word "Saved" beside a control, for two seconds after each save. Its place is kept while it is not shown,
 * so nothing moves when it comes and goes.
 */
export const SavedSign = ({ name, suppressed = false }: SavedSignProps) => {
    const shown = useContext(SavedMarksContext).has(name) && !suppressed;
    return (
        <Flex
            w="3.75rem"
            flexShrink={0}
            alignItems="center"
            justifyContent="flex-end"
            gap={1}
            textStyle="xs"
            color="fg.muted"
            whiteSpace="nowrap"
            data-testid="saved-sign"
        >
            {shown && (
                <>
                    <LuCheck aria-hidden />
                    Saved
                </>
            )}
        </Flex>
    );
};
