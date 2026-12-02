import { useEffect, useState } from 'react';
import { Logger } from '../../logger';
import { getLogFilePath } from '../../services/settings.api';

/** The home folder as "~": shorter, and the account name stays out of screenshots sent with a report. */
export const abbreviateHome = (path: string) => path.replace(/^\/(Users|home)\/[^/]+/, '~');

/** Where the log file is written, ready to show. Null until it is known. */
export const useLogPath = () => {
    const [logPath, setLogPath] = useState<string | null>(null);

    useEffect(() => {
        getLogFilePath()
            .then((path) => setLogPath(abbreviateHome(path)))
            .catch((error) => Logger.error('Failed to get log file path', error));
    }, []);

    return logPath;
};
