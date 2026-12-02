import { Box, Button, Flex, IconButton, Text } from '@chakra-ui/react';
import { ColumnDef } from '@tanstack/react-table';
import { DateTime } from 'luxon';
import { LuPencil } from 'react-icons/lu';
import { TIME_FORMAT } from '../../constants';
import { TrackItemType } from '../../enum/TrackItemType';
import { useCallback, useMemo } from 'react';
import { ITrackItem } from '../../@types/ITrackItem';
import { useStoreActions, useStoreState } from '../../store/easyPeasy';
import { TIMERANGE_MODE_TODAY } from '../../store/mainStore';
import { checkIfOneDay } from '../../timeline.util';
import { coversWholeRange, filterItems } from '../Timeline/timeline.utils';
import { matchesTitleKeyword } from '../Timeline/titleSearch.utils';
import { pauseQuietly } from '../Timeline/liveViewNotice';
import { useTitleSearchMatches } from '../Timeline/useTitleSearchMatches';
import { ItemsTable } from './ItemsTable';
import { defaultTableButtonsProps, rangeLabel } from './TrackItemTable.utils';
import { DeleteItemsButton, TrackItemTableButtons } from './TrackItemTableButtons';
import { TrackItemTableFeatures } from './trackItemTableFeatures';
import { Tooltip } from '../ui/tooltip';
import { SHORT_WINDOW } from '../../theme/theme.utils';
import { clockDuration } from '../../utils';

const EMPTY_ARRAY: ITrackItem[] = [];

const totalDurationMs = (items: ITrackItem[]) =>
    items.reduce((total, item) => total + (item.endDate - item.beginDate), 0);

// Row action glyphs are 16px: large enough to read as a control at the end of a row.
// A short window has 32px rows; the button shrinks with them.
const ROW_ACTION_ICON = {
    '& svg': { width: '1rem', height: '1rem' },
    [SHORT_WINDOW]: { height: '1.5rem', minWidth: '1.5rem' },
};

const EditCell = ({ row }) => {
    const setSelectedTimelineItem = useStoreActions((actions) => actions.setSelectedTimelineItem);
    const item: ITrackItem = row.original;
    const isTask = item.taskName === TrackItemType.LogTrackItem;

    return (
        <Tooltip content={isTask ? 'Edit task' : 'Edit title and colour'}>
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
                css={ROW_ACTION_ICON}
                aria-label={`Edit ${item.app}, ${item.title || 'no title'}, ${DateTime.fromMillis(item.beginDate).toFormat(TIME_FORMAT)}`}
                onClick={() => setSelectedTimelineItem(item)}
            >
                <LuPencil />
            </IconButton>
        </Tooltip>
    );
};

const editColumn: ColumnDef<TrackItemTableFeatures, ITrackItem>[] = [
    {
        id: 'actions',
        header: 'Edit',
        // The heading sits over its icon.
        meta: { align: 'center' },
        enableColumnFilter: false,
        enableSorting: false,
        cell: EditCell,
        size: 56,
        minSize: 56,
        maxSize: 56,
    },
];

export const TrackItemTable = ({ type, resetButtonsRef }) => {
    const items: ITrackItem[] = useStoreState((state) => state.timeItems[type]) || EMPTY_ARRAY;
    const visibleTimerange = useStoreState((state) => state.visibleTimerange);
    const timerange = useStoreState((state) => state.timerange);
    const timerangeMode = useStoreState((state) => state.timerangeMode);
    const setLiveView = useStoreActions((actions) => actions.setLiveView);
    const liveView = useStoreState((state) => state.liveView);
    const setTitleSearch = useStoreActions((actions) => actions.setTitleSearch);
    const focusedItemId = useStoreState((state) => state.focusedItemId);
    const setSelectedTimelineItem = useStoreActions((actions) => actions.setSelectedTimelineItem);
    const fetchTimerange = useStoreActions((actions) => actions.fetchTimerange);
    const { keyword } = useTitleSearchMatches();

    const visibleItems = useMemo(() => filterItems(items, visibleTimerange), [items, visibleTimerange]);
    const data = useMemo(
        () => (keyword ? visibleItems.filter((item) => matchesTitleKeyword(item, keyword)) : visibleItems),
        [visibleItems, keyword],
    );
    const totalDuration = useMemo(() => totalDurationMs(visibleItems), [visibleItems]);

    const isOneDay = checkIfOneDay(visibleTimerange);
    // What the Duration column counts inside, and whether that is less than the loaded day or days.
    const listedRange = useMemo(
        () => ({
            label: rangeLabel(visibleTimerange),
            isNarrowed: !coversWholeRange(timerange, visibleTimerange),
        }),
        [timerange, visibleTimerange],
    );
    const isToday = timerangeMode === TIMERANGE_MODE_TODAY;
    // The same function until the range changes. The table builds its columns from it, and new columns put new
    // tick boxes in place of the old, which takes keyboard focus from the one that has it.
    const countedDuration = useCallback(
        (item: ITrackItem) =>
            clockDuration(
                Math.max(item.beginDate, visibleTimerange[0].toMillis()),
                Math.min(item.endDate, visibleTimerange[1].toMillis()),
            ),
        [visibleTimerange],
    );

    const handleClick = (e) => {
        e.stopPropagation();

        if (isToday && liveView) {
            // The table would otherwise change under the pointer. The Go live button shows the new state.
            pauseQuietly();
            setLiveView(false);
        }
    };

    // With nothing matching, the table's empty state says so and offers the way out; no second banner.
    const footerNote =
        keyword && data.length > 0 ? (
            <Flex alignItems="center" gap={2} flexWrap="wrap">
                <Text as="span" minW={0}>
                    Only titles containing “{keyword}”: {data.length} of {visibleItems.length} in view
                </Text>
                <Button variant="outline" onClick={() => setTitleSearch('')}>
                    Show all
                </Button>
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
                emptyTitle={keyword ? `No titles contain “${keyword}”` : undefined}
                emptyHint={keyword ? 'Change the filter text or show all items.' : undefined}
                emptyAction={
                    keyword ? (
                        <Button variant="outline" onClick={() => setTitleSearch('')}>
                            Show all
                        </Button>
                    ) : undefined
                }
                onRowActivate={setSelectedTimelineItem}
                focusedItemId={type === TrackItemType.AppTrackItem ? focusedItemId : null}
                extraColumns={editColumn}
                itemKind={type === TrackItemType.LogTrackItem ? 'task' : 'app'}
                // App time and task time are different sums over the same range: each footer says which it is.
                totalLabels={{
                    listed:
                        type === TrackItemType.LogTrackItem
                            ? 'Task time in the visible range'
                            : 'App time in the visible range',
                    all: '',
                }}
                listedRange={listedRange}
                countedDuration={countedDuration}
                customTableButtons={<TrackItemTableButtons {...defaultTableButtonsProps} />}
                renderSelectionActions={(ticked) => (
                    <DeleteItemsButton items={ticked} onDeleted={() => fetchTimerange()} />
                )}
            />
        </Box>
    );
};
