import { DateTime } from 'luxon';
import type { WrappedStats } from '../../services/wrapped.api';
import { Chart, Column, columns, dayGrid, layers, ranking, Row, summary, waves } from './charts';
import type { ThemeName } from './palette';
import {
    MONTHS,
    LONG_MONTHS,
    WEEKDAYS,
    LONG_WEEKDAYS,
    whole,
    short,
    inHours,
    count,
    sum,
    indexOfMost,
    capital,
    describe,
} from './words';

export interface Slide {
    id: string;
    title: string;
    text: string;
    theme: ThemeName;
    chart: Chart;
    /** The figures of the chart in words, for people who cannot see it. */
    description: string;
    /** For what is read from window titles, which can be more than somebody wants to show around. */
    canHide?: boolean;
}

/** Under this many days there is no year to look back on yet. */
export const MIN_DAYS = 14;
const MIN_STREAK = 7;
const MIN_LATE_NIGHTS = 5;
const MIN_LONG_VISITS = 5;
const MIN_RESUMED_SHARE = 0.4;
const MIN_TASK_HOURS = 0.5;
/** The Wrapped day begins at 04:00. */
const FIRST_HOUR = 4;
const MIDNIGHT = 24 * 60;
const EVENING = 18;

const VISIT_LENGTHS = ['3 s', '6 s', '12 s', '24 s', '48 s', '1.6 min', '3 min', '6 min', '13 min', 'longer'];

const percent = (part: number, total: number) => `${Math.round((part / total) * 100)}%`;
const clock = (minutes: number) => {
    const rounded = Math.round(minutes);
    return `${String(Math.floor(rounded / 60) % 24).padStart(2, '0')}:${String(rounded % 60).padStart(2, '0')}`;
};
const quantile = (values: number[], at: number) =>
    [...values].sort((a, b) => a - b)[Math.min(values.length - 1, Math.floor(values.length * at))];

const hourRows = (items: { name: string; hours: number }[]): Row[] =>
    items.map(({ name, hours }) => ({ name, value: hours, label: `${short(hours)} h` }));

interface SlideText {
    id: string;
    title: string;
    text: string;
    theme: ThemeName;
}

const rankingSlide = (slide: SlideText, rows: Row[]): Slide => ({
    ...slide,
    chart: ranking(rows),
    description: describe(rows),
});

const columnSlide = (slide: SlideText, items: Column[], options: Parameters<typeof columns>[1]): Slide => ({
    ...slide,
    chart: columns(items, options),
    description: items
        .filter((item) => item.value > 0)
        .map((item) => item.tip)
        .join('; '),
});

/** A year of figures with the parts that several slides share worked out once. */
function readYear(stats: WrappedStats) {
    const { year, dayHours, daySpans } = stats;
    const dateOf = (day: number) => DateTime.utc(year, 1, 1).plus({ days: day }).setLocale('en-GB');
    const used = dayHours.flatMap((hours, day) => (hours > 0 ? [{ day, hours, date: dateOf(day) }] : []));
    const spans = daySpans.flatMap((span, day) => (span ? [{ day, start: span[0], end: span[1] }] : []));
    // From the first recorded day to the last: neither the months before Tockler was installed nor the rest of a
    // running year are quiet times.
    const firstDay = used[0]?.day ?? 0;
    const lastDay = used[used.length - 1]?.day ?? 0;
    const firstWeek = Math.floor(firstDay / 7);
    const weeks = Array.from({ length: Math.floor(lastDay / 7) - firstWeek + 1 }, (_, i) => {
        const start = (firstWeek + i) * 7;
        return { start: dateOf(start), hours: sum(dayHours.slice(start, start + 7)) };
    });
    const months = MONTHS.map((_, month) => month).slice(dateOf(firstDay).month - 1, dateOf(lastDay).month);
    return {
        stats,
        dateOf,
        used,
        spans,
        weeks,
        weekHours: weeks.map((week) => week.hours),
        months,
        monthNames: months
            .map((month) => ({
                at: ((DateTime.utc(year, month + 1, 1).ordinal - 1) / 7 - firstWeek) / Math.max(1, weeks.length - 1),
                text: MONTHS[month],
            }))
            .filter(({ at }) => at >= 0 && at < 0.98),
        total: sum(dayHours),
    };
}

