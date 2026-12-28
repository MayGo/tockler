/** What the Wrapped page is told about a year. Holds app and task names, never window titles or URLs. */
export interface WrappedStats {
    year: number;
    /** False while the year is still running. */
    isYearOver: boolean;
    /** Online hours per day, 1 January first. A day runs from 04:00 to 04:00, so a late evening stays in one piece. */
    dayHours: number[];
    /** When each day began and ended, in minutes after its midnight (25:30 is 1530), or null for a day without time. */
    daySpans: ([start: number, end: number] | null)[];
    /** Online hours per hour of the clock, midnight first. */
    clockHours: number[];
    /** Online hours of every year with any, oldest first, this year last. */
    years: { year: number; hours: number }[];
    /** Hours in all apps together, and how many there were. */
    appHours: number;
    appCount: number;
    /** The most used apps, longest first. */
    apps: WrappedApp[];
    /** How many visits lasted up to 3 s, 6 s, 12 s and so on, doubling. The last count holds all longer ones. */
    visitCounts: number[];
    medianVisitSeconds: number;
    visitsOver25Minutes: number;
    /** The pairs of apps moved between most, in either direction. */
    hops: { apps: [string, string]; count: number }[];
    /** Moves from one app to another per hour of use, January first. Null for a month with too little use. */
    switchesPerHour: (number | null)[];
    /** Apps first seen this year. Empty when nothing was recorded before it. */
    newApps: { name: string; hours: number }[];
    /** How many days began in the app the day before ended in. */
    resumed: { days: number; of: number };
    tasks: { name: string; hours: number }[];
}

export interface WrappedApp {
    name: string;
    hours: number;
    visits: number;
    /** Unbroken visits of ten minutes or more. */
    longVisits: number;
    /** Hours per month, January first. */
    monthHours: number[];
}

export interface Span {
    beginDate: number;
    endDate: number;
}

export interface NamedSpan extends Span {
    app: string;
}
