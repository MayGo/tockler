import fs from 'fs-extra';
import { builtinModules } from 'module';
import { resolve } from 'path';
import { defineConfig, loadEnv } from 'vite';
import electron from 'vite-plugin-electron';
import renderer from 'vite-plugin-electron-renderer';

// Function to copy migrations to dist-electron
function copyMigrations() {
    return {
        name: 'copy-migrations',
        closeBundle() {
            const srcDir = resolve(__dirname, 'src/drizzle/migrations');
            const destDir = resolve(__dirname, 'dist-electron/drizzle/migrations');
            fs.copySync(srcDir, destDir, { overwrite: true });
            console.log('✓ Drizzle migrations copied to dist-electron');
        },
    };
}

export default defineConfig(({ mode }) => {
    // The release workflow writes SENTRY_DSN into .env before building. Without it Sentry stays off.
    const env = loadEnv(mode, __dirname, 'SENTRY_');
    const define = { 'process.env.SENTRY_DSN': JSON.stringify(env.SENTRY_DSN ?? '') };

    return {
        plugins: [
            electron([
                {
                    // Main process entry
                    entry: 'src/index.ts',
                    onstart(options) {
                        void options.startup();
                    },
                    vite: {
                        define,
                        build: {
                            rollupOptions: {
                                external: [...builtinModules, 'better-sqlite3', 'get-windows'],
                            },
                        },
                    },
                },
                {
                    // Preload scripts
                    entry: 'src/preloadStuff.ts',
                    vite: { define },
                },
                {
                    // Worker thread
                    entry: 'src/drizzle/worker/dbWorker.ts',
                    onstart(options) {
                        options.reload();
                    },
                    vite: {
                        build: {
                            rollupOptions: {
                                external: [...builtinModules, 'better-sqlite3'],
                            },
                        },
                    },
                },
            ]),
            renderer(),
            copyMigrations(),
        ],
    };
});
