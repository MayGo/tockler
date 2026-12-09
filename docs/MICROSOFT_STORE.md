# Microsoft Store

The Store package is a separate build of the same app. The setup `.exe`, the MSI and the portable build stay as they are.

## Submitting a version

1. In Partner Center, reserve the name Tockler (once).
2. Copy `Package/Identity/Name`, `Package/Identity/Publisher` and `Package/Properties/PublisherDisplayName` from **Product identity** into the `appx` section of `electron/electron-builder.yml` (once). Until then the package carries placeholders, and Partner Center refuses it.
3. Raise the version in `electron/package.json`. The Store refuses a package whose version is not higher than the last one it accepted.
4. Download the `windows-2022-build` artifact of the CI run. It holds `tockler-<version>-store-x64.appx` and `tockler-<version>-store-arm64.appx`. To build them yourself on Windows, run `pnpm build_store` in `electron/`.
5. Upload both files under **Packages** in a new submission.

The package declares `runFullTrust`, which Partner Center asks you to explain. Tockler reads the name and title of the window in front to record where time goes, and that needs a desktop app outside the app container.

The Store signs the package. To install one on your own computer before submitting it, sign it with a certificate whose subject equals the `publisher` in `electron-builder.yml`, and trust that certificate.

## How the Store copy differs

| What               | Setup `.exe`                       | Store package                                 |
| ------------------ | ---------------------------------- | --------------------------------------------- |
| Updates            | Tockler downloads them from GitHub | The Store. Settings shows no update options.  |
| Starting at login  | **Settings > General** in Tockler  | Windows Settings, **Apps > Startup**          |
| Where records live | `%APPDATA%\Tockler`                | A folder of the package, deleted on uninstall |
| Notifications      | Sent as `ee.trimatech.tockler`     | Sent as the package, which Windows requires   |

Someone who installs the Store package over an earlier setup install keeps their records: Windows 10 1903 and later let a package change files that already exist in `%APPDATA%`, so Tockler opens the same database. This is also why the package needs Windows 10 1903 or later. Check it on a real install before relying on it.
