import { HStack, Text } from '@chakra-ui/react';
import { useId } from 'react';
import { TrackItemType } from '../enum/TrackItemType';
import { NativeSelect } from './ui/native-select';

// What each kind of recorded item is called when choosing between them.
const TYPE_LABELS: Record<string, string> = {
    [TrackItemType.AppTrackItem]: 'App activity',
    [TrackItemType.StatusTrackItem]: 'Status',
    [TrackItemType.LogTrackItem]: 'Tasks',
};

export const TypeSelect = ({ value, onChange }) => {
    const id = useId();

    return (
        <HStack gap={2} flexShrink={0}>
            <Text asChild color="fg.muted" whiteSpace="nowrap">
                <label htmlFor={id}>Search in</label>
            </Text>
            <NativeSelect id={id} value={value} onChange={onChange} w="9rem" name="type-select">
                {Object.entries(TYPE_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                        {label}
                    </option>
                ))}
            </NativeSelect>
        </HStack>
    );
};
