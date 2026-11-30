import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useColorModeValue } from '../ui/color-mode';
import { diffAndFormatShort, formatDurationInternal } from '../../utils';
import { Box, Button, Flex, Table } from '@chakra-ui/react';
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

import { Portal } from '@chakra-ui/react';
import { DATE_TIME_FORMAT } from '../../constants';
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
}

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
}: ItemsTableProps) => {
    const dateToValue = useCallback(
        ({ cell }) => format(cell.getValue() as number, isOneDay ? TIME_FORMAT : DATE_TIME_FORMAT),
        [isOneDay],
    );

    const columns = useMemo<ColumnDef<TrackItemTableFeatures, ITrackItem>[]>(
        () => [
            {
                id: 'selection',
                header: ({ table }) => (
                    <IndeterminateCheckbox
                        checked={table.getIsAllRowsSelected()}
                        // v9 reports "some" as true even when every row is selected.
                        indeterminate={table.getIsSomeRowsSelected() && !table.getIsAllRowsSelected()}
                        onChange={(e) => table.toggleAllRowsSelected(e.target.checked)}
                    />
                ),
                cell: ({ row }) => (
                    <IndeterminateCheckbox
                        checked={row.getIsSelected()}
                        disabled={!row.getCanSelect()}
                        indeterminate={row.getIsSomeSelected()}
                        onChange={(e) => row.toggleSelected(e.target.checked)}
                    />
                ),
                enableSorting: false,
                size: 10,
                minSize: 10,
                maxSize: 10,
            },
            {
                header: 'App',
                accessorKey: 'app',
                filterFn: 'equalsString',
                enableColumnFilter: !isSearchTable,
                meta: {
                    Filter: SelectColumnFilter,
                },
                size: 100,
                minSize: 100,
                maxSize: 120,
            },
            {
                header: 'Title',
                accessorKey: 'title',
                cell: (info) => <OverflowTextCell value={info.getValue() as string} />,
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
                size: 80,
                minSize: 80,
                maxSize: 120,
            },
            {
                header: 'End',
                accessorKey: 'endDate',
                cell: dateToValue,
                enableColumnFilter: false,
                size: 80,
                minSize: 80,
                maxSize: 120,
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
                size: 60,
                minSize: 60,
                maxSize: 80,
            },
            ...extraColumns,
        ],
        [extraColumns, dateToValue, manualSortBy, isSearchTable],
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
    const filterRowBg = useColorModeValue('gray.200', 'gray.600');
    const isFiltered = columnFilters.length > 0;
    const visibleRows = table.getRowModel().rows;

    return (
        <>
            <Portal container={resetButtonsRef}>
                {customTableButtons && React.cloneElement(customTableButtons, tableButtonsProps)}
            </Portal>

            <Table.Root>
                <Table.Header>
                    {table.getHeaderGroups().map((headerGroup) => (
                        <Table.Row key={headerGroup.id}>
                            {headerGroup.headers.map((header) => (
                                <Table.ColumnHeader
                                    key={header.id}
                                    style={{
                                        minWidth: header.column.getSize(),
                                        width: header.column.getSize(),
                                        maxWidth: header.column.columnDef.maxSize,
                                    }}
                                >
                                    {header.column.id === 'selection' ? (
                                        flexRender(header.column.columnDef.header, header.getContext())
                                    ) : (
                                        <Flex alignItems="center">
                                            {header.column.getCanSort() ? (
                                                <Button
                                                    variant="ghost"
                                                    fontWeight="bold"
                                                    px={2}
                                                    gap={0}
                                                    ml={-2}
                                                    onClick={header.column.getToggleSortingHandler()}
                                                >
                                                    {flexRender(header.column.columnDef.header, header.getContext())}
                                                    <Box pl="2">
                                                        {{
                                                            asc: <TriangleUpIcon aria-label="sorted ascending" />,
                                                            desc: <TriangleDownIcon aria-label="sorted descending" />,
                                                        }[header.column.getIsSorted() as string] ?? null}
                                                    </Box>
                                                </Button>
                                            ) : (
                                                <Button variant="ghost" fontWeight="bold" px={2} ml={-2} disabled>
                                                    {flexRender(header.column.columnDef.header, header.getContext())}
                                                </Button>
                                            )}
                                        </Flex>
                                    )}
                                </Table.ColumnHeader>
                            ))}
                        </Table.Row>
                    ))}
                    {hasFilters && (
                        <Table.Row bg={filterRowBg}>
                            {table.getLeafHeaders().map((header) => {
                                const Filter = header.column.columnDef.meta?.Filter ?? TextColumnFilter;
                                return (
                                    <Table.ColumnHeader
                                        key={header.id}
                                        py={2}
                                        textTransform="none"
                                        letterSpacing="normal"
                                        fontWeight="normal"
                                    >
                                        {header.column.getCanFilter() && <Filter column={header.column} />}
                                    </Table.ColumnHeader>
                                );
                            })}
                        </Table.Row>
                    )}
                </Table.Header>
                <Table.Body>
                    {visibleRows.length === 0 && (
                        <Table.Row>
                            <Table.Cell
                                colSpan={table.getLeafHeaders().length}
                                textAlign="center"
                                color="gray.500"
                                py={8}
                            >
                                {isFiltered || data.length > 0 ? 'No items match the filters.' : 'No items.'}
                            </Table.Cell>
                        </Table.Row>
                    )}
                    {visibleRows.map((row) => (
                        <Table.Row key={row.id}>
                            {row.getAllCells().map((cell) => (
                                <Table.Cell key={cell.id}>
                                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                </Table.Cell>
                            ))}
                        </Table.Row>
                    ))}
                </Table.Body>
            </Table.Root>
            <Box display="flex" justifyContent="end" alignItems="center" pt={5}>
                {footerNote && (
                    <Box pr={5} color="gray.500" fontSize="sm">
                        {footerNote}
                    </Box>
                )}
                <Box pr={5} whiteSpace={'nowrap'}>
                    {formatDurationInternal(subTotal)} / <b>{formatDurationInternal(sumTotal)}</b>
                </Box>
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
        </>
    );
};
