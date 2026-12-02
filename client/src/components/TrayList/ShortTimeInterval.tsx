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
        const interval = setInterval(() => setTime((oldTime) => oldTime + 1000), 1000);
        return () => clearInterval(interval);
    }, [ticking]);

    // Whole units only, never rounded up: the same total reads the same here as in the main window.
    const unit = time >= HOUR_MS ? MINUTE_MS : 1000;
    const whole = Math.floor(time / unit) * unit;
    return shortTime(whole, { largest: 2, units: ['d', 'h', 'm', 's'] }) || NO_VALUE;
};
