import { Button, HStack, Text } from '@chakra-ui/react';
import { SortingState } from '@tanstack/react-table';
import { Logger } from '../../logger';
import { deleteByIds } from '../../services/trackItem.api';
import { useStoreActions } from '../../store/easyPeasy';
import { ConfirmDeleteButton } from '../ConfirmDeleteButton';
import { defaultSorting } from './ItemsTable.utils';
import { pluralizeItems, TableButtonsProps } from './TrackItemTable.utils';

interface Props extends TableButtonsProps {
    fetchData?: (options: { pageIndex: number; pageSize: number; sortBy: SortingState }) => void;
}

export const TrackItemTableButtons: React.FC<Props> = (props) => {
    const { selectedFlatRows, selectedRowIds, setAllFilters, setSortBy, hasActiveFilters, isDefaultSorting } = props;

    const fetchTimerange = useStoreActions((actions) => actions.fetchTimerange);

    const deleteTimelineItems = async (ids: number[]) => {
        Logger.debug('Delete timeline items', ids);

        if (ids) {
            await deleteByIds(ids);
            Logger.debug('Deleted timeline items', ids);
            fetchTimerange();
        } else {
            Logger.error('No ids, not deleting from DB');
        }
    };

    const deleteSelectedItems = () => {
        void deleteTimelineItems(selectedFlatRows.map(({ original }) => original.id));
    };

    const hasSelected = Object.keys(selectedRowIds).length > 0;

    const selectedCount = Object.keys(selectedRowIds).length;

    return (
        <HStack gap={2}>
            {hasSelected && (
                <Text color="fg.muted" role="status" whiteSpace="nowrap">
                    {selectedCount} selected
                </Text>
            )}
            {hasSelected && (
                <ConfirmDeleteButton
                    size="xs"
                    title={`Delete ${pluralizeItems(selectedCount)}?`}
                    description="The selected items are removed from the timeline for good. This cannot be undone."
                    onConfirm={deleteSelectedItems}
                >
                    Delete
                </ConfirmDeleteButton>
            )}

            {hasActiveFilters && (
                <Button variant="ghost" size="xs" onClick={() => setAllFilters()}>
                    Clear filters
                </Button>
            )}

            {isDefaultSorting === false && (
                <Button variant="ghost" size="xs" onClick={() => setSortBy(defaultSorting)}>
                    Reset sorting
                </Button>
            )}
        </HStack>
    );
};
