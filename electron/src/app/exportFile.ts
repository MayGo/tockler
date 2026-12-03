import { stringify } from 'csv-stringify/sync';
import { dialog } from 'electron';
import { writeFileSync } from 'fs';
import moment from 'moment';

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