type Year = ReturnType<typeof readYear>;

const longDate = (date: DateTime) => date.toFormat('d MMMM');

function wavesSlide({ stats, weeks, weekHours, monthNames, total }: Year): Slide {
    const biggest = weeks[indexOfMost(weekHours)];
    const tell = (week: number) => `Week of ${longDate(weeks[week].start)}, ${inHours(weekHours[week])}`;
    const soFar = stats.isYearOver ? '' : ' so far';
    return {
        id: 'waves',
        theme: 'violet',
        title: `Your ${stats.year} came in waves.`,
        text: `You used the computer for ${whole(total)} hours${soFar}. The biggest week began on ${longDate(biggest.start)} and held ${whole(biggest.hours)} hours.`,
        chart: waves({
            values: weekHours,
            names: monthNames,
            tip: tell,
        }),
        description: weeks.map((_, week) => tell(week)).join('; '),
    };
}

/** The first longest run of days with time on them. */
export function longestRun(dayHours: number[]): [first: number, last: number] {
    let best: [number, number] = [0, -1];
    let first = 0;
    dayHours.forEach((hours, day) => {
        if (hours <= 0) {
            first = day + 1;
        } else if (day - first > best[1] - best[0]) {
            best = [first, day];
        }
    });
    return best;
}

function daysSlide({ stats, used, dateOf, months }: Year): Slide | null {
    const run = longestRun(stats.dayHours);
    const length = run[1] - run[0] + 1;
    if (length < MIN_STREAK) {
        return null;
    }
    const text = `That was ${longDate(dateOf(run[0]))} to ${longDate(dateOf(run[1]))}. In all, Tockler recorded something on ${whole(used.length)} days.`;
    return {
        id: 'days',
        theme: 'sky',
        title: `You showed up ${length} days in a row.`,
        text,
        chart: dayGrid({
            months: months.map((month) => {
                const first = DateTime.utc(stats.year, month + 1, 1);
                return { name: MONTHS[month], firstDay: first.ordinal - 1, days: first.daysInMonth ?? 31 };
            }),
            isUsed: (day) => stats.dayHours[day] > 0,
            run,
        }),
        description: text,
    };
}

const HALF_HOUR = 30;

function startSlide({ spans }: Year): Slide {
    const starts = spans.map((span) => span.start);
    const middle = quantile(starts, 0.5);
    // A few odd starts would stretch the chart over the whole day.
    const from = Math.floor(quantile(starts, 0.05) / HALF_HOUR);
    const to = Math.max(from + 5, Math.floor(quantile(starts, 0.95) / HALF_HOUR));
    const items = Array.from({ length: to - from + 1 }, (_, i): Column => {
        const begin = (from + i) * HALF_HOUR;
        const days = starts.filter((start) => start >= begin && start < begin + HALF_HOUR).length;
        return {
            name: (from + i) % 2 === 0 ? clock(begin) : '',
            value: days,
            label: whole(days),
            tip: `${clock(begin)} to ${clock(begin + HALF_HOUR)}, ${count(days, 'day')}`,
        };
    });
    return columnSlide(
        {
            id: 'start',
            theme: 'gold',
            title: `Your usual day starts at ${clock(middle)}.`,
            text: `Half of your days started between ${clock(quantile(starts, 0.25))} and ${clock(quantile(starts, 0.75))}. A day here runs from 04:00 to 04:00, so a late evening counts for the day before.`,
        },
        items,
        { picked: Math.floor(middle / HALF_HOUR) - from, showAll: true, narrowStep: 4 },
    );
}

function clockSlide({ stats, total }: Year): Slide {
    const hours = Array.from({ length: 24 }, (_, i) => (i + FIRST_HOUR) % 24);
    const values = hours.map((hour) => stats.clockHours[hour]);
    const picked = indexOfMost(values);
    const evening = sum(values.slice(EVENING - FIRST_HOUR));
    return columnSlide(
        {
            id: 'clock',
            theme: 'rose',
            title: `Your busiest hour starts at ${clock(hours[picked] * 60)}.`,
            text: `It held ${whole(values[picked])} hours over the year. ${percent(evening, total)} of your time came after 18:00.`,
        },
        hours.map((hour, i) => ({
            name: i % 2 === 0 ? String(hour).padStart(2, '0') : '',
            value: values[i],
            label: whole(values[i]),
            tip: `${clock(hour * 60)}, ${inHours(values[i])}`,
        })),
        { picked, narrowStep: 4 },
    );
}

