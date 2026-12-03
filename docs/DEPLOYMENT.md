# Deploying Tockler in an organisation

Each user's records stay on their own computer. Tockler has no server and no central reports.

## Installing

| System  | File                       | Updates                                                  |
| ------- | -------------------------- | -------------------------------------------------------- |
| Windows | `.msi`, for all users, x64 | You deploy them. The MSI does not update itself.         |
| Windows | `-setup-` `.exe`           | Tockler updates itself unless the policy turns that off. |
| macOS   | `.dmg` or `.zip`           | Tockler updates itself unless the policy turns that off. |
| Linux   | `.AppImage`                | Tockler updates itself unless the policy turns that off. |

Windows files are unsigned until the project has a Windows certificate, so AppLocker or WDAC needs a hash rule.

## Policy

A policy wins over the user's settings, and Settings shows it as set by the organisation. Tockler reads it once, at start.

| Key                   | Type                             | Effect                                                                    |
| --------------------- | -------------------------------- | ------------------------------------------------------------------------- |
| `autoUpdate`          | yes/no                           | `no` turns off all update checks                                          |
| `crashReports`        | yes/no                           | `no` turns off reports to Sentry                                          |
| `feedbackForm`        | yes/no                           | `no` hides the contact form and blocks its address                        |
| `requireDatabaseLock` | yes/no                           | `yes` encrypts the database at start and keeps the user from unlocking it |
| `recordTitles`        | yes/no                           | `no` records app names without window titles                              |
| `urlDetail`           | `full`, `page`, `site` or `none` | How much of a browser address is recorded (macOS)                         |
| `excludedApps`        | list of names                    | Never recorded, in addition to the user's own list                        |
| `excludedText`        | list of texts                    | A window with one of these in its title or address is never recorded      |
| `retentionDays`       | whole number, 1 or more          | Older records are deleted. The user can choose a shorter period.          |

**`retentionDays` deletes without asking.** The first start with it removes every older record, tasks included.

Tockler ignores an unknown key or a value of the wrong type, so check Settings on one computer before a rollout. When a whole policy cannot be read, Tockler sends nothing and records only app names until it is repaired. On Windows this does not apply: a registry key that cannot be read counts as no policy.

`requireDatabaseLock` needs the system's secret store. Where there is none, the database stays plain and only the log file says so. Tockler has no escrow for the key, so ask users to save a recovery key in **Settings > Tracking**.

### macOS

Deploy a configuration profile for the preference domain `ee.trimatech.tockler`. Tockler reads the computer-level file `/Library/Managed Preferences/ee.trimatech.tockler.plist`, so use a device profile, not a user one. Payload content:

```xml
<key>PayloadType</key>
<string>ee.trimatech.tockler</string>
<key>crashReports</key>
<false/>
<key>urlDetail</key>
<string>site</string>
<key>excludedApps</key>
<array>
    <string>1Password</string>
</array>
<key>retentionDays</key>
<integer>365</integer>
```

Tockler needs two permissions. A Privacy Preferences Policy Control payload can grant Accessibility. Apple does not let a profile grant Screen Recording: it can only let a standard user approve it (`AllowStandardUserToSetSystemService`). Both need the app's code requirement, printed by:

```bash
codesign -dr - /Applications/Tockler.app
```

### Windows

Values under `HKLM\Software\Policies\Tockler` in the 64-bit registry. Yes/no and numbers are `REG_DWORD` (1 or 0), texts are `REG_SZ`, lists are `REG_MULTI_SZ`. Use plain ASCII in lists.

```bat
reg add HKLM\Software\Policies\Tockler /v crashReports /t REG_DWORD /d 0 /reg:64
reg add HKLM\Software\Policies\Tockler /v excludedApps /t REG_MULTI_SZ /d "1Password\0Signal" /reg:64
```

### Linux

`/etc/tockler/policy.json`, owned by root and readable by all:

```json
{ "crashReports": false, "urlDetail": "site", "retentionDays": 365 }
```

## Network

| Host                                    | Used for      | Policy key     |
| --------------------------------------- | ------------- | -------------- |
| `github.com`, `*.githubusercontent.com` | Updates       | `autoUpdate`   |
| `*.sentry.io`                           | Crash reports | `crashReports` |
| `api.emailjs.com`                       | Contact form  | `feedbackForm` |

With all three off, Tockler opens no connection of its own.

## Reports

**Summary > Export report** saves a month or a year as CSV, in hours per day, by task, category, app or online time. The user decides whom to give it to.

## Before you roll it out

Recording which apps and windows an employee uses is personal data, even when it stays on the employee's computer. In the EU, check with your data protection officer, and with the works council where there is one.
