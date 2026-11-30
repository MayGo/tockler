import { IconButton } from '@chakra-ui/react';

import { Tooltip } from '../ui/tooltip';
import { ColumnDef } from '@tanstack/react-table';
import { DateTime } from 'luxon';
import { memo } from 'react';
import { AiOutlineUnorderedList } from 'react-icons/ai';
import { useNavigate } from 'react-router-dom';

import { ITrackItem } from '../../@types/ITrackItem';
import { SearchResultI } from '../../services/trackItem.api';
import { useStoreActions } from '../../store/easyPeasy';
import { ItemsTable } from '../TrackItemTable/ItemsTable';
import { defaultTableButtonsProps } from '../TrackItemTable/TrackItemTable.utils';
import { TrackItemTableFeatures } from '../TrackItemTable/trackItemTableFeatures';
import { SearchDeleteButtons } from './SearchDeleteButtons';

const ActionCell = ({ cell }) => {
    const { beginDate, endDate } = cell.row.original;

    const loadTimerange = useStoreActions((state) => state.loadTimerange);
    const setVisibleTimerange = useStoreActions((state) => state.setVisibleTimerange);

    const navigate = useNavigate();

    const goToTimelinePage = (record) => {
        const beginDateTime = DateTime.fromMillis(record.beginDate);
        loadTimerange([beginDateTime.startOf('day'), beginDateTime.endOf('day')]);
        setVisibleTimerange([
            DateTime.fromMillis(record.beginDate).minus({ minutes: 15 }),
            DateTime.fromMillis(record.endDate).plus({ minutes: 15 }),
        ]);
        void navigate('/app/timeline');
    };

    return (
        <Tooltip
            content="Select date and go to timeline view"
            positioning={{
                placement: 'left',
            }}
        >
            <IconButton
                variant="ghost"
                aria-label="Go to timeline"
                onClick={() => goToTimelinePage({ beginDate, endDate })}
            >
                <AiOutlineUnorderedList />
            </IconButton>
        </Tooltip>
    );
};

const extraColumns: ColumnDef<TrackItemTableFeatures, ITrackItem>[] = [
    {
        id: 'actions',
        header: '',
        enableColumnFilter: false,
        cell: ActionCell,
        size: 20,
        minSize: 20,
        maxSize: 20,
    },
];

interface SearchResultsProps {
    searchResult: SearchResultI;
    fetchData: (params: { pageSize: number; pageIndex: number; sortBy: { id: string; desc: boolean }[] }) => void;
    pageIndex: number;
    resetButtonsRef: React.RefObject<HTMLDivElement>;
    refreshData: () => void;
}

const SearchResultsPlain = ({
    searchResult,
    fetchData,
    pageIndex,
    resetButtonsRef,
    refreshData,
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
            customTableButtons={<SearchDeleteButtons refreshData={refreshData} {...defaultTableButtonsProps} />}
        />
    );
};

export const SearchResults = memo(SearchResultsPlain);
