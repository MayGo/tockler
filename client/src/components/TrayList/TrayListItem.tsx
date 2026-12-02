import { Box, HStack, IconButton, Text } from '@chakra-ui/react';
import { DateTime } from 'luxon';
import { memo } from 'react';
import { FaPlay, FaStop } from 'react-icons/fa';
import { convertDate, TIME_FORMAT_SHORT } from '../../constants';
import { formatDurationCompact } from '../../utils';
import { Tooltip } from '../ui/tooltip';
import { OverflowText } from '../TrackItemTable/OverflowText';
import { ShortTimeInterval } from './ShortTimeInterval';
import { AggregatedTrackItem } from './TrayList';
import { ColorSwatch } from '../ColorSwatch';
import { LIST_SCROLLBAR_WIDTH_PX } from './listScrollbar';

// The list keeps the width of its scrollbar free at the right. Less padding by that much, and the row's button
// ends where the Start button above the list ends.
const ROW_PADDING_END = `calc(var(--chakra-spacing-4) - ${LIST_SCROLLBAR_WIDTH_PX}px)`;

const formatDay = (date: number) => {
    const day = convertDate(date);
    return day.hasSame(DateTime.now(), 'day') ? 'today' : `on ${day.toFormat('d MMM')}`;
};

const formatTime = (date: number) => convertDate(date).toFormat(TIME_FORMAT_SHORT);

export function TrayListItemPlain({
    item,
    startNewLogItemFromOld,
    stopRunningLogItem,
    isRunning,
}: {
    item: AggregatedTrackItem;
    startNewLogItemFromOld: (item: AggregatedTrackItem) => void;
    stopRunningLogItem: () => void;
    isRunning: boolean;
}) {
    const { totalDuration, title, app, color } = item;
    return (
        <HStack as="li" alignItems="center" gap={3} ps={4} pe={ROW_PADDING_END} py={1.5} _hover={{ bg: 'bg.subtle' }}>
            <ColorSwatch color={color} />
            <Box flex={1} minWidth="0">
                <HStack gap={2} minWidth="0">
                    <OverflowText fontWeight="medium" flexShrink={0} maxW="45%">
                        {app}
                    </OverflowText>
                    <OverflowText color="fg.muted" minWidth="0">
                        {title}
                    </OverflowText>
                </HStack>
                <Text textStyle="xs" color="fg.muted" mt={0.5}>
                    {isRunning
                        ? `Running since ${formatTime(item.beginDate)}`
                        : `Last worked ${formatDay(item.endDate)}, ${formatTime(item.endDate)}`}
                    {totalDuration > 1 && (
                        <>
                            {' · '}
                            <Text as="span" color="fg" fontWeight="medium">
                                {!isRunning && formatDurationCompact(totalDuration)}
                                {isRunning && <ShortTimeInterval totalMs={totalDuration} />}
                            </Text>
                            {!isRunning && ' in total'}
                        </>
                    )}
                </Text>
            </Box>
            {isRunning ? (
                <Tooltip content="Stop this task">
                    <IconButton
                        variant="subtle"
                        colorPalette="red"
                        aria-label={`Stop ${app}`}
                        onClick={() => stopRunningLogItem()}
                    >
                        <FaStop size="0.75em" />
                    </IconButton>
                </Tooltip>
            ) : (
                <Tooltip content="Start this task again">
                    <IconButton
                        // Starting a task again is what the list is for: the button is drawn as one. Its mark is
                        // quiet until the row's button is pointed at or focused, so eight of them down the list
                        // do not outweigh the task names or the Start button above.
                        variant="outline"
                        size="sm"
                        color="fg.muted"
                        css={{ '& svg': { width: '12px', height: '12px' } }}
                        _hover={{ color: 'brand.fg', borderColor: 'brand.solid', bg: 'brand.subtle' }}
                        _focusVisible={{ color: 'brand.fg', borderColor: 'brand.solid' }}
                        aria-label={`Start ${app}, ${title}`}
                        onClick={() => startNewLogItemFromOld(item)}
                    >
                        <FaPlay />
                    </IconButton>
                </Tooltip>
            )}
        </HStack>
    );
}

export const TrayListItem = memo(TrayListItemPlain);
