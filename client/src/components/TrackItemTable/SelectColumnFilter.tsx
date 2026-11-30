import { Column } from '@tanstack/react-table';
import { useMemo } from 'react';
import { ITrackItem } from '../../@types/ITrackItem';
import { TrackItemTableFeatures } from './trackItemTableFeatures';
import { NativeSelect } from '../ui/native-select';

export function SelectColumnFilter({ column }: { column: Column<TrackItemTableFeatures, ITrackItem> }) {
    const uniqueValues = column.getFacetedUniqueValues();
    const options = useMemo(
        () =>
            [...uniqueValues.entries()]
                .filter(([value]) => typeof value === 'string' && value)
                .sort(([a], [b]) => String(a).localeCompare(String(b))),
        [uniqueValues],
    );
    const filterValue = column.getFilterValue();

    return (
        <NativeSelect
            size="xs"
            h={7}
            borderRadius="md"
            fontWeight="normal"
            aria-label={`Filter ${column.id}`}
            value={typeof filterValue === 'string' ? filterValue : ''}
            onChange={(e) => column.setFilterValue(e.target.value || undefined)}
        >
            <option value="">{column.columnDef.header === 'Task' ? 'All tasks' : 'All apps'}</option>
            {options.map(([value, count]) => (
                <option key={value} value={value}>
                    {value} ({count})
                </option>
            ))}
        </NativeSelect>
    );
}
