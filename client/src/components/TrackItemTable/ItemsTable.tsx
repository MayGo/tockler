import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    clockDuration,
    diffAndFormatShort,
    formatDurationCompact,
    formatDurationInternal,
    formatDurationTotal,
} from '../../utils';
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
import { cutDurationNote, pluralizeItems, TableButtonsProps } from './TrackItemTable.utils';
import { trackItemTableFeatures, TrackItemTableFeatures } from './trackItemTableFeatures';
import { TrackItemTablePager } from './TrackItemTablePager';

import { useMeasure } from '@uidotdev/usehooks';
import { format, isSameDay } from 'date-fns';
import { ITrackItem } from '../../@types/ITrackItem';
import { TIME_FORMAT } from '../../constants';
import { LuChevronsUpDown } from 'react-icons/lu';
import { TriangleDownIcon, TriangleUpIcon } from '../ui/icons';
import { ColorSwatch } from '../ColorSwatch';
import { SelectionBar } from '../SelectionBar';
import { SHORT_WINDOW } from '../../theme/theme.utils';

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
    /** What can be done with the ticked rows, e.g. Delete. Shown in the heading row while any row is ticked. */
    renderSelectionActions?: (items: ITrackItem[]) => React.ReactNode;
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
    /**
     * The range of time the list is limited to: its name for the note on a duration it cuts, e.g. "15:40–17:40",
     * and whether it is narrower than what is loaded, which the Duration column's heading then says.
     */
    listedRange?: { label: string; isNarrowed: boolean };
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

// A column that can be sorted and is not: a faint pair of arrows, so its heading reads as a control at rest.
// The filled triangle stays for the column the rows are sorted by.
const SortHint = () => (
    <Box as="span" display="inline-flex" color="fg.subtle" opacity={0.7} aria-hidden>
        <LuChevronsUpDown size={12} />
    </Box>
);

// Below this table width the begin and end times share one column, which leaves room for the title.
const COMPACT_BELOW = { oneDay: 780, manyDays: 900 };
// The width of "22 Oct, 17:04:53" at the table's text size, with the cell's padding.
const MANY_DAYS_BEGIN_WIDTH = 140;
// The Duration column: room for "23h 59m 59s", or for the longer heading over figures cut by the visible range.
const DURATION_WIDTH = { whole: 124, inRange: 172, inRangeNarrow: 156 };

// Title and URL share the width the other columns leave over. Past these widths in pixels every column grows in
// step, so a wide table keeps its proportions and the row's action stays at the right edge.
const FLEXIBLE_MAX: Record<string, number> = { title: 576, url: 320 };
// The tick box and the action keep their size at any table width.
const UTILITY_COLUMNS = new Set(['selection', 'actions']);

// The smallest page size on offer: a list no longer than this never needs paging.
const SMALLEST_PAGE = 10;

const SORT_LABELS = { asc: 'ascending', desc: 'descending' } as const;

