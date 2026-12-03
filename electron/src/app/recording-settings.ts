import { withPolicy } from '../background/watchTrackItems/recordingRules';
import { dbClient } from '../drizzle/dbClient';
import { DEFAULT_RECORDING_SETTINGS, parseRecordingSettings, RecordingSettings } from '../recording-settings.shared';
import { managedPolicy } from '../utils/managed-policy';

let settings: RecordingSettings = DEFAULT_RECORDING_SETTINGS;

/** What recording follows right now: the user's settings under the administrator's. */
export const getRecordingRules = () => withPolicy(settings, managedPolicy);

/** Reads the saved settings. Nothing may be recorded before this. */
export async function loadRecordingSettings() {
    settings = parseRecordingSettings(await dbClient.fetchRecordingSettings());
    return settings;
}

export async function saveRecordingSettings(raw: unknown) {
    const next = parseRecordingSettings(raw, settings);
    await dbClient.updateByName('RECORDING_SETTINGS', JSON.stringify(next));
    settings = next;
    return settings;
}
