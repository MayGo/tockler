import { useEffect, useState } from 'react';
import { shortTime } from '../../time.util';

const NO_VALUE = '-';
const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;

interface Props {
    totalMs: number;
    /** Counts up each second between refreshes. Off for a total that is not growing right now. */
    ticking?: boolean;
}

export const ShortTimeInterval = ({ totalMs, ticking = true }: Props) => {
    const [time, setTime] = useState(totalMs);

    useEffect(() => {
        setTime(totalMs);
    }, [totalMs]);

    useEffect(() => {
        if (!ticking) {
            return undefined;
        }
        // Measured, not counted: Chromium slows the timers of a hidden window down to one a minute.
        const startedAt = Date.now();
        const interval = setInterval(() => setTime(totalMs + Date.now() - startedAt), 1000);
        return () => clearInterval(interval);
    }, [ticking, totalMs]);

    // Whole units only, never rounded up: the same total reads the same here as in the main window.
    const unit = time >= HOUR_MS ? MINUTE_MS : 1000;
    const whole = Math.floor(time / unit) * unit;
    return shortTime(whole, { largest: 2, units: ['d', 'h', 'm', 's'] }) || NO_VALUE;
};
