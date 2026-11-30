import { Box, Button, IconButton, Text, VisuallyHidden } from '@chakra-ui/react';
import { ColumnDef } from '@tanstack/react-table';
import { DateTime } from 'luxon';
import { LuInfo, LuPencil } from 'react-icons/lu';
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

    const footerNote = keyword ? (
        <Text as="span">
            Only titles containing “{keyword}”{' '}
            <Button size="xs" variant="ghost" color="brand.fg" onClick={() => setTitleSearch('')}>
                Show all
            </Button>
        </Text>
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
                totalLabels={{ listed: 'Full length of the listed items', all: '' }}
                customTableButtons={<TrackItemTableButtons {...defaultTableButtonsProps} />}
            />
        </Box>
    );
};