// The heading row has one height, with the column names in it or with the bar for ticked rows, so the rows
// under it stay where they are when a box is ticked. The height is set here and the padding taken away; a sort
// button and the bar's buttons are both 24px high and fit either height.
const HEADING_CELL = { h: '9', py: '0', verticalAlign: 'middle', css: { [SHORT_WINDOW]: { height: '2rem' } } };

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
    renderSelectionActions,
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
    listedRange,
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
    const rangeName = listedRange?.label;
    const isRangeNarrowed = !!listedRange?.isNarrowed;

    const columns = useMemo<ColumnDef<TrackItemTableFeatures, ITrackItem>[]>(() => {
        const durationWidth = !isRangeNarrowed
            ? DURATION_WIDTH.whole
            : isCompact
              ? DURATION_WIDTH.inRangeNarrow
              : DURATION_WIDTH.inRange;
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
                        <ColorSwatch color={info.row.original.color} />
                        {itemKind === 'app' && <AppIcon app={info.row.original.app} color={info.row.original.color} />}
                        <OverflowTextCell value={info.getValue() as string} />
                    </Flex>
                ),
                // Wide enough in a narrow table for the swatch, the icon and a name the length of “Visual Studio Code”.
                size: isCompact ? 192 : 200,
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
                            <ColorSwatch color={color} />
                            {itemKind === 'app' && <AppIcon app={app} color={color} />}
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
                // Over several days the cell carries the date too ("22 Oct, 17:04:53"): as wide as that, no wider,
                // so the title keeps the rest.
                size: isOneDay ? 90 : MANY_DAYS_BEGIN_WIDTH,
                minSize: isOneDay ? 90 : MANY_DAYS_BEGIN_WIDTH,
                maxSize: isOneDay ? 90 : MANY_DAYS_BEGIN_WIDTH,
            },
            {
                header: 'End',
                accessorKey: 'endDate',
                cell: (context) =>
                    !isOneDay && isSameDay(context.row.original.beginDate, context.row.original.endDate)
                        ? format(context.row.original.endDate, TIME_FORMAT)
                        : dateToValue(context),
                enableColumnFilter: false,
                size: 90,
                minSize: 90,
                maxSize: isOneDay ? 90 : MANY_DAYS_BEGIN_WIDTH,
            },
            {
                id: 'duration',
                // Says so when the figures are the parts inside a range narrower than the loaded day or days.
                header: isRangeNarrowed ? 'Duration in range' : 'Duration',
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
                    // the table, and then its full length in the quiet colour: "11m 24s of 22m 32s". A mark in
                    // place of the second figure left sighted readers nothing to read; the tooltip and the
                    // cell's name still give the range.
                    const inRange = formatDurationInternal(counted) || '<1s';
                    const note = cutDurationNote({ inRange, full, range: rangeName });
                    return (
                        <Tooltip content={note}>
                            <Box as="span" display={isCompact ? 'block' : 'inline'} aria-label={note}>
                                {inRange}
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
                meta: { align: 'right' },
                // As wide as its heading needs: "Duration in range" is longer than any figure under it.
                size: durationWidth,
                minSize: durationWidth,
                maxSize: durationWidth,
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
                                      {/* One format down the column and one line a row; the Duration column
                                          and the tooltip have the seconds. */}
                                      {`${format(beginDate, 'HH:mm')}–${format(endDate, 'HH:mm')}`}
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
        rangeName,
        isRangeNarrowed,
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
    const fullLength = (item: ITrackItem) => clockDuration(item.beginDate, item.endDate);
    const rowDurations = filteredItems.map(countedDuration ?? fullLength);
    const subTotal = rowDurations.reduce((total, duration) => total + duration, 0);

    // Get the selected rows information for buttons/actions
    const selectedRows = table.getSelectedRowModel().rows;
    const hasSelection = selectedRows.length > 0;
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
            {/* The app filter and the buttons that undo filters and sorting sit beside the tabs, not in a row of
                their own. */}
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
                    {/* The widths are set on the columns, not on the heading cells. The table's layout is fixed:
                        without these it takes its widths from the first row, and the bar for ticked rows is one
                        cell across most of that row. */}
                    <Table.ColumnGroup>
                        {leafColumns.map((column) => (
                            <Table.Column key={column.id} style={{ width: columnWidth(column) }} />
                        ))}
                    </Table.ColumnGroup>
                    {/* Column headings and a sort mark over no rows would promise a list that is not there. */}
                    <Table.Header display={visibleRows.length === 0 && !hasSelection ? 'none' : undefined}>
                        {table.getHeaderGroups().map((headerGroup) => (
                            <Table.Row key={headerGroup.id} bg={hasSelection ? 'brand.subtle' : undefined}>
                                {headerGroup.headers
                                    .filter((header) => isShown(header.column.id))
                                    // While rows are ticked the tick box stays and the bar stands for the names.
                                    .filter((header) => !hasSelection || header.column.id === 'selection')
                                    .map((header) => {
                                        const sorted = header.column.getIsSorted();
                                        const label = flexRender(header.column.columnDef.header, header.getContext());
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
                                                    {...HEADING_CELL}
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
                                                            {!sorted && <SortHint />}
                                                        </SortButton>
                                                    )}
                                                    {/* Two headings over the one stacked cell of a narrow table,
                                                        each a sort button with its own mark, as in the wide table. */}
                                                    {sharesNameColumn && (
                                                        <SortButton
                                                            type="button"
                                                            ml={2}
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
                                                            {!nameSorted && <SortHint />}
                                                        </SortButton>
                                                    )}
                                                </Table.ColumnHeader>
                                            </React.Fragment>
                                        );
                                    })}
                                {hasSelection && (
                                    // A plain cell: as a heading it would be read out as the name of every
                                    // column under it. It starts where the first column name starts.
                                    <Table.Cell colSpan={leafColumns.length - 1} ps={2} pe={4} {...HEADING_CELL}>
                                        <SelectionBar
                                            label="Actions for the selected rows"
                                            counted={String(selectedRows.length)}
                                            size="xs"
                                            onClear={() => setRowSelection({})}
                                        >
                                            {renderSelectionActions?.(selectedRows.map((row) => row.original))}
                                        </SelectionBar>
                                    </Table.Cell>
                                )}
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
                                {formatDurationTotal(subTotal, rowDurations)}
                            </Text>
                            {!countedDuration && totalLabels.all && (
                                <>
                                    {' · '}
                                    {totalLabels.all}{' '}
                                    <Text as="span" color="fg" fontWeight="medium">
                                        {/* Every page of the results: the same figure as above the list, to the minute. */}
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
