import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { diffAndFormatShort, formatDurationCompact, formatDurationInternal } from '../../utils';
import { Box, Button, Flex, Table, Text } from '@chakra-ui/react';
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
import { AppIcon } from '../AppIcon';
import { Tooltip } from '../ui/tooltip';
import { DATE_TIME_DISPLAY_FORMAT, DATE_TIME_DISPLAY_FORMAT_SHORT } from '../../constants';
import { IndeterminateCheckbox } from './IndeterminateCheckbox';
import { OverflowTextCell } from './OverflowText';
import { SelectColumnFilter } from './SelectColumnFilter';
import { pluralizeItems, TableButtonsProps } from './TrackItemTable.utils';
import { trackItemTableFeatures, TrackItemTableFeatures } from './trackItemTableFeatures';
import { TrackItemTablePager } from './TrackItemTablePager';

import { useMeasure } from '@uidotdev/usehooks';
import { differenceInMilliseconds, format, isSameDay } from 'date-fns';
import { ITrackItem } from '../../@types/ITrackItem';
import { TIME_FORMAT } from '../../constants';
import { TriangleDownIcon, TriangleUpIcon } from '../ui/icons';

declare module '@tanstack/react-table' {
    interface ColumnMeta<TFeatures extends TableFeatures, TData extends RowData, TValue> {
        Filter?: React.ComponentType<{ column: Column<TFeatures, TData, TValue> }>;
        align?: 'right' | 'center';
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
    /** What the rows are: recorded apps, or tasks the user logged. Sets the column names. */
    itemKind?: 'app' | 'task';
    /** How much of an item counts towards the first total, e.g. only the part inside the visible range. */
    countedDuration?: (item: ITrackItem) => number;
    /** Offered under the message when there is nothing to list at all, e.g. a wider search. */
    emptyAction?: React.ReactNode;
    /** Opens a row's item; with it, the whole row is a click target. */
    onRowActivate?: (item: ITrackItem) => void;
    /** A row to mark, e.g. the item opened from a search result. */
    focusedItemId?: number | null;
}

// Columns of times and durations use tabular figures so their digits line up down the table.
const NUMERIC_COLUMNS = new Set(['beginDate', 'endDate', 'duration']);

const COLUMN_NAMES = {
    app: { name: 'App', title: 'Title', all: 'All apps' },
    task: { name: 'Task', title: 'Description', all: 'All tasks' },
};

// Below this table width the begin and end times share one column, which leaves room for the title.
const COMPACT_BELOW = { oneDay: 780, manyDays: 900 };

// Title and URL share the width the other columns leave over. Past these widths in pixels every column grows in
// step, so a wide table keeps its proportions and the row's action stays at the right edge.
const FLEXIBLE_MAX: Record<string, number> = { title: 576, url: 320 };
// The tick box and the action keep their size at any table width.
const UTILITY_COLUMNS = new Set(['selection', 'actions']);

// The smallest page size on offer: a list no longer than this never needs paging.
const SMALLEST_PAGE = 10;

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
        // In a right-aligned column the label ends where the values end.
        '&[data-align="right"]': { ml: '0', mr: '-1.5' },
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
    totalLabels = { listed: 'Total of the listed items', all: '' },
    emptyTitle = 'Nothing recorded in the visible range',
    emptyHint = 'Widen the visible range or pick another day.',
    highlightText,
    itemKind = 'app',
    emptyAction,
    onRowActivate,
    focusedItemId,
    countedDuration,
}: ItemsTableProps) => {
    const [wrapperRef, { width: wrapperWidth }] = useMeasure();
    const isCompact = (wrapperWidth ?? Infinity) < (isOneDay ? COMPACT_BELOW.oneDay : COMPACT_BELOW.manyDays);
    const names = COLUMN_NAMES[itemKind];
    const tableWidth = wrapperWidth ?? 0;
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

    const columns = useMemo<ColumnDef<TrackItemTableFeatures, ITrackItem>[]>(() => {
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
                        aria-label={`Select ${row.original.app}, ${row.original.title || 'no title'}, ${format(row.original.beginDate, TIME_FORMAT)}`}
                    />
                ),
                enableSorting: false,
                size: 44,
                minSize: 44,
                maxSize: 44,
            },
            {
                header: names.name,
                accessorKey: 'app',
                filterFn: 'equalsString',
                enableColumnFilter: !isSearchTable,
                meta: {
                    Filter: SelectColumnFilter,
                },
                cell: (info) => (
                    <Flex alignItems="center" gap={isCompact ? 1.5 : 2} minW={0}>
                        <Box
                            w="10px"
                            h="10px"
                            borderRadius="2px"
                            flexShrink={0}
                            bg={info.row.original.color || 'border.emphasized'}
                            aria-hidden
                        />
                        {itemKind === 'app' && <AppIcon app={info.row.original.app} />}
                        <OverflowTextCell value={info.getValue() as string} />
                    </Flex>
                ),
                // Wide enough in a narrow table for the swatch, the icon and a name the length of “Visual Studio Code”.
                size: isCompact ? 192 : 216,
                minSize: 120,
                maxSize: 216,
            },
            {
                header: names.title,
                accessorKey: 'title',
                cell: (info) => {
                    const { app, color } = info.row.original;
                    const title = info.getValue() as string;
                    if (!isCompact) {
                        return <OverflowTextCell value={title} highlight={highlightText} />;
                    }
                    // A narrow table has one column for both: the line that tells rows apart on top, the other
                    // under it. Every row is two lines high and a title gets the width of two columns.
                    const [primary, secondary] = itemKind === 'app' ? [title, app] : [app, title];
                    return (
                        <Flex alignItems="center" gap={2.5} minW={0}>
                            <Box
                                w="10px"
                                h="10px"
                                borderRadius="2px"
                                flexShrink={0}
                                bg={color || 'border.emphasized'}
                                aria-hidden
                            />
                            {itemKind === 'app' && <AppIcon app={app} />}
                            <Box minW={0} flex="1">
                                <OverflowTextCell
                                    value={primary || (itemKind === 'app' ? app : '')}
                                    highlight={itemKind === 'app' ? highlightText : undefined}
                                />
                                <OverflowTextCell
                                    value={primary ? secondary : 'No window title'}
                                    highlight={itemKind === 'task' ? highlightText : undefined}
                                    textStyle="xs"
                                    color="fg.muted"
                                />
                            </Box>
                        </Flex>
                    );
                },
                // The page's own title filter narrows the list; the table has no second one.
                enableColumnFilter: false,
                size: 250,
                minSize: 100,
                maxSize: 500,
            },
            {
                header: 'URL',
                accessorKey: 'url',
                cell: (info) => <OverflowTextCell value={info.getValue() as string} />,
                enableColumnFilter: false,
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
                cell: (context) =>
                    !isOneDay && isSameDay(context.row.original.beginDate, context.row.original.endDate)
                        ? format(context.row.original.endDate, TIME_FORMAT)
                        : dateToValue(context),
                enableColumnFilter: false,
                size: isOneDay ? 90 : 100,
                minSize: isOneDay ? 90 : 100,
                maxSize: isOneDay ? 90 : 160,
            },
            {
                id: 'duration',
                header: 'Duration',
                // Sort by the number of milliseconds, not by the formatted text.
                accessorFn: (record: ITrackItem) => countedDuration?.(record) ?? record.endDate - record.beginDate,
                // The formatter drops sub-second remainders, leaving very short items blank.
                cell: ({ row }) => {
                    const { beginDate, endDate } = row.original;
                    const full = diffAndFormatShort(beginDate, endDate) || '<1s';
                    const counted = countedDuration?.(row.original);
                    if (counted === undefined || endDate - beginDate - counted < 1000) {
                        return full;
                    }
                    // An item that runs past the listed range shows the part inside it, like the totals above
                    // the table, and then its full length: "11m 24s of 22m 31s".
                    const note = `${formatDurationInternal(counted) || '<1s'} of this item is in the visible range. The whole item lasted ${full}.`;
                    return (
                        <Tooltip content={note}>
                            <Box as="span" display={isCompact ? 'block' : 'inline'} aria-label={note}>
                                {formatDurationInternal(counted) || '<1s'}
                                <Box
                                    as="span"
                                    color="fg.muted"
                                    display={isCompact ? 'block' : 'inline'}
                                    textStyle={isCompact ? 'xs' : undefined}
                                >
                                    {isCompact ? '' : ' '}of {full}
                                </Box>
                            </Box>
                        </Tooltip>
                    );
                },
                enableColumnFilter: false,
                enableSorting: !manualSortBy,
                meta: { align: 'right' },
                // Room for an item that runs past the range: the part inside it and its full length.
                size: isCompact || !countedDuration ? 124 : 168,
                minSize: isCompact || !countedDuration ? 124 : 168,
                maxSize: isCompact || !countedDuration ? 124 : 168,
            },
            ...extraColumns,
        ];
        // Most apps never report a URL; the column only appears when some listed item has one.
        const key = (column: ColumnDef<TrackItemTableFeatures, ITrackItem>) =>
            'accessorKey' in column ? column.accessorKey : undefined;
        const visible = all.filter((column) => hasUrls || key(column) !== 'url');
        if (!isCompact) {
            return visible;
        }
        // One "Time" column in place of Begin and End. It sorts by end time, like the default order.
        return visible
            .filter((column) => key(column) !== 'beginDate')
            .map((column) =>
                key(column) === 'endDate'
                    ? {
                          ...column,
                          header: 'Time',
                          // Minutes are enough when space is short; the tooltip has the seconds.
                          cell: ({ row }) => {
                              const { beginDate, endDate } = row.original;
                              const day = isOneDay ? '' : `${format(beginDate, 'd MMM')}, `;
                              return (
                                  <span
                                      title={`${format(beginDate, DATE_TIME_DISPLAY_FORMAT)} – ${format(endDate, TIME_FORMAT)}`}
                                  >
                                      {day}
                                      {/* An item inside one minute would read as the same time twice: it gets both
                                          ends to the second, on the row's two lines. */}
                                      {format(beginDate, 'HH:mm') === format(endDate, 'HH:mm') ? (
                                          // The two lines take the height of a title over an app name, so
                                          // every row stays the same height.
                                          <Box
                                              as="span"
                                              display="inline-block"
                                              lineHeight="1.125rem"
                                              verticalAlign="middle"
                                          >
                                              {format(beginDate, TIME_FORMAT)}–
                                              <br />
                                              {format(endDate, TIME_FORMAT)}
                                          </Box>
                                      ) : (
                                          `${format(beginDate, 'HH:mm')}–${format(endDate, 'HH:mm')}`
                                      )}
                                  </span>
                              );
                          },
                          size: isOneDay ? 110 : 150,
                          minSize: isOneDay ? 110 : 150,
                          maxSize: isOneDay ? 110 : 150,
                      }
                    : column,
            );
    }, [
        extraColumns,
        dateToValue,
        manualSortBy,
        isSearchTable,
        isOneDay,
        hasUrls,
        highlightText,
        isCompact,
        names,
        countedDuration,
        itemKind,
    ]);

    const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
    const [sorting, setSorting] = useState<SortingState>(defaultSorting);
    const [rowSelection, setRowSelection] = useState({});
    const [pagination, setPagination] = useState<PaginationState>({
        pageIndex: controlledPageIndex || 0,
        // Search lists long result sets; a day on the timeline is shorter.
        pageSize: 20,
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
    const filteredItems = table.getFilteredRowModel().rows.map((row) => row.original);
    const fullLength = (item: ITrackItem) => differenceInMilliseconds(item.endDate, item.beginDate);
    const sum = (items: ITrackItem[], duration: (item: ITrackItem) => number) =>
        items.reduce((total, item) => total + duration(item), 0);
    const subTotal = sum(filteredItems, countedDuration ?? fullLength);

    // Get the selected rows information for buttons/actions
    const selectedRows = table.getSelectedRowModel().rows;
    const tableButtonsProps: TableButtonsProps = {
        selectedFlatRows: selectedRows,
        selectedRowIds: Object.fromEntries(selectedRows.map((row) => [row.id, true])),
        setAllFilters: () => setColumnFilters([]),
        // With nothing listed, the empty state carries the Clear filters button.
        hasActiveFilters: columnFilters.length > 0 && table.getRowModel().rows.length > 0,
        isDefaultSorting: sorting.length === 1 && sorting[0].id === 'endDate' && sorting[0].desc,
        setSortBy: (sortByState: SortingState) => setSorting(sortByState),
        pageIndex: pagination.pageIndex,
        pageSize: pagination.pageSize,
        fetchData,
    };

    const isFiltered = columnFilters.length > 0;
    const visibleRows = table.getRowModel().rows;

    // A narrow table shows the name inside the title column. The name's column stays in the table's model, so it
    // can still be sorted and filtered.
    const isShown = (columnId: string) => !(isCompact && columnId === 'app');
    const leafColumns = table.getAllLeafColumns().filter((column) => isShown(column.id));
    const widthOf = (ids: (id: string) => boolean, size: (column: (typeof leafColumns)[number]) => number) =>
        leafColumns.filter((column) => ids(column.id)).reduce((total, column) => total + size(column), 0);
    const utilityWidth = widthOf(
        (id) => UTILITY_COLUMNS.has(id),
        (column) => column.getSize(),
    );
    const naturalWidth = widthOf(
        (id) => !UTILITY_COLUMNS.has(id),
        (column) => FLEXIBLE_MAX[column.id] ?? column.getSize(),
    );
    // Above 1 the title has reached its readable width and all the columns widen together.
    const scale = naturalWidth > 0 ? Math.max(1, (tableWidth - utilityWidth) / naturalWidth) : 1;
    const hasSpareWidth = scale > 1;
    const columnWidth = (column: (typeof leafColumns)[number]): number | undefined => {
        if (UTILITY_COLUMNS.has(column.id)) {
            return column.getSize();
        }
        const flexibleMax = FLEXIBLE_MAX[column.id];
        if (flexibleMax) {
            return hasSpareWidth ? Math.floor(flexibleMax * scale) : undefined;
        }
        return Math.floor(column.getSize() * scale);
    };
    // The second way to sort a narrow table's shared column: by the name shown under each title.
    const nameColumn = table.getColumn('app');
    const listedCount = table.getFilteredRowModel().rows.length;

    return (
        <>
            {/* Filters and the actions for ticked rows sit beside the tabs, not in a row of their own. */}
            <Portal container={resetButtonsRef}>
                <Flex alignItems="center" gap={2}>
                    {customTableButtons && React.cloneElement(customTableButtons, tableButtonsProps)}
                    {table.getLeafHeaders().map((header) => {
                        const Filter = header.column.columnDef.meta?.Filter;
                        return Filter && header.column.getCanFilter() ? (
                            <Filter key={header.id} column={header.column} />
                        ) : null;
                    })}
                </Flex>
            </Portal>

            {footerNote && (
                <Box
                    px={4}
                    py={2}
                    bg="brand.subtle"
                    color="fg"
                    borderBottomWidth="1px"
                    borderColor="border"
                    role="status"
                >
                    {footerNote}
                </Box>
            )}
            <Box overflowX="auto" ref={wrapperRef}>
                <Table.Root size="md" minW={isCompact ? '34rem' : isOneDay ? '40rem' : '50rem'}>
                    {/* Column headings and a sort mark over no rows would promise a list that is not there. */}
                    <Table.Header display={visibleRows.length === 0 ? 'none' : undefined}>
                        {table.getHeaderGroups().map((headerGroup) => (
                            <Table.Row key={headerGroup.id}>
                                {headerGroup.headers
                                    .filter((header) => isShown(header.column.id))
                                    .map((header) => {
                                        const sorted = header.column.getIsSorted();
                                        const label = flexRender(header.column.columnDef.header, header.getContext());
                                        const width = columnWidth(header.column);
                                        const nameSorted = nameColumn?.getIsSorted();
                                        const sharesNameColumn =
                                            isCompact && header.column.id === 'title' && nameColumn;
                                        return (
                                            <React.Fragment key={header.id}>
                                                <Table.ColumnHeader
                                                    aria-sort={
                                                        sorted
                                                            ? SORT_LABELS[sorted]
                                                            : sharesNameColumn && nameSorted
                                                              ? SORT_LABELS[nameSorted]
                                                              : undefined
                                                    }
                                                    textAlign={header.column.columnDef.meta?.align}
                                                    // In the shared column the labels start where the text does.
                                                    pl={
                                                        sharesNameColumn
                                                            ? itemKind === 'app'
                                                                ? '3.375rem'
                                                                : '1.75rem'
                                                            : undefined
                                                    }
                                                    style={width === undefined ? undefined : { width }}
                                                >
                                                    {header.column.id === 'selection' &&
                                                    visibleRows.length === 0 ? null : header.column.id ===
                                                          'selection' || !header.column.getCanSort() ? (
                                                        label
                                                    ) : (
                                                        <SortButton
                                                            type="button"
                                                            data-align={header.column.columnDef.meta?.align}
                                                            onClick={header.column.getToggleSortingHandler()}
                                                            title={`Sort by ${String(header.column.columnDef.header).toLowerCase()}`}
                                                        >
                                                            {label}
                                                            {sorted === 'asc' && (
                                                                <TriangleUpIcon boxSize={2.5} aria-hidden />
                                                            )}
                                                            {sorted === 'desc' && (
                                                                <TriangleDownIcon boxSize={2.5} aria-hidden />
                                                            )}
                                                        </SortButton>
                                                    )}
                                                    {sharesNameColumn && (
                                                        <Text as="span" color="fg.subtle" mx={1} aria-hidden>
                                                            ·
                                                        </Text>
                                                    )}
                                                    {/* One heading, "Title · App", over the one stacked cell; either word sorts. */}
                                                    {sharesNameColumn && (
                                                        <SortButton
                                                            type="button"
                                                            ml={0}
                                                            onClick={nameColumn.getToggleSortingHandler()}
                                                            title={`Sort by ${names.name.toLowerCase()}`}
                                                        >
                                                            {names.name}
                                                            {nameSorted === 'asc' && (
                                                                <TriangleUpIcon boxSize={2.5} aria-hidden />
                                                            )}
                                                            {nameSorted === 'desc' && (
                                                                <TriangleDownIcon boxSize={2.5} aria-hidden />
                                                            )}
                                                        </SortButton>
                                                    )}
                                                </Table.ColumnHeader>
                                            </React.Fragment>
                                        );
                                    })}
                            </Table.Row>
                        ))}
                    </Table.Header>
                    <Table.Body>
                        {visibleRows.length === 0 && (
                            <Table.Row>
                                <Table.Cell colSpan={leafColumns.length} textAlign="center" py={10}>
                                    <Text fontWeight="medium">
                                        {isFiltered || data.length > 0 ? 'No items match the filters' : emptyTitle}
                                    </Text>
                                    <Text color="fg.muted" mt={1}>
                                        {isFiltered || data.length > 0
                                            ? 'Change the filter text or clear the filters to see every item.'
                                            : emptyHint}
                                    </Text>
                                    <Box mt={3}>
                                        {isFiltered ? (
                                            <Button variant="outline" onClick={() => setColumnFilters([])}>
                                                Clear filters
                                            </Button>
                                        ) : (
                                            emptyAction
                                        )}
                                    </Box>
                                </Table.Cell>
                            </Table.Row>
                        )}
                        {visibleRows.map((row) => (
                            <Table.Row
                                key={row.id}
                                data-selected={row.getIsSelected() || undefined}
                                data-opened={
                                    focusedItemId != null && row.original.id === focusedItemId ? '' : undefined
                                }
                                _hover={{ bg: 'bg.subtle' }}
                                cursor={onRowActivate ? 'pointer' : undefined}
                                // A click anywhere in the row opens it; the row's own controls keep their meaning.
                                onClick={
                                    onRowActivate
                                        ? (event) => {
                                              const target = event.target as HTMLElement;
                                              if (!target.closest('button, input, a, label')) {
                                                  onRowActivate(row.original);
                                              }
                                          }
                                        : undefined
                                }
                                css={{
                                    '&[data-selected]': { background: 'var(--chakra-colors-brand-subtle)' },
                                    '&[data-opened]': {
                                        background: 'var(--chakra-colors-brand-subtle)',
                                        boxShadow: 'inset 3px 0 0 var(--chakra-colors-brand-solid)',
                                    },
                                }}
                            >
                                {row
                                    .getAllCells()
                                    .filter((cell) => isShown(cell.column.id))
                                    .map((cell) => (
                                        <React.Fragment key={cell.id}>
                                            <Table.Cell
                                                whiteSpace="nowrap"
                                                // The action button is taller than a line of text; less padding keeps the row height.
                                                py={cell.column.id === 'actions' ? 1 : isCompact ? 1.5 : undefined}
                                                textAlign={cell.column.columnDef.meta?.align}
                                                fontVariantNumeric={
                                                    NUMERIC_COLUMNS.has(cell.column.id) ? 'tabular-nums' : undefined
                                                }
                                            >
                                                {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                            </Table.Cell>
                                        </React.Fragment>
                                    ))}
                            </Table.Row>
                        ))}
                    </Table.Body>
                </Table.Root>
            </Box>
            <Flex
                justifyContent="space-between"
                alignItems="center"
                gap={4}
                flexWrap="wrap"
                px={4}
                py={3}
                display={visibleRows.length === 0 && table.getPageCount() <= 1 ? 'none' : 'flex'}
            >
                <Text color="fg.muted" minW={0}>
                    {visibleRows.length === 0 ? null : (
                        <>
                            {isFiltered && `${listedCount} of ${pluralizeItems(data.length)} · `}
                            {totalLabels.listed}{' '}
                            <Text as="span" color="fg" fontWeight="medium">
                                {formatDurationCompact(subTotal)}
                            </Text>
                            {!countedDuration && totalLabels.all && (
                                <>
                                    {' · '}
                                    {totalLabels.all}{' '}
                                    <Text as="span" color="fg" fontWeight="medium">
                                        {formatDurationCompact(sumTotal)}
                                    </Text>
                                </>
                            )}
                        </>
                    )}
                </Text>

                {/* One short page needs no page controls, only its totals. */}
                {(table.getPageCount() > 1 || listedCount > SMALLEST_PAGE) && (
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
                )}
            </Flex>
        </>
    );
};
