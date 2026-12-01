import { HStack } from '@chakra-ui/react';
import { ConfirmDeleteButton } from '../ConfirmDeleteButton';
import { Logger } from '../../logger';
import { DeleteSummary } from '../TrackItemTable/DeleteSummary';
import { deleteByIds } from '../../services/trackItem.api';
import { pluralizeItems, TableButtonsProps } from '../TrackItemTable/TrackItemTable.utils';

interface Props extends TableButtonsProps {
    refreshData: () => void;
}

export const SearchDeleteButtons: React.FC<Props> = (props) => {
    const { selectedFlatRows, selectedRowIds, refreshData } = props;

    const deleteTimelineItems = async (ids: number[]) => {
        console.log('Delete timeline items', ids);

        if (ids) {
            await deleteByIds(ids);
            Logger.debug('Deleted timeline items', ids);
        } else {
            Logger.error('No ids, not deleting from DB');
        }
    };

    const deleteSelectedItems = () => {
        console.log('selectedFlatRows...', selectedFlatRows);
        void deleteTimelineItems(selectedFlatRows.map(({ original }) => original.id)).then(() => {
            refreshData();
        });
    };

    const hasSelected = Object.keys(selectedRowIds).length > 0;

    const selectedCount = Object.keys(selectedRowIds).length;

    if (!hasSelected) {
        return null;
    }

    return (
        <HStack px={4} pb={3}>
            <ConfirmDeleteButton
                title={`Delete ${pluralizeItems(selectedCount)}?`}
                description={<DeleteSummary items={selectedFlatRows.map(({ original }) => original)} />}
                onConfirm={deleteSelectedItems}
            >
                Delete {pluralizeItems(selectedCount)}
            </ConfirmDeleteButton>
        </HStack>
    );
};
