import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { diffAndFormatShort, formatDurationCompact } from '../../utils';
import { Box, Flex, Table, Text } from '@chakra-ui/react';
import {
    Column,
    ColumnDef,
    ColumnFiltersState,
    flexRender,
    PaginationState,
    RowData,
    SortingState,
    TableFeatures,
    Updater,
    useTable,
} from '@tanstack/react-table';

import { chakra, Portal } from '@chakra-ui/react';
import { DATE_TIME_DISPLAY_FORMAT, DATE_TIME_DISPLAY_FORMAT_SHORT } from '../../constants';
import { IndeterminateCheckbox } from './IndeterminateCheckbox';
import { OverflowTextCell } from './OverflowText';
import { SelectColumnFilter } from './SelectColumnFilter';
import { TextColumnFilter } from './TextColumnFilter';
import { containsAllWordsFilter, TableButtonsProps } from './TrackItemTable.utils';
import { trackItemTableFeatures, TrackItemTableFeatures } from './trackItemTableFeatures';
import { TrackItemTablePager } from './TrackItemTablePager';

import { differenceInMilliseconds, format } from 'date-fns';
import { ITrackItem } from '../../@types/ITrackItem';
import { TIME_FORMAT } from '../../constants';
import { TriangleDownIcon, TriangleUpIcon } from '../ui/icons';

declare module '@tanstack/react-table' {
    interface ColumnMeta<TFeatures extends TableFeatures, TData extends RowData, TValue> {
        Filter?: React.ComponentType<{ column: Column<TFeatures, TData, TValue> }>;
    }
}

interface ItemsTableProps {
    data: ITrackItem[];
    resetButtonsRef?: React.RefObject<HTMLDivElement>;
    isOneDay: boolean;
    isSearchTable: boolean;
    pageCount?: number;
    pageIndex?: number;
    fetchData?: (options: { pageIndex: number; pageSize: number; sortBy: SortingState }) => void;
    extraColumns?: ColumnDef<TrackItemTableFeatures, ITrackItem>[];
    sumTotal: number;
    manualSortBy: boolean;
    customTableButtons?: React.ReactElement<TableButtonsProps>;
    /** Shown above the footer totals, e.g. to explain filtering applied outside the table. */
    footerNote?: React.ReactNode;
    /** What the two totals in the footer stand for. */
    totalLabels?: { listed: string; all: string };
    /** Shown when there is nothing to list at all (as opposed to nothing matching a filter). */
    emptyTitle?: string;
    emptyHint?: string;
    /** Words to mark inside titles, e.g. the search text. */
    highlightText?: string;
}

const SORT_LABELS = { asc: 'ascending', desc: 'descending' } as const;

const SortButton = chakra('button', {
    base: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '1',
        ml: '-1.5',
        px: '1.5',
        h: '6',
        borderRadius: 'sm',
        font: 'inherit',
        color: 'inherit',
        cursor: 'pointer',
        outline: '0',
        _hover: { bg: 'bg.muted', color: 'fg' },
        _focusVisible: { outline: '2px solid', outlineColor: 'brand.focusRing' },
    },
});

const defaultSorting: SortingState = [
    {
        id: 'endDate',
        desc: true,
    },
];

