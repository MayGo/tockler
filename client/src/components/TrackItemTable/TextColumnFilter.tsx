import { IconButton, Input, InputGroup } from '@chakra-ui/react';
import { Column } from '@tanstack/react-table';
import { ITrackItem } from '../../@types/ITrackItem';
import { TrackItemTableFeatures } from './trackItemTableFeatures';
import { CloseIcon, SearchIcon } from '../ui/icons';

const PLACEHOLDERS: Record<string, string> = {
    Title: 'Filter window titles',
    Description: 'Filter descriptions',
    URL: 'Filter URLs',
};

export function TextColumnFilter({ column }: { column: Column<TrackItemTableFeatures, ITrackItem> }) {
    const filterValue = column.getFilterValue();
    const value = typeof filterValue === 'string' ? filterValue : '';

    return (
        <InputGroup
            startElement={<SearchIcon boxSize={3} color="fg.subtle" />}
            startElementProps={{ px: 2 }}
            endElement={
                value ? (
                    <IconButton
                        aria-label={`Clear ${column.id} filter`}
                        size="xs"
                        variant="ghost"
                        onClick={() => column.setFilterValue(undefined)}
                    >
                        <CloseIcon boxSize={2} />
                    </IconButton>
                ) : undefined
            }
        >
            <Input
                size="xs"
                h={7}
                value={value}
                onChange={(e) => column.setFilterValue(e.target.value)}
                onKeyDown={(e) => e.key === 'Escape' && column.setFilterValue(undefined)}
                placeholder={PLACEHOLDERS[String(column.columnDef.header)] ?? 'Filter'}
                aria-label={`Filter ${column.id}`}
                borderRadius="md"
                fontWeight="normal"
                ps={7}
            />
        </InputGroup>
    );
}
