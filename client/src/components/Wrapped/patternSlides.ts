import { DateTime } from 'luxon';
import type { Finding, MonthHours, ThingName } from '../../services/wrapped.api';
import { Chart, columns, layers, ranking, Row, waves } from './charts';
import type { ThemeName } from './palette';
import type { Slide } from './slides';
import {
    count,
    describe,
    indexOfMost,
    inHours,
    LONG_MONTHS,
    LONG_WEEKDAYS,
    MONTHS,
    short,
    sum,
    WEEKDAYS,
    whole,
} from './words';

type FindingOf<K extends Finding['kind']> = Extract<Finding, { kind: K }>;
type Content = Omit<Slide, 'id' | 'theme'>;

const THEME_OF: Record<Finding['kind'], ThemeName> = {
    'took-over': 'teal',
    'looked-up': 'violet',
    weekday: 'gold',
    hour: 'plum',
    season: 'moss',
    phase: 'brick',
    'came-back': 'sky',
    together: 'rose',
    stopped: 'plum',
    changed: 'teal',
    'one-day': 'gold',
    searches: 'sky',
    spellings: 'rose',
};

const MAX_TITLE_NAME = 34;
/** With more months than this the axis names one in three, and with more than that only years. */
const MAX_NAMED_MONTHS = 14;
const MAX_NAMED_QUARTERS = 40;

const nameOf = ({ name }: Pick<ThingName, 'name'>) =>
    name.length > MAX_TITLE_NAME ? `${name.slice(0, MAX_TITLE_NAME - 1).trimEnd()}…` : name;
