import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

const SENTRY = 'https://sentry.io https://*.sentry.io';

const CONTENT_SECURITY_POLICY = [
    "default-src 'self'",
    // Sentry's crash report dialog is the only script that is not bundled.
    `script-src 'self' ${SENTRY}`,
    // Chakra UI (Emotion) and the charts add styles at runtime.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    // Analytics, the feedback form and crash reports. `sentry-ipc:` is how reports reach the main process.
    `connect-src 'self' sentry-ipc: https://www.google-analytics.com https://api.emailjs.com ${SENTRY}`,
    "object-src 'none'",
    "frame-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
].join('; ');

/**
 * Adds the policy to the packaged page. The dev server is left alone: hot reload needs inline scripts
 * and a websocket, and it only ever runs on the developer's machine.
 */
const contentSecurityPolicy = (): Plugin => ({
    name: 'tockler-content-security-policy',
    apply: 'build',
    transformIndexHtml: () => [
        {
            tag: 'meta',
            attrs: { 'http-equiv': 'Content-Security-Policy', content: CONTENT_SECURITY_POLICY },
            injectTo: 'head-prepend',
        },
    ],
});

// https://vite.dev/config/
export default defineConfig({
    base: './',
    plugins: [react(), contentSecurityPolicy()],
    server: {
        port: 3000,
        host: '127.0.0.1',
    },
    test: {
        globals: true,
        environment: 'jsdom',
        setupFiles: './src/setupTests.ts',
        // Page tests render whole routes with charts; under coverage on CI runners they need more than 5s.
        testTimeout: 15000,
        coverage: {
            provider: 'v8',
            reporter: ['text', 'json', 'html', 'lcov'],
            exclude: [
                'node_modules/',
                'dist/',
                '**/*.d.ts',
                'test{,s}/**',
                '**/*.test.{js,cjs,mjs,ts,tsx,jsx}',
                '**/__tests__/**',
            ],
        },
    },
});
