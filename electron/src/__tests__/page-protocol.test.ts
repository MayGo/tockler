import { describe, expect, it, vi } from 'vitest';
import { pageFile } from '../app/page-protocol';

vi.mock('electron');
vi.mock('electron-is-dev');
vi.mock('../utils/config');

describe('pageFile', () => {
    it('finds the files the page is made of', () => {
        expect(pageFile('app://tockler/index.html#/trayApp')).toBe('index.html');
        expect(pageFile('app://tockler/assets/index-7qeIvXvz.js')).toBe('assets/index-7qeIvXvz.js');
        expect(pageFile('app://tockler/assets/inter-latin-400-normal-C38fXH4l.woff2')).toBe(
            'assets/inter-latin-400-normal-C38fXH4l.woff2',
        );
    });

    it('serves nothing else from the folder, and nothing outside it', () => {
        for (const url of [
            'app://tockler/',
            'app://tockler/index.js',
            'app://tockler/drizzle/migrations/meta/_journal.json',
            'app://tockler/assets/../index.js',
            'app://tockler/assets/..%2Findex.js',
            'app://tockler/assets/..%5Cindex.js',
            'app://tockler/%2e%2e/package.json',
            'app://tockler//etc/passwd',
            'app://other/index.html',
        ]) {
            expect(pageFile(url)).toBeNull();
        }
    });
});
