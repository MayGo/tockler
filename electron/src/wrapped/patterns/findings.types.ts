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
export type FindingKind = Finding['kind'];
/** Without the id, which follows from the rest. */
export type FoundPattern = Finding extends infer F ? (F extends Finding ? Omit<F, 'id'> : never) : never;
