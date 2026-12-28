import { DAY_START_HOUR, wrappedDate } from '../wrappedDay';
import type { NamedSpan } from '../wrapped.types';
import type { ThingKind } from './findings.types';
import { readTitle } from './readTitle';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** Less than this in a day is a glance on the way to something else. */
const MIN_USE: Record<ThingKind, number> = {
    app: MINUTE / 2,
    task: 1,
    site: MINUTE / 6,
    project: MINUTE / 2,
    search: 1,
};
const HOP_GAP = 5_000;
/** A title that ends in the same words on this many different pages ends in the name of a site. */
const MIN_PAGES = 8;

/** Days are counted from 1 January 1970, and begin at 04:00 local time. */
export type DayNumber = number;

export interface DayUse {
    time: number;
    /** The hour of the clock it was used in most. */
    hour: number;
}

export interface Thing {
    /** The same for all names it was recorded under. */
    key: string;
    kind: ThingKind;
    name: string;
    /** In order. */
    days: DayNumber[];
    use: Map<DayNumber, DayUse>;
    time: number;
    /** How often each other thing of its kind came right before or after it. */
    neighbours: Map<string, number>;
}

export interface History {
    /** The days the computer was used, in order, with the time on them. */
    days: DayNumber[];
    dayTime: Map<DayNumber, number>;
    things: Thing[];
}

export interface TitledSpan extends NamedSpan {
    title?: string | null;
}

export const dayNumber = (date: Date): DayNumber => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY;
export const dateOfDay = (day: DayNumber) => new Date(day * DAY);
/** 1 for Monday. */
export const weekdayOf = (day: DayNumber) => ((day + 3) % 7) + 1;

/** Other names one and the same app was recorded under. */
const SAME_APP = new Map([
    ['code', 'visualstudiocode'],
    ['chrome', 'googlechrome'],
    ['msedge', 'microsoftedge'],
    ['winword', 'microsoftword'],
    ['word', 'microsoftword'],
    ['excel', 'microsoftexcel'],
    ['powerpnt', 'microsoftpowerpoint'],
    ['iterm2', 'iterm'],
    ['zoomus', 'zoom'],
]);

const cleanApp = (name: string) =>
    name
        .replace(/\.(app|exe)$/i, '')
        .replace(/\s*[([](nightly|alpha|beta|canary|dev|preview|insiders)[)\]]$/i, '')
        .trim();

export function keyOf(kind: ThingKind, name: string) {
    if (kind !== 'app') {
        // Task names keep their spelling: two spellings of one name is something to find.
        return kind === 'task' ? name.trim() : name.toLocaleLowerCase();
    }
    const key = name.toLocaleLowerCase().replace(/[\s._-]/g, '');
    return SAME_APP.get(key) ?? key;
}

interface Draft {
    kind: ThingKind;
    names: Map<string, number>;
    /** Time per hour of the clock, day by day. */
    use: Map<DayNumber, Map<number, number>>;
    pages: Set<string>;
    neighbours: Map<string, number>;
}

/** Takes the spans of a history in order and in as many parts as is handy, then says what was used on which days. */
export class HistoryBuilder {
    private readonly drafts = new Map<string, Draft>();
    private readonly appNames = new Map<string, string>();
    private readonly keys = new Map<string, { key: string; name: string }>();
    private readonly dayTime = new Map<DayNumber, number>();
    private day = { from: 0, to: 0, number: 0 };
    private previous: { key: string; end: number } | null = null;

    addOnline(beginDate: number, endDate: number) {
        for (let begin = beginDate; begin < endDate;) {
            const { number, to } = this.dayOf(begin);
            const end = Math.min(endDate, to);
            this.dayTime.set(number, (this.dayTime.get(number) ?? 0) + end - begin);
            begin = end;
        }
    }

    addApp({ app, title, beginDate, endDate }: TitledSpan) {
        let name = this.appNames.get(app);
        if (name === undefined) {
            name = cleanApp(app);
            this.appNames.set(app, name);
        }
        const key = this.add('app', name, beginDate, endDate);
        if (this.previous && this.previous.key !== key && beginDate - this.previous.end < HOP_GAP) {
            this.link(key, this.previous.key);
            this.link(this.previous.key, key);
        }
        this.previous = { key, end: endDate };
        const named = title ? readTitle(name, title) : null;
        if (named) {
            this.add(named.kind, named.name, beginDate, endDate, named.page);
        }
    }

    addTask({ app, beginDate, endDate }: NamedSpan) {
        if (app.trim()) {
            this.add('task', app.trim(), beginDate, endDate);
        }
    }

    finish(): History {
        const things: Thing[] = [];
        for (const [key, { kind, names, use, pages, neighbours }] of this.drafts) {
            if (kind === 'site' && pages.size < MIN_PAGES) {
                continue;
            }
            const days = new Map<DayNumber, DayUse>();
            let total = 0;
            for (const [day, hours] of [...use].sort((a, b) => a[0] - b[0])) {
                let time = 0;
                let hour = 0;
                for (const [at, amount] of hours) {
                    time += amount;
                    hour = amount > (hours.get(hour) ?? 0) ? at : hour;
                }
                if (time >= MIN_USE[kind]) {
                    days.set(day, { time, hour });
                    total += time;
                }
            }
            if (days.size) {
                const name = [...names].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
                things.push({ key, kind, name, days: [...days.keys()], use: days, time: total, neighbours });
            }
        }
        return { days: [...this.dayTime.keys()].sort((a, b) => a - b), dayTime: this.dayTime, things };
    }

    private add(kind: ThingKind, name: string, beginDate: number, endDate: number, page?: string) {
        const id = `${kind}:${name}`;
        let known = this.keys.get(id);
        if (!known) {
            known = { key: `${kind}:${keyOf(kind, name)}`, name };
            this.keys.set(id, known);
        }
        const { key } = known;
        let draft = this.drafts.get(key);
        if (!draft) {
            draft = { kind, names: new Map(), use: new Map(), pages: new Set(), neighbours: new Map() };
            this.drafts.set(key, draft);
        }
        draft.names.set(name, (draft.names.get(name) ?? 0) + endDate - beginDate);
        if (page !== undefined && draft.pages.size < MIN_PAGES) {
            draft.pages.add(page);
        }
        for (let begin = beginDate; begin < endDate;) {
            const { number, from, to } = this.dayOf(begin);
            const end = Math.min(endDate, to);
            const hour = Math.floor((begin - from) / (60 * MINUTE) + DAY_START_HOUR) % 24;
            let hours = draft.use.get(number);
            if (!hours) {
                hours = new Map();
                draft.use.set(number, hours);
            }
            hours.set(hour, (hours.get(hour) ?? 0) + end - begin);
            begin = end;
        }
        return key;
    }

    private link(key: string, other: string) {
        const { neighbours } = this.drafts.get(key)!;
        neighbours.set(other, (neighbours.get(other) ?? 0) + 1);
    }

    /** The day a moment falls in. Moments come almost in order, so the last answer is mostly right again. */
    private dayOf(time: number) {
        if (time < this.day.from || time >= this.day.to) {
            const date = wrappedDate(time);
            const [year, month, day] = [date.getFullYear(), date.getMonth(), date.getDate()];
            this.day = {
                from: new Date(year, month, day, DAY_START_HOUR).getTime(),
                to: new Date(year, month, day + 1, DAY_START_HOUR).getTime(),
                number: dayNumber(date),
            };
        }
        return this.day;
    }
}
