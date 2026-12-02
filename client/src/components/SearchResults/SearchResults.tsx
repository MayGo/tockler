import { IconButton } from '@chakra-ui/react';

import { Tooltip } from '../ui/tooltip';
import { SHORT_WINDOW } from '../../theme/theme.utils';
import { ColumnDef } from '@tanstack/react-table';
import { DateTime } from 'luxon';
import { memo, useContext } from 'react';
import { LuChartGantt } from 'react-icons/lu';
import { useNavigate } from 'react-router-dom';

import { ITrackItem } from '../../@types/ITrackItem';
import { SearchResultI } from '../../services/trackItem.api';
import { useStoreActions } from '../../store/easyPeasy';
import { ItemsTable } from '../TrackItemTable/ItemsTable';
import { defaultTableButtonsProps } from '../TrackItemTable/TrackItemTable.utils';
import { TrackItemTableFeatures } from '../TrackItemTable/trackItemTableFeatures';
import { SearchDeleteButtons } from './SearchDeleteButtons';
import { FromSearchState, SearchSnapshotContext } from './searchReturn';

const STEP_MS = 5 * 60 * 1000;
const MARGIN_MS = 10 * 60 * 1000;

/** The item with some of what came before and after it, from and to a whole five minutes. */
const rangeAround = (beginDate: number, endDate: number): DateTime[] => [
    DateTime.fromMillis(Math.floor((beginDate - MARGIN_MS) / STEP_MS) * STEP_MS),
    DateTime.fromMillis(Math.ceil((endDate + MARGIN_MS) / STEP_MS) * STEP_MS),
];

const ActionCell = ({ cell }) => {
    const { id, beginDate, endDate, title } = cell.row.original;

    const loadTimerange = useStoreActions((state) => state.loadTimerange);
    const setVisibleTimerange = useStoreActions((state) => state.setVisibleTimerange);
    const setLiveView = useStoreActions((state) => state.setLiveView);

    const navigate = useNavigate();
    const searchSnapshot = useContext(SearchSnapshotContext);

    const goToTimelinePage = (record) => {
        const beginDateTime = DateTime.fromMillis(record.beginDate);
        loadTimerange([beginDateTime.startOf('day'), beginDateTime.endOf('day')]);
        setVisibleTimerange(rangeAround(record.beginDate, record.endDate));
        // Live view would move the range back to now. The opened item is marked; what surrounds it stays as it is.
        setLiveView(false);
        const state: FromSearchState = {
            fromSearch: searchSnapshot ?? undefined,
            openedItem: { id: record.id, title: record.title ?? '' },
        };
        void navigate('/app/timeline', { state });
    };

    return (
        <Tooltip
            content="Show on timeline"
            positioning={{
                placement: 'left',
            }}
        >
            <IconButton
                variant="ghost"
                size="xs"
                h={7}
                minW={7}
                // A short window has 32px rows; the button shrinks with them.
                // Quiet in a column of twenty; full ink on the row being pointed at and on focus.
                color="fg.muted"
                _hover={{ color: 'fg' }}
                _focusVisible={{ color: 'fg' }}
                css={{
                    '& svg': { width: '1rem', height: '1rem' },
                    [SHORT_WINDOW]: { height: '1.5rem', minWidth: '1.5rem' },
                }}
                // The title sets one row's button apart from the next for screen readers.
                aria-label={`Show on timeline: ${title || 'no title'}, ${DateTime.fromMillis(beginDate).toFormat('d MMM, HH:mm:ss')}`}
                onClick={() => goToTimelinePage({ id, beginDate, endDate, title })}
            >
                {/* The Timeline page's own icon, as in the header: a jump to a page carries that page's icon. */}
                <LuChartGantt />
            </IconButton>
        </Tooltip>
    );
};

const extraColumns: ColumnDef<TrackItemTableFeatures, ITrackItem>[] = [
    {
        id: 'actions',
        // The column's one action: show the item on its day in the timeline.
        header: 'Timeline',
        // The heading sits over its icon.
        meta: { align: 'center' },
        enableColumnFilter: false,
        enableSorting: false,
        cell: ActionCell,
        size: 76,
        minSize: 76,
        maxSize: 76,
    },
];

interface SearchResultsProps {
    searchResult: SearchResultI;
    fetchData: (params: { pageSize: number; pageIndex: number; sortBy: { id: string; desc: boolean }[] }) => void;
    pageIndex: number;
    resetButtonsRef: React.RefObject<HTMLDivElement>;
    refreshData: () => void;
    searchText?: string;
    /** Offered when a search finds nothing. */
    emptyAction?: React.ReactNode;
}

const SearchResultsPlain = ({
    searchResult,
    fetchData,
    pageIndex,
    resetButtonsRef,
    refreshData,
    searchText,
    emptyAction,
}: SearchResultsProps) => {
    return (
        <ItemsTable
            data={searchResult.data || []}
            isOneDay={false}
            isSearchTable
            fetchData={fetchData}
            pageCount={searchResult.total}
            pageIndex={pageIndex}
            extraColumns={extraColumns}
            sumTotal={searchResult.totalDuration || 0}
            manualSortBy
            resetButtonsRef={resetButtonsRef}
            totalLabels={{ listed: 'This page', all: 'All results' }}
            emptyTitle={searchText ? `No results for “${searchText}”` : 'No results'}
            emptyHint="Try other words, another item type, or a longer date range."
            highlightText={searchText}
            emptyAction={emptyAction}
            customTableButtons={<SearchDeleteButtons refreshData={refreshData} {...defaultTableButtonsProps} />}
        />
    );
};

export const SearchResults = memo(SearchResultsPlain);
