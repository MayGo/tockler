import { IAppSetting } from '../@types/IAppSetting';
import { ICategory } from '../@types/ICategory';
import { ElectronEventEmitter } from './ElectronEventEmitter';

export async function changeColorForApp(appName: string, color: string) {
    return ElectronEventEmitter.emitOrThrow('changeColorForApp', { appName, color });
}

export async function setCategoryForApp(appName: string, categoryId: number | null): Promise<IAppSetting> {
    return ElectronEventEmitter.emitOrThrow('setCategoryForApp', { appName, categoryId });
}

/** Sets one category, or none, for several apps at once. Resolves with the number of apps changed. */
export async function setCategoryForApps(appNames: string[], categoryId: number | null): Promise<number> {
    return ElectronEventEmitter.emitOrThrow('setCategoryForApps', { appNames, categoryId });
}

export async function retrieveAllAppSettingsWithCategory(): Promise<(IAppSetting & { category: ICategory | null })[]> {
    return ElectronEventEmitter.emitOrThrow('retrieveAllAppSettingsWithCategory');
}
