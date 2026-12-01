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
        <HStack as="li" alignItems="center" gap={3} px={4} py={1.5} _hover={{ bg: 'bg.subtle' }}>
            <Box bg={color} w="10px" h="10px" flexShrink={0} borderRadius="2px" aria-hidden />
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
                        // Eight of these down the list: quiet until the row or the button is pointed at.
                        variant="ghost"
                        color="fg.muted"
                        _hover={{ color: 'fg', bg: 'bg.muted' }}
                        aria-label={`Start ${app}, ${title}`}
                        onClick={() => startNewLogItemFromOld(item)}
                    >
                        <FaPlay size="0.75em" />
                    </IconButton>
                </Tooltip>
            )}
        </HStack>
    );
}

export const TrayListItem = memo(TrayListItemPlain);
