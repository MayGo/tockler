import { Box, Button, Flex, IconButton, Text, VisuallyHidden } from '@chakra-ui/react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ColumnDef } from '@tanstack/react-table';
import { DateTime } from 'luxon';
import { LuArrowLeft, LuInfo, LuPencil } from 'react-icons/lu';
import { FromSearchState, RestoreSearchState } from '../SearchResults/searchReturn';
import { TIME_FORMAT } from '../../constants';
import { TrackItemType } from '../../enum/TrackItemType';
import { useMemo } from 'react';
import { ITrackItem } from '../../@types/ITrackItem';
import { useStoreActions, useStoreState } from '../../store/easyPeasy';
import { TIMERANGE_MODE_TODAY } from '../../store/mainStore';
import { checkIfOneDay } from '../../timeline.util';
import { filterItems } from '../Timeline/timeline.utils';
import { matchesTitleKeyword } from '../Timeline/titleSearch.utils';
import { useTitleSearchMatches } from '../Timeline/useTitleSearchMatches';
import { ItemsTable } from './ItemsTable';
import { defaultTableButtonsProps } from './TrackItemTable.utils';
import { TrackItemTableButtons } from './TrackItemTableButtons';
import { TrackItemTableFeatures } from './trackItemTableFeatures';
import { Tooltip } from '../ui/tooltip';

const EMPTY_ARRAY: ITrackItem[] = [];

const totalDurationMs = (items: ITrackItem[]) =>
    items.reduce((total, item) => total + (item.endDate - item.beginDate), 0);

const EditCell = ({ row }) => {
    const setSelectedTimelineItem = useStoreActions((actions) => actions.setSelectedTimelineItem);
    const item: ITrackItem = row.original;
    const isTask = item.taskName === TrackItemType.LogTrackItem;

    return (
        <Tooltip content={isTask ? 'Edit' : 'Details and colour'}>
            <IconButton
                variant="ghost"
                size="xs"
                aria-label={`${isTask ? 'Edit' : 'Details of'} ${item.app}, ${item.title || 'no title'}, ${DateTime.fromMillis(item.beginDate).toFormat(TIME_FORMAT)}`}
                onClick={() => setSelectedTimelineItem(item)}
            >
                {isTask ? <LuPencil /> : <LuInfo />}
            </IconButton>
        </Tooltip>
    );
};

const editColumn: ColumnDef<TrackItemTableFeatures, ITrackItem>[] = [
    {
        id: 'actions',
        header: () => <VisuallyHidden>Actions</VisuallyHidden>,
        enableColumnFilter: false,
        enableSorting: false,
        cell: EditCell,
        size: 48,
        minSize: 48,
        maxSize: 48,
    },
];

export const TrackItemTable = ({ type, resetButtonsRef }) => {
    const items: ITrackItem[] = useStoreState((state) => state.timeItems[type]) || EMPTY_ARRAY;
    const visibleTimerange = useStoreState((state) => state.visibleTimerange);
    const timerangeMode = useStoreState((state) => state.timerangeMode);
    const setLiveView = useStoreActions((actions) => actions.setLiveView);
    const setTitleSearch = useStoreActions((actions) => actions.setTitleSearch);
    const { keyword } = useTitleSearchMatches();

    const visibleItems = useMemo(() => filterItems(items, visibleTimerange), [items, visibleTimerange]);
    const data = useMemo(
        () => (keyword ? visibleItems.filter((item) => matchesTitleKeyword(item, keyword)) : visibleItems),
        [visibleItems, keyword],
    );
    const totalDuration = useMemo(() => totalDurationMs(visibleItems), [visibleItems]);

    const isOneDay = checkIfOneDay(visibleTimerange);
    const isToday = timerangeMode === TIMERANGE_MODE_TODAY;

    const handleClick = (e) => {
        e.stopPropagation();

        if (isToday) {
            setLiveView(false);
        }
    };

    // Present when this page was opened from a search result.
    const navigate = useNavigate();
    const fromSearch = (useLocation().state as FromSearchState | null)?.fromSearch;
    const backToSearch = () => {
        const state: RestoreSearchState = { restoreSearch: fromSearch };
        void navigate('/app/search', { state });
    };

    const footerNote = keyword ? (
        <Flex alignItems="center" gap={2} flexWrap="wrap">
            <Text as="span" minW={0}>
                Only titles containing “{keyword}”
            </Text>
            <Button size="xs" variant="outline" onClick={() => setTitleSearch('')}>
                Show all
            </Button>
            {fromSearch && (
                <Button size="xs" variant="outline" onClick={backToSearch}>
                    <LuArrowLeft />
                    Back to search results
                </Button>
            )}
        </Flex>
    ) : null;

    return (
        <Box position="relative" onClick={handleClick}>
            <ItemsTable
                data={data}
                resetButtonsRef={resetButtonsRef}
                isOneDay={isOneDay}
                isSearchTable={false}
                sumTotal={totalDuration}
                manualSortBy={false}
                footerNote={footerNote}
                extraColumns={editColumn}
                itemKind={type === TrackItemType.LogTrackItem ? 'task' : 'app'}
                totalLabels={{ listed: 'In visible range', all: '' }}
                countedDuration={(item) =>
                    Math.max(
                        0,
                        Math.min(item.endDate, visibleTimerange[1].toMillis()) -
                            Math.max(item.beginDate, visibleTimerange[0].toMillis()),
                    )
                }
                customTableButtons={<TrackItemTableButtons {...defaultTableButtonsProps} />}
            />
        </Box>
    );
};