export const ItemsTable = ({
    data,
    resetButtonsRef,
    isSearchTable,
    pageCount: controlledPageCount,
    pageIndex: controlledPageIndex,
    fetchData,
    extraColumns = [],
    sumTotal,
    manualSortBy,
    isOneDay,
    customTableButtons,
    footerNote,
    totalLabels = { listed: 'Listed', all: 'Visible range' },
    emptyTitle = 'Nothing recorded in the visible range',
    emptyHint = 'Widen the visible range or pick another day.',
    highlightText,
}: ItemsTableProps) => {
    const dateToValue = useCallback(
        ({ cell }) => {
            const value = cell.getValue() as number;
            if (isOneDay) {
                return format(value, TIME_FORMAT);
            }
            const isThisYear = new Date(value).getFullYear() === new Date().getFullYear();
            return format(value, isThisYear ? DATE_TIME_DISPLAY_FORMAT_SHORT : DATE_TIME_DISPLAY_FORMAT);
        },
        [isOneDay],
    );

    const hasUrls = useMemo(() => data.some((item) => !!item.url), [data]);

    const columns = useMemo<ColumnDef<TrackItemTableFeatures, ITrackItem>[]>(
        () => {
            const all: ColumnDef<TrackItemTableFeatures, ITrackItem>[] = [
            {
                id: 'selection',
                header: ({ table }) => (
                    <IndeterminateCheckbox
                        checked={table.getIsAllRowsSelected()}
                        // v9 reports "some" as true even when every row is selected.
                        indeterminate={table.getIsSomeRowsSelected() && !table.getIsAllRowsSelected()}
                        onChange={(e) => table.toggleAllRowsSelected(e.target.checked)}
                        aria-label="Select all rows"
                    />
                ),
                cell: ({ row }) => (
                    <IndeterminateCheckbox
                        checked={row.getIsSelected()}
                        disabled={!row.getCanSelect()}
                        indeterminate={row.getIsSomeSelected()}
                        onChange={(e) => row.toggleSelected(e.target.checked)}
                        aria-label={`Select ${row.original.app}, ${row.original.title || 'no title'}`}
                    />
                ),
                enableSorting: false,
                size: 44,
                minSize: 44,
                maxSize: 44,
            },
            {
                header: 'App',
                accessorKey: 'app',
                filterFn: 'equalsString',
                enableColumnFilter: !isSearchTable,
                meta: {
                    Filter: SelectColumnFilter,
                },
                cell: (info) => <OverflowTextCell value={info.getValue() as string} />,
                size: 150,
                minSize: 120,
                maxSize: 200,
            },
            {
                header: 'Title',
                accessorKey: 'title',
                cell: (info) => <OverflowTextCell value={info.getValue() as string} highlight={highlightText} />,
                filterFn: containsAllWordsFilter,
                enableColumnFilter: !isSearchTable,
                size: 250,
                minSize: 100,
                maxSize: 500,
            },
            {
                header: 'URL',
                accessorKey: 'url',
                cell: (info) => <OverflowTextCell value={info.getValue() as string} />,
                filterFn: containsAllWordsFilter,
                enableColumnFilter: !isSearchTable,
                size: 150,
                minSize: 70,
                maxSize: 400,
            },
            {
                header: 'Begin',
                accessorKey: 'beginDate',
                cell: dateToValue,
                enableColumnFilter: false,
                size: isOneDay ? 90 : 160,
                minSize: isOneDay ? 90 : 160,
                maxSize: isOneDay ? 90 : 160,
            },
            {
                header: 'End',
                accessorKey: 'endDate',
                cell: dateToValue,
                enableColumnFilter: false,
                size: isOneDay ? 90 : 160,
                minSize: isOneDay ? 90 : 160,
                maxSize: isOneDay ? 90 : 160,
            },
            {
                id: 'duration',
                header: 'Duration',
                // Sort by the number of milliseconds, not by the formatted text.
                accessorFn: (record: ITrackItem) => record.endDate - record.beginDate,
                // The formatter drops sub-second remainders, leaving very short items blank.
                cell: ({ row }) => diffAndFormatShort(row.original.beginDate, row.original.endDate) || '<1s',
                enableColumnFilter: false,
                enableSorting: !manualSortBy,
                size: 100,
                minSize: 100,
                maxSize: 100,
            },
            ...extraColumns,
        ];
            // Most apps never report a URL; the column only appears when some listed item has one.
            return hasUrls ? all : all.filter((column) => !('accessorKey' in column && column.accessorKey === 'url'));
        },
        [extraColumns, dateToValue, manualSortBy, isSearchTable, isOneDay, hasUrls, highlightText],
    );

    const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
    const [sorting, setSorting] = useState<SortingState>(defaultSorting);
    const [rowSelection, setRowSelection] = useState({});
    const [pagination, setPagination] = useState<PaginationState>({
        pageIndex: controlledPageIndex || 0,
        pageSize: 10,
    });

    // Use the state of the pagination when it is controlled from outside
    useEffect(() => {
        if (isSearchTable && typeof controlledPageIndex === 'number') {
            setPagination((prev) => ({
                ...prev,
                pageIndex: controlledPageIndex,
            }));
        }
    }, [isSearchTable, controlledPageIndex]);

    // New filters or sort order make the current page meaningless, so start from the first page.
    const handleColumnFiltersChange = useCallback((updater: Updater<ColumnFiltersState>) => {
        setColumnFilters(updater);
        setPagination((prev) => ({ ...prev, pageIndex: 0 }));
    }, []);
    const handleSortingChange = useCallback(
        (updater: Updater<SortingState>) => {
            setSorting(updater);
            if (!isSearchTable) {
                setPagination((prev) => ({ ...prev, pageIndex: 0 }));
            }
        },
        [isSearchTable],
    );

    // Configure the table
    const table = useTable({
        features: trackItemTableFeatures,
        data,
        columns,
        state: {
            sorting,
            columnFilters,
            rowSelection,
            pagination,
        },
        enableRowSelection: true,
        enableMultiRowSelection: true,
        getRowId: (row: ITrackItem) => row.id?.toString(),
        onRowSelectionChange: setRowSelection,
        onSortingChange: handleSortingChange,
        onColumnFiltersChange: handleColumnFiltersChange,
        onPaginationChange: setPagination,
        // Live view replaces `data` every few seconds; keep the page the user is on.
        autoResetPageIndex: false,
        manualPagination: isSearchTable,
        manualSorting: manualSortBy,
        manualFiltering: isSearchTable,
        pageCount: isSearchTable
            ? typeof controlledPageCount === 'number' && controlledPageCount > 0
                ? Math.ceil(controlledPageCount / pagination.pageSize)
                : 0
            : undefined,
    });

    // Drop selected rows that no longer exist (deleted, or outside the new range). Keep the rest.
    useEffect(() => {
        const ids = new Set(data.map((item) => item.id?.toString()));
        setRowSelection((prev) => {
            const kept = Object.fromEntries(Object.entries(prev).filter(([id]) => ids.has(id)));
            return Object.keys(kept).length === Object.keys(prev).length ? prev : kept;
        });
    }, [data]);

    // Data can shrink under the current page (live view, deletes); go to the last page that exists.
    const pageCount = table.getPageCount();
    useEffect(() => {
        if (!isSearchTable && pageCount > 0 && pagination.pageIndex >= pageCount) {
            setPagination((prev) => ({ ...prev, pageIndex: pageCount - 1 }));
        }
    }, [isSearchTable, pageCount, pagination.pageIndex]);

    // Handle server-side pagination
    useEffect(() => {
        if (isSearchTable) {
            console.info('Change paging', {
                pageIndex: pagination.pageIndex,
                pageSize: pagination.pageSize,
                sortBy: sorting,
            });
            fetchData?.({ pageIndex: pagination.pageIndex, pageSize: pagination.pageSize, sortBy: sorting });
        }
    }, [isSearchTable, fetchData, pagination, sorting]);

    // Handle server-side sorting
    useEffect(() => {
        if (manualSortBy && !isSearchTable) {
            fetchData?.({ pageIndex: pagination.pageIndex, pageSize: pagination.pageSize, sortBy: sorting });
        }
    }, [manualSortBy, fetchData, sorting, pagination, isSearchTable]);

    // Sum of all table data
    const subTotal = table
        .getFilteredRowModel()
        .rows.map((row) => row.original)
        .reduce((total, item) => total + differenceInMilliseconds(item.endDate, item.beginDate), 0);

    // Get the selected rows information for buttons/actions
    const selectedRows = table.getSelectedRowModel().rows;
    const tableButtonsProps: TableButtonsProps = {
        selectedFlatRows: selectedRows,
        selectedRowIds: Object.fromEntries(selectedRows.map((row) => [row.id, true])),
        setAllFilters: () => setColumnFilters([]),
        setSortBy: (sortByState: SortingState) => setSorting(sortByState),
        pageIndex: pagination.pageIndex,
        pageSize: pagination.pageSize,
        fetchData,
    };

    const hasFilters = table.getAllLeafColumns().some((column) => column.getCanFilter());
    const isFiltered = columnFilters.length > 0;
    const visibleRows = table.getRowModel().rows;

    return (
        <>
            <Portal container={resetButtonsRef}>
                {customTableButtons && React.cloneElement(customTableButtons, tableButtonsProps)}
            </Portal>

            <Box overflowX="auto">
                <Table.Root size="md" minW={isOneDay ? '40rem' : '50rem'}>
                    <Table.Header>
                        {table.getHeaderGroups().map((headerGroup) => (
                            <Table.Row key={headerGroup.id}>
                                {headerGroup.headers.map((header) => {
                                    const sorted = header.column.getIsSorted();
                                    const label = flexRender(header.column.columnDef.header, header.getContext());
                                    // Title and URL share whatever width the fixed columns leave over.
                                    const isFlexible = header.column.id === 'title' || header.column.id === 'url';
                                    return (
                                        <Table.ColumnHeader
                                            key={header.id}
                                            aria-sort={sorted ? SORT_LABELS[sorted] : undefined}
                                            style={isFlexible ? undefined : { width: header.column.getSize() }}
                                        >
                                            {header.column.id === 'selection' || !header.column.getCanSort() ? (
                                                label
                                            ) : (
                                                <SortButton
                                                    type="button"
                                                    onClick={header.column.getToggleSortingHandler()}
                                                    title={`Sort by ${String(header.column.columnDef.header).toLowerCase()}`}
                                                >
                                                    {label}
                                                    {sorted === 'asc' && <TriangleUpIcon boxSize={2.5} aria-hidden />}
                                                    {sorted === 'desc' && <TriangleDownIcon boxSize={2.5} aria-hidden />}
                                                </SortButton>
                                            )}
                                        </Table.ColumnHeader>
                                    );
                                })}
                            </Table.Row>
                        ))}
                        {hasFilters && (
                            <Table.Row>
                                {table.getLeafHeaders().map((header) => {
                                    const Filter = header.column.columnDef.meta?.Filter ?? TextColumnFilter;
                                    return (
                                        <Table.Cell key={header.id} py={1.5} borderColor="border">
                                            {header.column.getCanFilter() && <Filter column={header.column} />}
                                        </Table.Cell>
                                    );
                                })}
                            </Table.Row>
                        )}
                    </Table.Header>
                    <Table.Body>
                        {visibleRows.length === 0 && (
                            <Table.Row>
                                <Table.Cell colSpan={table.getLeafHeaders().length} textAlign="center" py={10}>
                                    <Text fontWeight="medium">
                                        {isFiltered || data.length > 0 ? 'No items match the filters' : emptyTitle}
                                    </Text>
                                    <Text color="fg.muted" mt={1}>
                                        {isFiltered || data.length > 0
                                            ? 'Change the filter text or clear the filters to see every item.'
                                            : emptyHint}
                                    </Text>
                                </Table.Cell>
                            </Table.Row>
                        )}
                        {visibleRows.map((row) => (
                            <Table.Row
                                key={row.id}
                                data-selected={row.getIsSelected() || undefined}
                                _hover={{ bg: 'bg.subtle' }}
                                css={{ '&[data-selected]': { background: 'var(--chakra-colors-brand-subtle)' } }}
                            >
                                {row.getAllCells().map((cell) => (
                                    <Table.Cell key={cell.id} whiteSpace="nowrap">
                                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                    </Table.Cell>
                                ))}
                            </Table.Row>
                        ))}
                    </Table.Body>
                </Table.Root>
            </Box>
            <Flex justifyContent="space-between" alignItems="center" gap={4} flexWrap="wrap" px={4} py={3}>
                <Box color="fg.muted" minW={0}>
                    {footerNote && <Box mb={1}>{footerNote}</Box>}
                    <Text whiteSpace="nowrap">
                        {totalLabels.listed}{' '}
                        <Text as="span" color="fg" fontWeight="medium">
                            {formatDurationCompact(subTotal)}
                        </Text>
                        <Text as="span" px={2} color="fg.subtle" aria-hidden>
                            ·
                        </Text>
                        {totalLabels.all}{' '}
                        <Text as="span" color="fg" fontWeight="medium">
                            {formatDurationCompact(sumTotal)}
                        </Text>
                    </Text>
                </Box>

                <TrackItemTablePager
                    {...{
                        gotoPage: table.setPageIndex,
                        canPreviousPage: table.getCanPreviousPage(),
                        previousPage: table.previousPage,
                        pageIndex: pagination.pageIndex,
                        pageSize: pagination.pageSize,
                        nextPage: table.nextPage,
                        canNextPage: table.getCanNextPage(),
                        pageCount: table.getPageCount(),
                        setPageSize: table.setPageSize,
                    }}
                />
            </Flex>
        </>
    );
};
