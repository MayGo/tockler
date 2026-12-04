import { DateTime } from 'luxon';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { getComparisonRange } from './components/SummaryCalendar/PeriodComparison.util';
import {
    getPeriodFigures,
    ISummary,
    ISummaryOnlineTime,
    PeriodFigures,
    periodOf,
    summariseLog,
    summariseOnline,
    summariseTimeOnline,
} from './components/SummaryCalendar/SummaryCalendar.util';
import { Logger } from './logger';
import { TrackItemType } from './enum/TrackItemType';
import { findAllDayItems, findAllDayItemsForEveryTrack } from './services/trackItem.api';
import { CALENDAR_MODE, DAY_MODE, periodKey, readDayMode, saveDayMode } from './SummaryContext.util';
import { RootContext } from './RootContext';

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
    /** Whether a day is a calendar day or a workday, which runs on past midnight. */
    dayMode: DAY_MODE;
    setDayMode: (mode: DAY_MODE) => void;
    /** The hour the days of the summaries start at: 0, or the hour a workday ends. */
    dayStartHour: number;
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
    dayMode: DAY_MODE.WORKDAY,
    setDayMode: () => {},
    dayStartHour: 0,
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
    const [dayMode, setDayModeState] = useState<DAY_MODE>(readDayMode);
    const setDayMode = useCallback((mode: DAY_MODE) => {
        setDayModeState(mode);
        saveDayMode(mode);
    }, []);
    const { workSettings } = useContext(RootContext);
    const dayStartHour = dayMode === DAY_MODE.WORKDAY ? workSettings.workdayEndsAtHour : 0;

    const [logSummary, setLogSummary] = useState<ISummary>({});
    const [onlineSummary, setOnlineSummary] = useState<ISummary>({});
    const [onlineTimesSummary, setOnlineTimesSummary] = useState<ISummaryOnlineTime>({});
    // The period the summaries above are of, and what was loaded to compare each period with. The two loads end
    // in either order, and the summaries stay on show while the next period loads: the figures are only ever
    // set against the comparison of their own period.
    const [loadedPeriod, setLoadedPeriod] = useState<string | null>(null);
    const [previousByPeriod, setPreviousByPeriod] = useState<Record<string, PreviousPeriod>>({});
    // The figures of the period on show and of the one before change with the kind of day too.
    const selectedPeriod = `${periodKey(selectedDate, selectedMode)}:${dayStartHour}`;
    // Only the latest load is shown: an answer for a period or kind of day left in the meantime is dropped.
    const latestLoad = useRef(0);

    const loadData = useCallback(async () => {
        const load = ++latestLoad.current;
        setIsLoading(true);
        try {
            // A workday's night past midnight counts towards the day before, so the day after the period is
            // loaded too.
            const scope = { mode: selectedMode, period: periodOf(selectedDate, selectedMode), dayStartHour };
            const { statusItems, logItems } = await findAllDayItemsForEveryTrack(
                scope.period.from,
                scope.period.to.plus({ days: 1 }),
            );
            if (load !== latestLoad.current) {
                return;
            }
            setLogSummary(summariseLog(logItems, scope));
            setOnlineSummary(summariseOnline(statusItems, scope));
            setOnlineTimesSummary(summariseTimeOnline(statusItems, scope));
            setLoadedPeriod(selectedPeriod);
        } catch (e) {
            Logger.error('Error loading summary data.', e);
        } finally {
            if (load === latestLoad.current) {
                setIsLoading(false);
            }
        }
    }, [selectedDate, selectedMode, dayStartHour, selectedPeriod]);

    // The period before, for the differences under the figures. Loaded apart from the period on show, so the
    // page never waits for it.
    useEffect(() => {
        const range = getComparisonRange({ selectedDate, mode: selectedMode, now: DateTime.now() });
        if (!range) {
            return undefined;
        }
        let isCurrent = true;
        // Loaded a day past its end, as the period on show is, so both are added up alike.
        const to = range.to.plus({ days: 1 });

        Promise.all([
            findAllDayItems(range.from, to, TrackItemType.StatusTrackItem),
            findAllDayItems(range.from, to, TrackItemType.LogTrackItem),
        ])
            .then(([statusItems, logItems]) => {
                // The answer for a period that was left in the meantime is dropped.
                if (isCurrent) {
                    const figures = getPeriodFigures(
                        summariseOnline(statusItems, { mode: selectedMode, period: range, dayStartHour }),
                        summariseLog(logItems, { mode: selectedMode, period: range, dayStartHour }),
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
        dayMode,
        setDayMode,
        dayStartHour,
        logSummary,
        onlineSummary,
        onlineTimesSummary,
        previousPeriod: (loadedPeriod && previousByPeriod[loadedPeriod]) || null,
        isLoading,
    };

    useEffect(() => {
        void loadData();
    }, [selectedDate, selectedMode, dayStartHour]); // eslint-disable-line react-hooks/exhaustive-deps

    return <SummaryContext.Provider value={defaultContext}>{children}</SummaryContext.Provider>;
};
