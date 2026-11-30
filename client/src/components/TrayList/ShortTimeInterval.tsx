import { useEffect, useState } from 'react';
import { shortTime } from '../../time.util';

const NO_VALUE = '-';

export const ShortTimeInterval = ({ totalMs }) => {
    const [time, setTime] = useState(totalMs);

    useEffect(() => {
        setTime(totalMs);
    }, [totalMs]);

    useEffect(() => {
        const interval = setInterval(() => setTime((oldTime) => oldTime + 1000), 1000);
        return () => clearInterval(interval);
    }, []);

    return shortTime(time, { largest: 2, units: ['d', 'h', 'm', 's'] }) || NO_VALUE;
};