function lateSlide({ spans, dateOf, months }: Year): Slide | null {
    const late = spans.filter((span) => span.end >= MIDNIGHT);
    if (late.length < MIN_LATE_NIGHTS) {
        return null;
    }
    const latest = late.reduce((a, b) => (b.end > a.end ? b : a));
    const nightsIn = months.map((month) => late.filter((span) => dateOf(span.day).month === month + 1).length);
    return columnSlide(
        {
            id: 'late',
            theme: 'plum',
            title: `You went on past midnight on ${count(late.length, 'night')}.`,
            text: `That is ${percent(late.length, spans.length)} of your days. The latest was the night of ${longDate(dateOf(latest.day))}, which ended at ${clock(latest.end)}.`,
        },
        nightsIn.map((nights, i) => ({
            name: MONTHS[months[i]],
            value: nights,
            label: whole(nights),
            tip: `${LONG_MONTHS[months[i]]}, ${count(nights, 'night')}`,
        })),
        { picked: indexOfMost(nightsIn), showAll: true, narrowStep: 2 },
    );
}

function weekdaySlide({ used }: Year): Slide {
    const averages = WEEKDAYS.map((_, weekday) => {
        const hours = used.filter(({ date }) => date.weekday === weekday + 1).map((day) => day.hours);
        return hours.length ? sum(hours) / hours.length : 0;
    });
    const most = indexOfMost(averages);
    const least = averages.indexOf(Math.min(...averages.filter((hours) => hours > 0)));
    return columnSlide(
        {
            id: 'weekday',
            theme: 'teal',
            title: `${LONG_WEEKDAYS[most]}s are your longest days.`,
            text: `You averaged ${inHours(averages[most])} on the ${LONG_WEEKDAYS[most]}s you used the computer, and ${short(averages[least])} on ${LONG_WEEKDAYS[least]}s.`,
        },
        averages.map((hours, weekday) => ({
            name: WEEKDAYS[weekday],
            value: hours,
            label: short(hours),
            tip: `${LONG_WEEKDAYS[weekday]}, ${inHours(hours)}`,
        })),
        { picked: most, showAll: true },
    );
}

function longestDaysSlide({ used }: Year): Slide {
    const longest = [...used].sort((a, b) => b.hours - a.hours).slice(0, 6);
    return rankingSlide(
        {
            id: 'longest',
            theme: 'brick',
            title: `Your longest day was ${longDate(longest[0].date)}.`,
            text: `It was a ${longest[0].date.weekdayLong}, with ${inHours(longest[0].hours)} at the computer.`,
        },
        longest.map(({ date, hours }) => ({
            name: date.toFormat('ccc d MMMM'),
            value: hours,
            label: `${short(hours)} h`,
        })),
    );
}

function appsSlide({ stats }: Year): Slide | null {
    const [top] = stats.apps;
    if (!top || stats.apps.length < 3) {
        return null;
    }
    return rankingSlide(
        {
            id: 'apps',
            theme: 'moss',
            title: `${top.name} was your most used app.`,
            text: `It had ${inHours(top.hours)}, or ${percent(top.hours, stats.appHours)} of your app time. You used ${whole(stats.appCount)} different apps.`,
        },
        hourRows(stats.apps.slice(0, 8)),
    );
}

function turnsSlide({ stats, months }: Year): Slide | null {
    const top = stats.apps.slice(0, 3);
    if (top.length < 3 || months.length < 3) {
        return null;
    }
    const leaders = months
        .filter((month) => stats.apps.some((app) => app.monthHours[month] > 0))
        .map((month) => stats.apps.reduce((a, b) => (b.monthHours[month] > a.monthHours[month] ? b : a)).name);
    const wins = [...new Set(leaders)]
        .map((name) => ({ name, months: leaders.filter((leader) => leader === name).length }))
        .sort((a, b) => b.months - a.months);
    const tell = (month: number) =>
        `${LONG_MONTHS[month]}, ${top.map((app) => `${app.name} ${short(app.monthHours[month])} h`).join(', ')}`;
    return {
        id: 'turns',
        theme: 'sky',
        title: wins.length > 1 ? 'Your top apps took turns.' : `${wins[0].name} led every month.`,
        text:
            wins.length > 1
                ? `${wins[0].name} came first in ${count(wins[0].months, 'month')} and ${wins[1].name} in ${whole(wins[1].months)}. These are your three most used apps.`
                : 'These are your three most used apps, month by month.',
        chart: layers(
            top.map((app) => ({ name: app.name, values: months.map((month) => app.monthHours[month]) })),
            months.map((month, i) => ({ at: (i / (months.length - 1)) * 0.96, text: MONTHS[month] })),
            (i) => tell(months[i]),
        ),
        description: months.map(tell).join('; '),
    };
}

