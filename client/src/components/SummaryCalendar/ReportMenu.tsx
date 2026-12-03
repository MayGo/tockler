import { Button, Menu, Portal } from '@chakra-ui/react';
import { DateTime } from 'luxon';
import { Logger } from '../../logger';
import { exportReport, ReportKind } from '../../services/trackItem.api';
import { CALENDAR_MODE } from '../../SummaryContext.util';
import { ChevronDownIcon } from '../ui/icons';
import { toaster } from '../ui/toaster';

const REPORTS: { kind: ReportKind; label: string }[] = [
    { kind: 'task', label: 'Tasks per day' },
    { kind: 'category', label: 'Categories per day' },
    { kind: 'app', label: 'Apps per day' },
    { kind: 'status', label: 'Online and idle time per day' },
];

/** Saves the time of the month or year on show as a CSV file, added up per day. */
export const ReportMenu = ({ selectedDate, mode }: { selectedDate: DateTime; mode: CALENDAR_MODE }) => {
    const unit = mode === CALENDAR_MODE.MONTH ? 'month' : 'year';

    const save = async (kind: ReportKind) => {
        try {
            await exportReport({ from: selectedDate.startOf(unit), to: selectedDate.endOf(unit), kind });
        } catch (error) {
            Logger.error('Could not save the report', error);
            toaster.create({ type: 'error', title: 'The report was not saved', description: String(error) });
        }
    };

    return (
        <Menu.Root>
            <Menu.Trigger asChild>
                <Button variant="outline">
                    Export report
                    <ChevronDownIcon />
                </Button>
            </Menu.Trigger>
            <Portal>
                <Menu.Positioner>
                    <Menu.Content>
                        {REPORTS.map(({ kind, label }) => (
                            <Menu.Item key={kind} value={kind} onSelect={() => void save(kind)}>
                                {label}
                            </Menu.Item>
                        ))}
                    </Menu.Content>
                </Menu.Positioner>
            </Portal>
        </Menu.Root>
    );
};
