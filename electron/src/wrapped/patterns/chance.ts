/** How unlikely something is, as the number of zeros in front: 3 is one in a thousand. */
export type Surprise = number;

const LN10 = Math.log(10);
const logFactorials = [0];

function logFactorial(n: number) {
    for (let i = logFactorials.length; i <= n; i++) {
        logFactorials.push(logFactorials[i - 1]! + Math.log(i));
    }
    return logFactorials[n]!;
}

/** The surprise of `hits` or more out of `tries`, where each has the chance `chance`. */
export function surpriseOfAtLeast(hits: number, tries: number, chance: number): Surprise {
    if (hits <= 0 || chance >= 1) {
        return 0;
    }
    if (chance <= 0) {
        return Infinity;
    }
    const logs: number[] = [];
    for (let k = hits; k <= tries; k++) {
        const ways = logFactorial(tries) - logFactorial(k) - logFactorial(tries - k);
        logs.push(ways + k * Math.log(chance) + (tries - k) * Math.log1p(-chance));
    }
    const most = logs.reduce((a, b) => Math.max(a, b), -Infinity);
    const sum = logs.reduce((total, log) => total + Math.exp(log - most), 0);
    return Math.max(0, -(most + Math.log(sum)) / LN10);
}

/** The surprise of a stretch of `length` without something that used to come at `rate`. */
export const surpriseOfGap = (rate: number, length: number): Surprise =>
    rate >= 1 ? Infinity : (-length * Math.log1p(-rate)) / LN10;

/** The surprise of two samples being this far apart if both came from one source (Mann-Whitney, either direction). */
export function surpriseOfShift(a: number[], b: number[]): Surprise {
    if (!a.length || !b.length) {
        return 0;
    }
    let wins = 0;
    for (const x of a) {
        for (const y of b) {
            wins += x > y ? 1 : x === y ? 0.5 : 0;
        }
    }
    const spread = Math.sqrt((a.length * b.length * (a.length + b.length + 1)) / 12);
    const z = Math.max(0, Math.abs(wins - (a.length * b.length) / 2) - 0.5) / spread;
    // Chernoff's bound: never says something is less likely than it is.
    return (z * z) / 2 / LN10;
}

/** What is left of a surprise after looking in `places` places for it. */
export const amongMany = (surprise: Surprise, places: number): Surprise => surprise - Math.log10(Math.max(1, places));
