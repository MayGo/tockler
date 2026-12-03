import { stringify } from 'csv-stringify/sync';
import { dialog } from 'electron';
import { writeFileSync } from 'fs';
import { writeFile } from 'fs/promises';
import moment from 'moment';
import type { ReportKind } from '../drizzle/query.utils';

const toDateTimeStr = (timestamp: string) => moment(parseInt(timestamp)).format('YYYY-MM-DD HH:mm:ss');

/** The rows as semicolon-separated text with a header line. */
export function toCsv(results: object[]) {
    return stringify(results, {
        delimiter: ';',
        // Window titles come from other programs and web pages. One that starts with = + - or @ would
        // run as a formula when the file is opened in a spreadsheet, so those cells get a leading quote.
        escape_formulas: true,
        cast: {
            number: function (value, { column }) {
                if (['endDate', 'beginDate'].includes(column?.toString() || '')) {
                    return toDateTimeStr(value.toString());
                }
                return value?.toString();
            },
        },
        header: true,
    });
}

export async function exportFile(
    from: string,
    to: string,
    taskName: string,
    results: any[],
    format: 'csv' | 'json' = 'csv',
) {
    let fileContent: string;
    let fileExtension: string;

    if (format === 'json') {
        // Process dates for better readability in JSON
        const processedResults = results.map((item) => ({
            ...item,
            beginDate: moment(item.beginDate).format('YYYY-MM-DD HH:mm:ss'),
            endDate: moment(item.endDate).format('YYYY-MM-DD HH:mm:ss'),
        }));
        fileContent = JSON.stringify(processedResults, null, 2);
        fileExtension = 'json';
    } else {
        fileContent = toCsv(results);
        fileExtension = 'csv';
    }

    const formattedFrom = moment(new Date(from)).format('YYYY-MM-DD');
    const formattedTo = moment(new Date(to)).format('YYYY-MM-DD');
    const defaultPath = `Tockler_${taskName}_${formattedFrom}-${formattedTo}.${fileExtension}`;

    void dialog
        .showSaveDialog({
            title: 'Save export as',
            defaultPath: defaultPath,
            filters: [
                { name: format.toUpperCase(), extensions: [fileExtension] },
                { name: 'All Files', extensions: ['*'] },
            ],
        })
        .then(({ filePath }) => {
            if (filePath) {
                // An export holds the same records as the database: readable by its owner only.
                writeFileSync(filePath, fileContent, { mode: 0o600 });
            }
        });

    return results;
}

interface ReportRow {
    day: string;
    name: string;
    description: string;
    duration: number;
}

const REPORT_COLUMNS: Record<ReportKind, string> = {
    app: 'App',
    category: 'Category',
    task: 'Task',
    status: 'Status',
};

const toDurationStr = (ms: number) => {
    const minutes = Math.round(ms / 60_000);
    return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
};

/** One line per day and name. The time is given as decimal hours for adding up, and as h:mm for reading. */
export function reportToCsv(kind: ReportKind, rows: ReportRow[]) {
    return toCsv(
        rows.map(({ day, name, description, duration }) => ({
            Date: day,
            [REPORT_COLUMNS[kind]]: name,
            ...(kind === 'task' ? { Description: description } : {}),
            Hours: (duration / 3_600_000).toFixed(2),
            Duration: toDurationStr(duration),
        })),
    );
}

/** Asks where to save the report. Resolves with whether a file was written. */
export async function exportReport(report: { from: number; to: number; kind: ReportKind; rows: ReportRow[] }) {
    const { from, to, kind, rows } = report;
    const day = (time: number) => moment(time).format('YYYY-MM-DD');
    const { canceled, filePath } = await dialog.showSaveDialog({
        title: 'Save report as',
        defaultPath: `Tockler_report_${kind}_${day(from)}-${day(to)}.csv`,
        filters: [{ name: 'CSV', extensions: ['csv'] }],
    });
    if (canceled || !filePath) {
        return false;
    }
    await writeFile(filePath, reportToCsv(kind, rows), { mode: 0o600 });
    return true;
}
