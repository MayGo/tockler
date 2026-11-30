# Tockler client

The React UI that the Electron app loads. It talks to the main process through `window.electronBridge`, which the preload script in `electron/` provides.

## Commands

Run these from `client/`. pnpm reads `.npmrc` and runs them on the pinned Node version.

| Command | What it does |
| --- | --- |
| `pnpm dev` | Starts the Vite dev server on `http://127.0.0.1:3000`. The Electron app loads it in development. |
| `pnpm build` | Type-checks, then builds into `dist/`. `electron/` copies that folder with `pnpm prepare_client`. |
| `pnpm test` | Runs the Vitest suite once. |
| `pnpm coverage` | Runs the suite with coverage. |
| `pnpm lint` | Runs oxlint with type-aware rules. Errors fail the command, warnings do not. |

## Stack notes

- UI components are Chakra UI v3. The theme is in `src/theme/system.ts`. It keeps the Chakra v2 colour scales and control sizes the app was designed with.
- Small wrappers around Chakra parts live in `src/components/ui/`: colour mode, tooltip, toasts, switch, native select and the icon set.
- The packaged page gets a Content-Security-Policy from `vite.config.ts`. A new external host has to be added there before the app can reach it.
- Lint rules are in `.oxlintrc.json`. TypeScript 7 does the type checking through `tsc -b`.
