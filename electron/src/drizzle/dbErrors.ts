/** The database key Tockler generates: 32 random bytes as lowercase hex. */
export const DATABASE_KEY_PATTERN = /^[0-9a-f]{64}$/;

/**
 * Starts the message of the error raised when the database file cannot be read with the key at hand.
 * Errors cross from the worker thread as plain messages, so the main process recognises this one by its text.
 */
export const DATABASE_UNREADABLE = 'Tockler cannot read its database';

export const isDatabaseUnreadable = (error: unknown) =>
    error instanceof Error && error.message.startsWith(DATABASE_UNREADABLE);
