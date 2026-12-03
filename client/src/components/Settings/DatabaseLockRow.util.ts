import type { DatabaseLockStatus } from '../../services/settings.api';

/** Who can still get at the key, in the terms of the operating system the app runs on. */
export const KEY_PROTECTION_NOTES: Record<DatabaseLockStatus['keyProtection'], string> = {
    keychain:
        'The key is kept in your macOS keychain, which gives it to Tockler alone and asks you before any other program gets it.',
    'user-account':
        'Windows ties the key to your account: other accounts cannot use it, but a program running as you still can.',
    keyring: 'The key is kept in your desktop keyring, which other programs in your session can also ask for.',
};

/** The reason a change failed, without the full stop the row adds itself. */
export const lockErrorText = (error: unknown) =>
    (error instanceof Error ? error.message : String(error)).replace(/^Error: /, '').replace(/\.$/, '');
