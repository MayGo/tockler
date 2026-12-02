import { Button, HStack } from '@chakra-ui/react';
import { SortingState } from '@tanstack/react-table';
import { ITrackItem } from '../../@types/ITrackItem';
import { Logger } from '../../logger';
import { deleteByIds } from '../../services/trackItem.api';
import { ConfirmDeleteButton } from '../ConfirmDeleteButton';
import { DeleteSummary } from './DeleteSummary';
import { defaultSorting } from './ItemsTable.utils';
import { pluralizeItems, TableButtonsProps } from './TrackItemTable.utils';

interface Props extends TableButtonsProps {
    fetchData?: (options: { pageIndex: number; pageSize: number; sortBy: SortingState }) => void;
}

/** The buttons that undo a filter or a sort order. They stand in the tab row, beside the app filter. */
export const TrackItemTableButtons: React.FC<Props> = (props) => {
    const { setAllFilters, setSortBy, hasActiveFilters, isDefaultSorting } = props;

    return (
        <HStack gap={2}>
            {hasActiveFilters && (
                <Button variant="ghost" onClick={() => setAllFilters()}>
                    Clear filters
                </Button>
            )}

            {isDefaultSorting === false && (
                <Button variant="ghost" onClick={() => setSortBy(defaultSorting)}>
                    Reset sorting
                </Button>
            )}
        </HStack>
    );
};

interface DeleteItemsButtonProps {
    /** The ticked items. */
    items: ITrackItem[];
    /** Called once the items are gone, to load the list again. */
    onDeleted: () => void;
}

/** Deletes the ticked items after asking. It stands in the table's heading row, at the end of the selection bar. */
export const DeleteItemsButton = ({ items, onDeleted }: DeleteItemsButtonProps) => {
    const deleteItems = async () => {
        const ids = items.map((item) => item.id);
        Logger.debug('Delete timeline items', ids);
        await deleteByIds(ids);
        Logger.debug('Deleted timeline items', ids);
        onDeleted();
    };

    return (
        <ConfirmDeleteButton
            // As high as a sort button, so the heading row keeps its height.
            size="xs"
            title={`Delete ${pluralizeItems(items.length)}?`}
            description={<DeleteSummary items={items} />}
            onConfirm={() => void deleteItems()}
        >
            Delete
        </ConfirmDeleteButton>
    );
};
