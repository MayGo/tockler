import { DateTime } from 'luxon';
import { createContext, useCallback, useEffect, useState } from 'react';
import { getComparisonRange } from './components/SummaryCalendar/PeriodComparison.util';
import {
    getPeriodFigures,
    ISummary,
    ISummaryOnlineTime,
    PeriodFigures,
    summariseLog,
    summariseOnline,
    summariseTimeOnline,
} from './components/SummaryCalendar/SummaryCalendar.util';
import { Logger } from './logger';
import { TrackItemType } from './enum/TrackItemType';
import { findAllDayItems, findAllDayItemsForEveryTrack } from './services/trackItem.api';
import { CALENDAR_MODE, periodKey } from './SummaryContext.util';

/** The figures of the month or year before the one on show, or of the same part of it. */
export interface PreviousPeriod {
    /** What the figures call it: "September", "1–24 Sep", "2024 to 24 Oct". */
    label: string;
    figures: PeriodFigures;
}

interface SummaryContextType {
    selectedDate: DateTime;
    setSelectedDate: (date: DateTime) => void;
    selectedMode: CALENDAR_MODE;
    setSelectedMode: (mode: CALENDAR_MODE) => void;
    logSummary: ISummary;
    onlineSummary: ISummary;
    onlineTimesSummary: ISummaryOnlineTime;
    /** For the period the summaries are of. Nothing until it is loaded, and for a period that has not begun. */
    previousPeriod: PreviousPeriod | null;
    isLoading: boolean;
}

export const SummaryContext = createContext<SummaryContextType>({
    selectedDate: DateTime.now(),
    setSelectedDate: () => {},
    selectedMode: CALENDAR_MODE.MONTH,
    setSelectedMode: () => {},
    logSummary: {},
    onlineSummary: {},
    onlineTimesSummary: {},
    previousPeriod: null,
    isLoading: false,
});

export const SummaryProvider = ({ children }: { children: React.ReactNode }) => {
    const [isLoading, setIsLoading] = useState(false);
    const [selectedDate, setSelectedDate] = useState<DateTime>(DateTime.now());
    const [selectedMode, setSelectedMode] = useState<CALENDAR_MODE>(CALENDAR_MODE.MONTH);

    const [logSummary, setLogSummary] = useState<ISummary>({});
    const [onlineSummary, setOnlineSummary] = useState<ISummary>({});
    const [onlineTimesSummary, setOnlineTimesSummary] = useState<ISummaryOnlineTime>({});
    // The period the summaries above are of, and what was loaded to compare each period with. The two loads end
    // in either order, and the summaries stay on show while the next period loads: the figures are only ever
    // set against the comparison of their own period.
    const [loadedPeriod, setLoadedPeriod] = useState<string | null>(null);
    const [previousByPeriod, setPreviousByPeriod] = useState<Record<string, PreviousPeriod>>({});
    const selectedPeriod = periodKey(selectedDate, selectedMode);

    const loadData = useCallback(async () => {
        setIsLoading(true);
        try {
            // TODO, query month +1 day for sleep time
            const beginDate = selectedDate.startOf(selectedMode.toLowerCase() as 'month' | 'week' | 'day');
            let endDate = selectedDate.endOf(selectedMode.toLowerCase() as 'month' | 'week' | 'day');

            if (selectedMode === CALENDAR_MODE.MONTH) {
                endDate = endDate.plus({ days: 1 });
            }

            const { statusItems, logItems } = await findAllDayItemsForEveryTrack(beginDate, endDate);
            setLogSummary(summariseLog(logItems, selectedMode));
            setOnlineSummary(summariseOnline(statusItems, selectedMode));
            setOnlineTimesSummary(summariseTimeOnline(statusItems, selectedMode, beginDate));
            setLoadedPeriod(periodKey(selectedDate, selectedMode));
        } catch (e) {
            Logger.error('Error loading summary data.', e);
        } finally {
            setIsLoading(false);
        }
    }, [selectedDate, selectedMode]);

    // The period before, for the differences under the figures. Loaded apart from the period on show, so the
    // page never waits for it.
    useEffect(() => {
        const range = getComparisonRange({ selectedDate, mode: selectedMode, now: DateTime.now() });
        if (!range) {
            return undefined;
        }
        let isCurrent = true;
        // A whole month is loaded a day past its end, as the month on show is above, so both are added up alike.
        const to = selectedMode === CALENDAR_MODE.MONTH && !range.isToDate ? range.to.plus({ days: 1 }) : range.to;

        Promise.all([
            findAllDayItems(range.from, to, TrackItemType.StatusTrackItem),
            findAllDayItems(range.from, to, TrackItemType.LogTrackItem),
        ])
            .then(([statusItems, logItems]) => {
                // The answer for a period that was left in the meantime is dropped.
                if (isCurrent) {
                    const figures = getPeriodFigures(
                        summariseOnline(statusItems, selectedMode),
                        summariseLog(logItems, selectedMode),
                    );
                    setPreviousByPeriod((all) => ({ ...all, [selectedPeriod]: { label: range.label, figures } }));
                }
            })
            .catch((error) => Logger.error('Error loading the previous period for the summary.', error));

        return () => {
            isCurrent = false;
        };
        // The period is fully described by its key: another day of the same month loads nothing new.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedPeriod]);

    const defaultContext = {
        selectedDate,
        setSelectedDate,
        selectedMode,
        setSelectedMode,
        logSummary,
        onlineSummary,
        onlineTimesSummary,
        previousPeriod: (loadedPeriod && previousByPeriod[loadedPeriod]) || null,
        isLoading,
    };

    useEffect(() => {
        void loadData();
    }, [selectedDate, selectedMode]); // eslint-disable-line react-hooks/exhaustive-deps

    return <SummaryContext.Provider value={defaultContext}>{children}</SummaryContext.Provider>;
};
