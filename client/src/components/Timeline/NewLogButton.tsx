import { Button } from '@chakra-ui/react';

import { Tooltip } from '../ui/tooltip';
import randomcolor from 'randomcolor';
import { memo } from 'react';
import { AiOutlinePlus } from 'react-icons/ai';
import { TrackItemType } from '../../enum/TrackItemType';
import { useStoreActions, useStoreState } from '../../store/easyPeasy';

export const NewLogButton = memo(() => {
    const visibleTimerange = useStoreState((state) => state.visibleTimerange);
    const selectedTimelineItem = useStoreState((state) => state.selectedTimelineItem);

    const setSelectedTimelineItem = useStoreActions((actions) => actions.setSelectedTimelineItem);

    const createNewItem = () => {
        // The visible range, cut off at the current time when it reaches into the future.
        const now = Math.floor(Date.now() / 60_000) * 60_000;
        const begin = visibleTimerange[0].valueOf();
        const visibleEnd = visibleTimerange[1].valueOf();
        const end = begin < now && visibleEnd > now ? now : visibleEnd;
        setSelectedTimelineItem({
            app: '',
            title: '',
            taskName: TrackItemType.LogTrackItem,
            color: randomcolor(),
            beginDate: selectedTimelineItem?.beginDate || begin,
            endDate: selectedTimelineItem?.endDate || end,
        });
    };

    return (
        <Tooltip content="Log a task. It starts out covering the visible range, up to the current time.">
            <Button onClick={createNewItem}>
                <AiOutlinePlus />
                New task
            </Button>
        </Tooltip>
    );
});
