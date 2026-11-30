import { toaster } from '../ui/toaster';

/** User-facing message for a failed category/app-setting IPC call. */
export const describeCategoryError = (error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('UNIQUE constraint failed: Categories.name')) {
        return 'A category with this name already exists.';
    }
    return message;
};

export const showErrorToast = (title: string, error: unknown) =>
    toaster.create({
        title,
        description: describeCategoryError(error),
        type: 'error',
        closable: true,
    });
