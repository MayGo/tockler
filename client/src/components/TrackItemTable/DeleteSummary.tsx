import { Box, Text } from '@chakra-ui/react';
import { format } from 'date-fns';
import { ITrackItem } from '../../@types/ITrackItem';

// A confirmation names this many items; the rest are counted.
const NAMED = 3;

const describe = (item: ITrackItem) => {
    const times = `${format(item.beginDate, 'd MMM, HH:mm')}–${format(item.endDate, 'HH:mm')}`;
    return item.title && item.title !== item.app ? `${item.app}: ${item.title} (${times})` : `${item.app} (${times})`;
};

/** What a delete confirmation is about to remove, by name: the dialog covers the rows that were ticked. */
export const DeleteSummary = ({ items }: { items: ITrackItem[] }) => {
    const [only] = items;
    if (items.length === 1 && only) {
        return (
            <>
                <Text color="fg" fontWeight="medium" wordBreak="break-word">
                    {describe(only)}
                </Text>
                <Text mt={2}>It is removed for good. This cannot be undone.</Text>
            </>
        );
    }
    const rest = items.length - NAMED;
    return (
        <>
            <Box as="ul" m={0} pl={4} color="fg" css={{ listStyleType: 'disc' }}>
                {items.slice(0, NAMED).map((item) => (
                    <Text as="li" key={item.id} lineClamp={1} wordBreak="break-word">
                        {describe(item)}
                    </Text>
                ))}
            </Box>
            {rest > 0 && <Text mt={1}>and {rest} more</Text>}
            <Text mt={2}>They are removed for good. This cannot be undone.</Text>
        </>
    );
};
