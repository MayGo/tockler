import { eq } from 'drizzle-orm';
import randomcolor from 'randomcolor';
import { AppSetting, appSettings, Category, NewAppSetting } from '../../schema';
import { db } from '../db';
import { hasInterfaceHue, nextSetColor, pickDistinctColor } from './distinct-color';

const logger = console;

const cache: Record<string, AppSetting | null> = {};

// How many random colours to choose the most distinct one from, when the default set is used up.
const RANDOM_CANDIDATES = 24;

export async function createAppSetting(appSettingAttributes: NewAppSetting): Promise<AppSetting> {
    const [appSetting] = (await db.insert(appSettings).values(appSettingAttributes).returning()) || [null];

    const { name } = appSettingAttributes;
    if (name) {
        cache[name] = appSetting || null;
    }

    logger.debug(`Created appSetting with title ${appSettingAttributes.name}.`);
    return appSetting!;
}

export async function retrieveAppSettings(name: string): Promise<AppSetting | null> {
    if (cache[name]) {
        return cache[name];
    }

    const results = await db.select().from(appSettings).where(eq(appSettings.name, name));

    const item = results.length > 0 ? results[0] : null;
    cache[name] = item || null;
    logger.debug('Retrieved appSetting:', name);

    return item || null;
}

// The three statuses are drawn in a lane of their own; an app may come near their colours.
const STATUS_NAMES = new Set(['ONLINE', 'OFFLINE', 'IDLE']);

/**
 * A colour for an app seen for the first time: the next one of the default set that is not close to a colour in
 * use. Once the set is used up, the most distinct of a few random colours.
 */
async function newAppColor(): Promise<string> {
    const rows = await db.select({ name: appSettings.name, color: appSettings.color }).from(appSettings);
    const inUse = rows
        .filter((row) => !STATUS_NAMES.has(row.name ?? ''))
        .map((row) => row.color)
        .filter((color): color is string => !!color);
    return (
        nextSetColor(inUse) ??
        pickDistinctColor(
            inUse,
            // Blue to violet stays with the interface, as in the default set.
            Array.from({ length: RANDOM_CANDIDATES }, () => randomcolor()).filter((color) => !hasInterfaceHue(color)),
        )
    );
}

export async function getAppColor(appName: string): Promise<string> {
    console.warn('getAppColor', appName);
    const appSetting = await retrieveAppSettings(appName);

    if (appSetting?.color) {
        console.warn('getAppColor:::', appSetting.color);
        return appSetting.color;
    } else {
        const color = await newAppColor();
        console.warn('getAppColor new colour', color);
        const item = await createAppSetting({ name: appName, color: color });
        logger.debug('Created color item to DB:', item);

        return color;
    }
}

export async function changeColorForApp(appName: string, color: string) {
    logger.debug('Changing color with params:', appName, color);

    const appSetting = await retrieveAppSettings(appName);

    if (appSetting) {
        const [updated] = await db
            .update(appSettings)
            .set({ color })
            .where(eq(appSettings.id, appSetting.id))
            .returning();

        // Update cache
        if (updated) {
            cache[appName] = updated;
        }

        logger.debug('Saved color item to DB:', updated);
        return updated;
    } else {
        const item = await createAppSetting({ name: appName, color: color });
        logger.debug('Created color item to DB:', item);
        return item;
    }
}

export async function setCategoryForApp(appName: string, categoryId: number | null) {
    logger.debug('Setting category for app:', appName, categoryId);

    const appSetting = await retrieveAppSettings(appName);

    if (appSetting) {
        const [updated] = await db
            .update(appSettings)
            .set({ categoryId })
            .where(eq(appSettings.id, appSetting.id))
            .returning();

        // Update cache
        if (updated) {
            cache[appName] = updated;
        }

        logger.debug('Saved category to DB:', updated);
        return updated;
    } else {
        const item = await createAppSetting({ name: appName, categoryId: categoryId });
        logger.debug('Created category item in DB:', item);
        return item;
    }
}

/** Sets one category (or none) for several apps. Returns how many apps were changed. */
export async function setCategoryForApps(appNames: string[], categoryId: number | null) {
    const names = [...new Set(appNames)];
    for (const name of names) {
        await setCategoryForApp(name, categoryId);
    }
    return names.length;
}

export async function retrieveAllAppSettingsWithCategory(): Promise<(AppSetting & { category: Category | null })[]> {
    const results = await db.query.appSettings.findMany({
        with: {
            category: true,
        },
    });
    return results;
}

export const appSettingService = {
    createAppSetting,
    retrieveAppSettings,
    getAppColor,
    changeColorForApp,
    setCategoryForApp,
    setCategoryForApps,
    retrieveAllAppSettingsWithCategory,
};

export type AppSettingService = typeof appSettingService;
