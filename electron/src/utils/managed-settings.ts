import type { ReadableConfigKey } from '../ipc-channels';
import { managedPolicy } from './managed-policy';

/** What the administrator set for a switch of config.json. Undefined when the user decides. */
export function managedSettingValue(key: ReadableConfigKey): boolean | undefined {
    switch (key) {
        case 'isAutoUpdateEnabled':
            return managedPolicy.autoUpdate;
        case 'isCrashReportingEnabled':
            return managedPolicy.crashReports;
        default:
            return undefined;
    }
}
