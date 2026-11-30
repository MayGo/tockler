import { toaster } from '../ui/toaster';

const SAVED_NOTICE_ID = 'settings-saved';

/** Confirms an automatic save. Repeated saves update the one notice instead of stacking. */
export const showSavedNotice = () => {
    const options = { title: 'Settings saved', type: 'success', duration: 2000 } as const;
    if (toaster.isVisible(SAVED_NOTICE_ID)) {
        toaster.update(SAVED_NOTICE_ID, options);
    } else {
        toaster.create({ id: SAVED_NOTICE_ID, ...options });
    }
};
