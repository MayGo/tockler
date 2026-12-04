export type WorkSettingsI = {
    workDayStartTime: string;
    workDayEndTime: string;
    splitTaskAfterIdlingForMinutes: number;
    hoursToWork: number;
    sessionLength: number;
    minBreakTime: number;
    notificationDuration: number;
    reNotifyInterval: number;
    smallNotificationsEnabled: boolean;
    /** The hour a workday ends: time online after midnight, up to this hour, counts towards the day before. */
    workdayEndsAtHour: number;
};
