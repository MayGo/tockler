import { Info } from 'luxon';

export const MONTHS = Info.months('short', { locale: 'en-GB' });
export const LONG_MONTHS = Info.months('long', { locale: 'en-GB' });
export const WEEKDAYS = Info.weekdays('short', { locale: 'en-GB' });
export const LONG_WEEKDAYS = Info.weekdays('long', { locale: 'en-GB' });
export const whole = (value: number) => Math.round(value).toLocaleString('en-GB');
/** Hours to read at a glance: a decimal only where it still says something. */
export const short = (hours: number) => (hours < 19.95 ? hours.toFixed(1) : whole(hours));
export const inHours = (hours: number) => `${short(hours)} ${short(hours) === '1.0' ? 'hour' : 'hours'}`;
export const count = (value: number, one: string, many = `${one}s`) => `${whole(value)} ${value === 1 ? one : many}`;
export const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
export const indexOfMost = (values: number[]) => values.indexOf(Math.max(...values));
export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The figures of a chart in words. */
export const describe = (items: { name: string; label: string }[]) =>
    items.map(({ name, label }) => `${name}: ${label}`).join(', ');