const percent = (share: number) => (share < 0.01 ? 'under 1%' : `${Math.round(share * 100)}%`);
const clock = (at: number) => `${String(at).padStart(2, '0')}:00`;
const listed = (items: (string | number)[]) =>
    items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}` : String(items[0]);

const against = (values: number[]) => values.map((value) => value / Math.max(...values, Number.EPSILON));

const day = (date: string) => DateTime.fromISO(date, { zone: 'utc' }).setLocale('en-GB');
const longDay = (date: string) => day(date).toFormat('d MMMM yyyy');
const longMonth = (month: string) => day(month).toFormat('LLLL yyyy');

function axisOf(months: { month: string }[]) {
    const last = Math.max(1, months.length - 1);
    const step = months.length <= MAX_NAMED_MONTHS ? 1 : months.length <= MAX_NAMED_QUARTERS ? 3 : 12;
    return months.flatMap(({ month: date }, i) => {
        const at = i / last;
        const [year, month] = date.split('-').map(Number);
        const isYear = step > 1 && month === 1;
        return at < 0.97 && (month - 1) % step === 0 ? [{ at, text: isYear ? String(year) : MONTHS[month - 1] }] : [];
    });
}

const tellMonth = ({ month, hours }: MonthHours[number]) => `${longMonth(month)}, ${inHours(hours)}`;
const tellUsed = (months: MonthHours) =>
    months
        .filter(({ hours }) => hours > 0)
        .map(tellMonth)
        .join('; ');

const hoursOverTime = (months: MonthHours): Pick<Content, 'chart' | 'description'> => ({
    chart: waves({
        values: months.map(({ hours }) => hours),
        names: axisOf(months),
        tip: (i) => tellMonth(months[i]),
    }),
    description: tellUsed(months),
});

const inRows = (rows: Row[]): Pick<Content, 'chart' | 'description'> => ({
    chart: ranking(rows),
    description: describe(rows),
});

function inColumns(items: { name: string; long: string; days: number }[], picked: number, narrowStep = 1) {
    const chart: Chart = columns(
        items.map(({ name, long, days }) => ({
            name,
            value: days,
            label: whole(days),
            tip: `${long}, ${count(days, 'day')}`,
        })),
        { picked, showAll: true, narrowStep },
    );
    const used = items.filter(({ days }) => days > 0);
    return { chart, description: used.map(({ long, days }) => `${long}, ${count(days, 'day')}`).join('; ') };
}

function tookOver({ from, to, date, fromMonths, toMonths }: FindingOf<'took-over'>): Content {
    const tell = (i: number) =>
        `${longMonth(fromMonths[i].month)}, ${nameOf(from)} ${short(fromMonths[i].hours)} h, ${nameOf(to)} ${short(toMonths[i].hours)} h`;
    return {
        title: `${nameOf(to)} took over from ${nameOf(from)}.`,
        text: `The change came around ${longDay(date)}. You used the two in much the same way, among the same other apps.`,
        chart: layers(
            [
                { name: from.name, values: fromMonths.map(({ hours }) => hours) },
                { name: to.name, values: toMonths.map(({ hours }) => hours) },
            ],
            axisOf(fromMonths),
            tell,
        ),
        description: fromMonths.map((_, i) => tell(i)).join('; '),
    };
}

function lookedUp({ thing, searched, opened, searches, use }: FindingOf<'looked-up'>): Content {
    const days = Math.round(day(opened).diff(day(searched), 'days').days);
    const ahead = days >= 60 ? count(Math.round(days / 30.44), 'month') : count(days, 'day');
    // Days of searching and hours of use have no scale in common, so each is drawn against its own highest month.
    const tell = (i: number) =>
        `${longMonth(use[i].month)}, searched on ${count(searches[i].days, 'day')}, used ${inHours(use[i].hours)}`;
    return {
        title: `You looked up ${nameOf(thing)} ${ahead} before you used it.`,
        text: `The first search was on ${longDay(searched)}. You first used it on ${longDay(opened)}.`,
        chart: layers(
            [
                { name: 'Searches', values: against(searches.map((month) => month.days)) },
                { name: 'Use', values: against(use.map(({ hours }) => hours)) },
            ],
            axisOf(use),
            tell,
        ),
        description: use.map((_, i) => tell(i)).join('; '),
    };
}

function weekday({ thing, on, hits, days, counts }: FindingOf<'weekday'>, year: number): Content {
    const isWeekend = on.length > 1;
    const name = isWeekend ? 'weekend' : LONG_WEEKDAYS[on[0] - 1];
    const when = isWeekend ? 'at the weekend' : `on a ${name}`;
    return {
        title: isWeekend ? `${nameOf(thing)} is for the weekend.` : `${name} is ${nameOf(thing)} day.`,
        text: `You used it on ${count(days, 'day')} in ${year}, and ${whole(hits)} of them fell ${when}.`,
        ...inColumns(
            counts.map((value, i) => ({ name: WEEKDAYS[i], long: LONG_WEEKDAYS[i], days: value })),
            indexOfMost(counts),
        ),
    };
}

const PART_NAMES = new Map([
    [4, 'an early-morning'],
    [11, 'a lunchtime'],
    [18, 'an evening'],
    [21, 'a late-night'],
]);
const FIRST_HOUR = 4;

function hour({ thing, from, to, hits, days, counts }: FindingOf<'hour'>, year: number): Content {
    const most = indexOfMost(counts);
    const isOneHour = counts[most] * 2 >= days;
    const hours = counts.map((_, i) => (i + FIRST_HOUR) % 24);
    return {
        title: isOneHour
            ? `${nameOf(thing)} belongs to ${clock(most)}.`
            : `${nameOf(thing)} is ${PART_NAMES.get(from) ?? 'a regular'} habit.`,
        text: `You used it on ${count(days, 'day')} in ${year}. On ${whole(hits)} of them it had most of its time between ${clock(from)} and ${clock(to)}.`,
        ...inColumns(
            hours.map((at, i) => ({
                name: i % 2 === 0 ? String(at).padStart(2, '0') : '',
                long: clock(at),
                days: counts[at],
            })),
            hours.indexOf(most),
            4,
        ),
    };
}

function together({ things, both, days }: FindingOf<'together'>): Content {
    const [a, b] = things.map(nameOf);
    const rows = [
        { name: 'Both', value: both, label: count(both, 'day') },
        { name: `Only ${a}`, value: days[0] - both, label: count(days[0] - both, 'day') },
        { name: `Only ${b}`, value: days[1] - both, label: count(days[1] - both, 'day') },
    ];
    return {
        title: `${a} and ${b} go together.`,
        text: 'You used both on the same day far more often than chance would have it.',
        ...inRows(rows),
    };
}

function season({ thing, month, years, ofYears, monthDays }: FindingOf<'season'>): Content {
    const name = LONG_MONTHS[month - 1];
    return {
        title:
            years.length === ofYears
                ? `Every ${name} brings back ${nameOf(thing)}.`
                : `${name} is ${nameOf(thing)} time.`,
        text: `${name} was your top month for it in ${listed(years)}. The columns add up the days of all years.`,
        ...inColumns(
            monthDays.map((days, i) => ({ name: MONTHS[i], long: LONG_MONTHS[i], days })),
            month - 1,
            2,
        ),
    };
}

function changed({ thing, before, after, months }: FindingOf<'changed'>): Content {
    return {
        title: `${nameOf(thing)} went from ${percent(before)} to ${percent(after)} of your time.`,
        text: `That is ${after > before ? 'up' : 'down'} from the year before. These are the hours of both years.`,
        ...hoursOverTime(months),
    };
}

function oneDay({ thing, date, hours, share, others }: FindingOf<'one-day'>): Content {
    const rows = [
        { name: day(date).toFormat('d MMM yyyy'), hours },
        ...(others.length
            ? others.map((other) => ({ name: day(other.date).toFormat('d MMM yyyy'), hours: other.hours }))
            : [{ name: 'All other days', hours: 0 }]),
    ];
    return {
        title: `${day(date).toFormat('d MMMM')} belonged to ${nameOf(thing)}.`,
        text: `It took ${inHours(hours)}, or ${percent(share)} of that day. You have hardly used it on any other.`,
        ...inRows(rows.map((row) => ({ name: row.name, value: row.hours, label: `${short(row.hours)} h` }))),
    };
}

function contentOf(finding: Finding, year: number): Content {
    switch (finding.kind) {
        case 'took-over':
            return tookOver(finding);
        case 'looked-up':
            return lookedUp(finding);
        case 'weekday':
            return weekday(finding, year);
        case 'hour':
            return hour(finding, year);
        case 'together':
            return together(finding);
        case 'season':
            return season(finding);
        case 'changed':
            return changed(finding);
        case 'one-day':
            return oneDay(finding);
        case 'stopped':
            return {
                title: `${nameOf(finding.thing)} went quiet.`,
                text: `You used it on ${count(finding.days, 'day')} from ${longMonth(finding.first)} on. Since ${longDay(finding.last)} you have hardly opened it.`,
                ...hoursOverTime(finding.months),
            };
        case 'came-back': {
            const away = Math.round(day(finding.returned).diff(day(finding.left), 'days').days);
            return {
                title: `${nameOf(finding.thing)} came back.`,
                text: `You left it on ${longDay(finding.left)} and picked it up again on ${longDay(finding.returned)}, ${count(away, 'day')} later.`,
                ...hoursOverTime(finding.months),
            };
        }
        case 'phase':
            return {
                title: `You went through a phase of ${nameOf(finding.thing)}.`,
                text: `${percent(finding.share)} of all the time you ever gave it falls between ${longDay(finding.from)} and ${longDay(finding.to)}. That was ${inHours(finding.hours)}.`,
                ...hoursOverTime(finding.months),
            };
        case 'searches': {
            const rows = finding.searches.map(({ name, days }) => ({ name, value: days, label: count(days, 'day') }));
            return {
                title: 'Some things you searched for again and again.',
                text: `These are the searches you made on the most days in ${year}.`,
                ...inRows(rows),
            };
        }
        case 'spellings': {
            const rows = finding.names.map(({ name, days }) => ({ name, value: days, label: count(days, 'day') }));
            const verb = finding.of === 'task' ? 'have a task' : 'searched for';
            return {
                title: `You ${verb} “${nameOf(finding.names[0])}” in ${whole(rows.length)} spellings.`,
                text: `The odd ones add up to ${count(sum(rows.slice(1).map((row) => row.value)), 'day')}.${finding.of === 'task' ? ' Reports count each spelling as a task of its own.' : ''}`,
                ...inRows(rows),
            };
        }
        default: {
            const _exhaustive: never = finding;
            return _exhaustive;
        }
    }
}

const isNamedOnly = ({ kind }: ThingName) => kind === 'app' || kind === 'task';

/** Whether window titles were read for it. */
function isFromTitles(finding: Finding) {
    switch (finding.kind) {
        case 'searches':
        case 'looked-up':
            return true;
        case 'spellings':
            return finding.of !== 'task';
        case 'together':
            return !finding.things.every(isNamedOnly);
        case 'took-over':
            return !isNamedOnly(finding.from) || !isNamedOnly(finding.to);
        default:
            return !isNamedOnly(finding.thing);
    }
}

/** A slide for each thing that stands out, in the order given. */
export const buildPatternSlides = (findings: Finding[], year: number): Slide[] =>
    findings.map((finding) => ({
        id: finding.id,
        theme: THEME_OF[finding.kind],
        canHide: isFromTitles(finding),
        ...contentOf(finding, year),
    }));