function visitsSlide({ stats }: Year): Slide | null {
    const visits = sum(stats.visitCounts);
    if (visits < 100) {
        return null;
    }
    return columnSlide(
        {
            id: 'visits',
            theme: 'gold',
            title: `Half your visits to an app are over in ${count(stats.medianVisitSeconds, 'second')}.`,
            text: `You looked at an app ${whole(visits)} times, and stayed for 25 minutes or more ${stats.visitsOver25Minutes === 1 ? 'once' : `${whole(stats.visitsOver25Minutes)} times`}. Each column counts the visits up to that length.`,
        },
        stats.visitCounts.map((value, i) => ({
            name: VISIT_LENGTHS[i] ?? '',
            value,
            label: whole(value),
            tip: `${i === stats.visitCounts.length - 1 ? 'Longer than 13 min' : `Up to ${VISIT_LENGTHS[i]}`}, ${count(value, 'visit')}`,
        })),
        { picked: indexOfMost(stats.visitCounts), showAll: true, narrowStep: 3 },
    );
}

function hopsSlide({ stats }: Year): Slide | null {
    const [top] = stats.hops;
    if (!top || stats.hops.length < 3) {
        return null;
    }
    return rankingSlide(
        {
            id: 'hops',
            theme: 'plum',
            title: `You moved between ${top.apps[0]} and ${top.apps[1]} ${count(top.count, 'time')}.`,
            text: 'No other two apps came close together as often. Moves in both directions count.',
        },
        stats.hops.map(({ apps, count: moves }) => ({
            name: `${apps[0]}, ${apps[1]}`,
            value: moves,
            label: whole(moves),
        })),
    );
}

function switchingSlide({ stats, months }: Year): Slide | null {
    const known = stats.switchesPerHour.flatMap((value, month) => (value === null ? [] : [{ month, value }]));
    if (known.length < 3) {
        return null;
    }
    const most = known.reduce((a, b) => (b.value > a.value ? b : a));
    const least = known.reduce((a, b) => (b.value < a.value ? b : a));
    return columnSlide(
        {
            id: 'switching',
            theme: 'teal',
            title: `${LONG_MONTHS[most.month]} was your most restless month.`,
            text: `You switched apps ${whole(most.value)} times an hour. ${LONG_MONTHS[least.month]} was the calmest, with ${whole(least.value)}.`,
        },
        months
            .map((month) => ({ month, value: stats.switchesPerHour[month] }))
            .map(({ month, value }) => ({
                name: MONTHS[month],
                value: value ?? 0,
                label: value === null ? '' : whole(value),
                tip:
                    value === null
                        ? `${LONG_MONTHS[month]}, too little to say`
                        : `${LONG_MONTHS[month]}, ${whole(value)} an hour`,
            })),
        { picked: months.indexOf(most.month), showAll: true, narrowStep: 2 },
    );
}

function focusSlide({ stats }: Year): Slide | null {
    const apps = stats.apps.filter((app) => app.longVisits > 0).sort((a, b) => b.longVisits - a.longVisits);
    if (apps.length < 2 || apps[0].longVisits < MIN_LONG_VISITS) {
        return null;
    }
    return rankingSlide(
        {
            id: 'focus',
            theme: 'brick',
            title: `${apps[0].name} is where you stay put.`,
            text: `You spent ten minutes or more in it without leaving ${count(apps[0].longVisits, 'time')}.`,
        },
        apps.slice(0, 7).map((app) => ({ name: app.name, value: app.longVisits, label: whole(app.longVisits) })),
    );
}

