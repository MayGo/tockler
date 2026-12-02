import { ConfirmDeleteButton } from '../ConfirmDeleteButton';

export function TimelineItemEditDeleteButton({ deleteItem }: { deleteItem: () => void }) {
    return (
        <ConfirmDeleteButton
            title="Delete this item?"
            description="It is removed from the timeline for good. This cannot be undone."
            onConfirm={deleteItem}
        >
            Delete
        </ConfirmDeleteButton>
    );
}
