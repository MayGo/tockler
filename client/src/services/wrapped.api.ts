import { ElectronEventEmitter } from './ElectronEventEmitter';

/** The figures of one year. The main process works them out; see `electron/src/wrapped/wrapped.types.ts`. */
export interface WrappedStats {
    year: number;
    isYearOver: boolean;
    /** Online hours per day, 1 January first. A day runs from 04:00 to 04:00. */
    dayHours: number[];
    /** Begin and end of each day in minutes after its midnight (25:30 is 1530), or null for a day without time. */
    daySpans: ([start: number, end: number] | null)[];
    clockHours: number[];
    years: { year: number; hours: number }[];
    appHours: number;
    appCount: number;
    apps: WrappedApp[];
    /** Visits that lasted up to 3 s, 6 s, 12 s and so on, doubling. The last count holds all longer ones. */
    visitCounts: number[];
    medianVisitSeconds: number;
    visitsOver25Minutes: number;
    hops: { apps: [string, string]; count: number }[];
    /** Null for a month with too little use to say. */
    switchesPerHour: (number | null)[];
    newApps: { name: string; hours: number }[];
    resumed: { days: number; of: number };
    tasks: { name: string; hours: number }[];
}

export interface WrappedApp {
    name: string;
    hours: number;
    visits: number;
    /** Unbroken visits of ten minutes or more. */
    longVisits: number;
    monthHours: number[];
}

/** The types from here on are those of `electron/src/wrapped/patterns/findings.types.ts`. */

/** What a finding can be about. Sites, searches and projects are read from window titles, so only when asked for. */
export type ThingKind = 'app' | 'task' | 'site' | 'search' | 'project';

export interface ThingName {
    kind: ThingKind;
    name: string;
}

/** Hours per calendar month, `month` written as 2025-03. Months without use are there too, with 0. */
export type MonthHours = { month: string; hours: number }[];

/** Something found in the history that chance does not explain. Dates are written as 2025-03-21. */
export type Finding = { id: string } & (
    | { kind: 'took-over'; from: ThingName; to: ThingName; date: string; fromMonths: MonthHours; toMonths: MonthHours }
    | { kind: 'stopped'; thing: ThingName; first: string; last: string; days: number; months: MonthHours }
    | { kind: 'came-back'; thing: ThingName; left: string; returned: string; months: MonthHours }
    | { kind: 'phase'; thing: ThingName; from: string; to: string; hours: number; share: number; months: MonthHours }
    /** `on` holds weekdays, 1 for Monday. `counts` starts with Monday. */
    | { kind: 'weekday'; thing: ThingName; on: number[]; hits: number; days: number; counts: number[] }
    /** `counts` holds the days by the hour the thing was mostly used in, midnight first. `to` is not included. */
    | { kind: 'hour'; thing: ThingName; from: number; to: number; hits: number; days: number; counts: number[] }
    | { kind: 'together'; things: [ThingName, ThingName]; both: number; days: [number, number] }
    /** `month` is 1 for January. `years` holds the years it was used most in that month. */
    | { kind: 'season'; thing: ThingName; month: number; years: number[]; ofYears: number; monthDays: number[] }
    | { kind: 'changed'; thing: ThingName; before: number; after: number; months: MonthHours }
    | { kind: 'one-day'; thing: ThingName; date: string; hours: number; share: number; others: DayHours[] }
    | {
          kind: 'looked-up';
          thing: ThingName;
          searched: string;
          opened: string;
          searches: { month: string; days: number }[];
          use: MonthHours;
      }
    | { kind: 'searches'; searches: { name: string; days: number }[] }
    | { kind: 'spellings'; of: ThingKind; names: { name: string; days: number }[] }
);

export type DayHours = { date: string; hours: number };

export const getWrapped = (year: number) => ElectronEventEmitter.emitOrThrow<WrappedStats>('getWrapped', { year });

/** What stands out in a year. Window titles are read for it only `withTitles`. */
export const getWrappedPatterns = (year: number, withTitles: boolean) =>
    ElectronEventEmitter.emitOrThrow<Finding[]>('getWrappedPatterns', { year, withTitles });
