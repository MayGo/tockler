import { Button } from '@chakra-ui/react';

import { Tooltip } from '../ui/tooltip';
import { memo } from 'react';
import { AiOutlinePlus } from 'react-icons/ai';
import { ITrackItem } from '../../@types/ITrackItem';
import { TrackItemType } from '../../enum/TrackItemType';
import { useStoreActions, useStoreState } from '../../store/easyPeasy';
import { newTaskColor } from '../../theme/theme.utils';

const NO_ITEMS: ITrackItem[] = [];

/** Opens the editor on a new task covering the time since the last task in the visible range. */
export const useCreateNewTask = () => {
    const visibleTimerange = useStoreState((state) => state.visibleTimerange);
    const selectedTimelineItem = useStoreState((state) => state.selectedTimelineItem);
    const logItems = useStoreState((state) => state.timeItems[TrackItemType.LogTrackItem]) ?? NO_ITEMS;

    const setSelectedTimelineItem = useStoreActions((actions) => actions.setSelectedTimelineItem);

    const createNewItem = () => {
        // The visible range, cut off at the current time when it reaches into the future.
        const now = Math.floor(Date.now() / 60_000) * 60_000;
        const visibleBegin = visibleTimerange[0].valueOf();
        const visibleEnd = visibleTimerange[1].valueOf();
        const end = visibleBegin < now && visibleEnd > now ? now : visibleEnd;
        // Start after the last task already logged in that stretch, so the new one does not overlap it.
        const lastTaskEnd = Math.max(
            0,
            ...logItems
                .map((item) => item.endDate)
                .filter((taskEnd) => taskEnd > visibleBegin && taskEnd < end - 60_000),
        );
        // On a whole second, so the times in the form and the duration under them add up.
        const begin = Math.ceil(Math.max(visibleBegin, lastTaskEnd) / 1000) * 1000;
        setSelectedTimelineItem({
            app: '',
            title: '',
            taskName: TrackItemType.LogTrackItem,
            // The next colour of the set after the tasks already on this day.
            color: newTaskColor(logItems.map((item) => item.color)),
            beginDate: selectedTimelineItem?.beginDate || begin,
            endDate: selectedTimelineItem?.endDate || end,
        });
    };

    return createNewItem;
};

/** `quiet` draws it as a secondary button, for a page whose own message carries the primary action. */
export const NewLogButton = memo(({ quiet = false }: { quiet?: boolean }) => {
    const createNewItem = useCreateNewTask();

    return (
        <Tooltip content="Log a task. It starts out covering the time since the last task in the visible range.">
            <Button onClick={createNewItem} variant={quiet ? 'outline' : 'solid'}>
                <AiOutlinePlus />
                New task
            </Button>
        </Tooltip>
    );
});