function newAppsSlide({ stats }: Year): Slide | null {
    const [top] = stats.newApps;
    if (!top) {
        return null;
    }
    const others = stats.newApps.length > 1 ? ' These are the new apps that got an hour or more.' : '';
    return rankingSlide(
        {
            id: 'new',
            theme: 'rose',
            title: `${top.name} was new this year.`,
            text: `Tockler had not seen it before ${stats.year}, and it got ${inHours(top.hours)}.${others}`,
        },
        hourRows(stats.newApps),
    );
}

function resumedSlide({ stats }: Year): Slide | null {
    const { days, of } = stats.resumed;
    if (of < MIN_DAYS || days / of < MIN_RESUMED_SHARE) {
        return null;
    }
    return rankingSlide(
        {
            id: 'resumed',
            theme: 'sky',
            title: 'You start the day where you stopped.',
            text: `On ${percent(days, of)} of days your first app was the last one from the day before.`,
        },
        [
            { name: 'The same app', value: days, label: count(days, 'day') },
            { name: 'Another app', value: of - days, label: count(of - days, 'day') },
        ],
    );
}

function tasksSlide({ stats }: Year): Slide | null {
    const tasks = stats.tasks.filter((task) => task.hours >= MIN_TASK_HOURS);
    const [top] = tasks;
    if (!top || tasks.length < 2) {
        return null;
    }
    return rankingSlide(
        {
            id: 'tasks',
            theme: 'moss',
            title: `${capital(top.name)} was your biggest task.`,
            text: `You logged ${inHours(top.hours)} to it.`,
        },
        hourRows(tasks),
    );
}

function yearsSlide({ stats }: Year): Slide | null {
    const { years, year } = stats;
    if (years.length < 2) {
        return null;
    }
    const hours = years.map((item) => item.hours);
    const picked = years.findIndex((item) => item.year === year);
    const rank = hours.filter((value) => value > hours[picked]).length;
    const biggest = years[indexOfMost(hours)];
    const place =
        rank === 0 ? `${year} is the biggest of them` : `The biggest was ${biggest.year}, with ${whole(biggest.hours)}`;
    return columnSlide(
        {
            id: 'years',
            theme: 'gold',
            title: `Tockler has counted ${whole(sum(hours))} hours since ${years[0].year}.`,
            text: `That is ${whole(sum(hours) / 24)} full days. ${place}.${stats.isYearOver ? '' : ` ${year} is not over yet.`}`,
        },
        years.map((item) => ({
            name: String(item.year),
            value: item.hours,
            label: whole(item.hours),
            tip: `${item.year}, ${inHours(item.hours)}`,
        })),
        { picked, showAll: true },
    );
}

function endSlide({ stats, weekHours, total, used }: Year): Slide {
    const figures = [
        { value: whole(total), name: 'hours at the computer' },
        { value: whole(used.length), name: 'days' },
        { value: whole(stats.appCount), name: 'apps' },
        ...(stats.apps[0] ? [{ value: stats.apps[0].name, name: 'most used' }] : []),
    ];
    return {
        id: 'end',
        theme: 'violet',
        title: stats.isYearOver ? `That was your ${stats.year}.` : `That is your ${stats.year} so far.`,
        text: 'All of this was worked out on this computer. Nothing was sent anywhere.',
        chart: summary(figures, weekHours),
        description: figures.map(({ value, name }) => `${value} ${name}`).join(', '),
    };
}

/** The slides a year has enough in it for, with `patterns` before the closing ones. Empty when too little was recorded. */
export function buildSlides(stats: WrappedStats, patterns: Slide[] = []): Slide[] {
    const year = readYear(stats);
    if (year.used.length < MIN_DAYS) {
        return [];
    }
    return [
        wavesSlide(year),
        daysSlide(year),
        startSlide(year),
        clockSlide(year),
        lateSlide(year),
        weekdaySlide(year),
        longestDaysSlide(year),
        appsSlide(year),
        turnsSlide(year),
        hopsSlide(year),
        visitsSlide(year),
        switchingSlide(year),
        focusSlide(year),
        newAppsSlide(year),
        resumedSlide(year),
        tasksSlide(year),
        ...patterns,
        yearsSlide(year),
        endSlide(year),
    ].filter((slide) => slide !== null);
}
