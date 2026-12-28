import {
    Candidate,
    Detector,
    findChanges,
    findComebacks,
    findHours,
    findLookedUp,
    findOneDays,
    findPairs,
    findPhases,
    findSearches,
    findSeasons,
    findSpellings,
    findStops,
    findTakeovers,
    findWeekdays,
    searchOf,
} from './detectors';
import type { Finding, FindingKind } from './findings.types';
import type { History } from './history';

/** How good a story each kind makes when all else is equal. */
const INTEREST: Record<FindingKind, number> = {
    'took-over': 1.3,
    'looked-up': 1.3,
    weekday: 1.1,
    season: 1.2,
    phase: 1.05,
    'came-back': 1.05,
    hour: 1,
    together: 0.95,
    'one-day': 0.9,
    searches: 0.9,
    stopped: 0.85,
    spellings: 0.8,
    changed: 0.75,
};
const DETECTORS: Detector[] = [
    findTakeovers,
    findLookedUp,
    findWeekdays,
    findHours,
    findPairs,
    findComebacks,
    findPhases,
    findSeasons,
    findStops,
    findChanges,
    findOneDays,
    findSearches,
    findSpellings,
];

/** One in a hundred, after correction for the number of places searched. */
const MIN_SURPRISE = 2;
const SURE = 10;
const MIN_DAYS = 14;
const MAX_FINDINGS = 10;
const MAX_OF_KIND = 2;
/** Projects start and stop all the time, and would crowd out the rest. */
const MAX_PROJECTS = 3;

const scoreOf = ({ pattern, surprise, hours }: Candidate) => {
    const sureness = surprise === null ? 0.5 : Math.min(surprise, SURE) / SURE;
    const weight = Math.min(1, Math.log10(1 + hours) / 2);
    return INTEREST[pattern.kind] * (0.4 + 0.3 * sureness + 0.3 * weight);
};

/** "project:tockler" and "site:MayGo/tockler" are about the same thing. */
const plainName = (key: string) =>
    key
        .slice(key.indexOf(':') + 1)
        .replace(/^.*\//, '')
        .toLocaleLowerCase();

/** What stands out in a year, the best first. The history must end where the year does. */
export function findPatterns(history: History, year: number): Finding[] {
    const search = searchOf(history, year);
    if (search.days.length < MIN_DAYS) {
        return [];
    }
    const candidates = DETECTORS.flatMap((detect) => detect(search))
        .filter(({ surprise }) => surprise === null || surprise >= MIN_SURPRISE)
        .map((candidate) => ({ ...candidate, score: scoreOf(candidate) }))
        .sort((a, b) => b.score - a.score);

    const told = new Set<string>();
    const kinds = new Map<FindingKind, number>();
    const findings: Finding[] = [];
    let projectsTold = 0;
    for (const { pattern, keys } of candidates) {
        const projects = keys.filter((key) => key.startsWith('project:')).length;
        // One project can be an app's project, a site and a task, which makes one story.
        const names = keys.map((key) => (/^(app|task|site|project):/.test(key) ? plainName(key) : key));
        const ofKind = kinds.get(pattern.kind) ?? 0;
        if (projects + projectsTold > MAX_PROJECTS) {
            continue;
        }
        if (findings.length < MAX_FINDINGS && ofKind < MAX_OF_KIND && names.every((name) => !told.has(name))) {
            names.forEach((name) => told.add(name));
            projectsTold += projects;
            kinds.set(pattern.kind, ofKind + 1);
            findings.push({ id: [pattern.kind, ...keys].join('/'), ...pattern });
        }
    }
    return findings;
}
