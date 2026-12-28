import type { DbService } from './worker/dbService';
import type { AppSettingService } from './worker/queries/app-setting-service';
import type { CategoryService } from './worker/queries/category-service';
import type { EncryptionService } from './worker/queries/encryption-service';
import type { SettingsService } from './worker/queries/settings-service';
import type { TrackItemService } from './worker/queries/track-item-service';
import type { TrackItemDb } from './worker/queries/trackItem.db';
import type { WrappedService } from './worker/queries/wrapped-service';

type ServiceMethodArgs<T> = {
    [K in keyof T]: T[K] extends (...args: infer A) => any ? A : never;
};

type ServiceMethodReturn<T> = {
    [K in keyof T]: T[K] extends (...args: any[]) => Promise<infer R> ? R : never;
};

export type WorkerServices = TrackItemService &
    AppSettingService &
    SettingsService &
    TrackItemDb &
    DbService &
    CategoryService &
    EncryptionService &
    WrappedService;

export type WorkerActionArgs = ServiceMethodArgs<WorkerServices>;
export type WorkerActionReturns = ServiceMethodReturn<WorkerServices>;
