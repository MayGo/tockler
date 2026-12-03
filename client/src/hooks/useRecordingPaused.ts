import { useCallback, useEffect, useState } from 'react';
import { Logger } from '../logger';
import { ElectronEventEmitter } from '../services/ElectronEventEmitter';
import { getRecordingPaused, setRecordingPaused } from '../services/settings.api';

const CHANGED = 'recording-paused-changed';

/**
 * Whether recording is paused, kept in step with the other window.
 * Use it once per window: the bridge keeps a single listener for each message.
 */
export const useRecordingPaused = () => {
    const [isPaused, setIsPaused] = useState(false);

    useEffect(() => {
        const load = () => {
            getRecordingPaused()
                // Only a clear yes counts, so a failed answer never claims that nothing is recorded.
                .then((paused) => setIsPaused(paused === true))
                .catch((error) => Logger.error('Could not read whether recording is paused', error));
        };
        load();
        ElectronEventEmitter.on(CHANGED, load);
        return () => ElectronEventEmitter.off(CHANGED, load);
    }, []);

    const setPaused = useCallback(async (paused: boolean) => {
        try {
            setIsPaused((await setRecordingPaused(paused)) === true);
        } catch (error) {
            Logger.error('Could not pause or resume recording', error);
        }
    }, []);

    return { isPaused, setPaused };
};
