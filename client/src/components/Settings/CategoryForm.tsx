import { Box, Button, Field, HStack, Input, Table, Text, VisuallyHidden } from '@chakra-ui/react';
import { useEffect, useState } from 'react';
import { ICategory } from '../../@types/ICategory';
import { useStoreActions, useStoreState } from '../../store/easyPeasy';
import { ConfirmDeleteButton } from '../ConfirmDeleteButton';
import { ColorPicker } from '../Timeline/ColorPicker';
import { SettingsPanel, SettingsSection } from './SettingRow';
import { showErrorToast } from './categoryErrors';

// Starting colours for new categories: distinct from each other and readable on both themes.
const CATEGORY_COLORS = ['#8363ff', '#2f9e78', '#e2734b', '#3c8dd9', '#c9a13b', '#c2569b', '#5f7285', '#7aa33a'];

const nextColor = (used: (string | null | undefined)[]) => {
    const taken = new Set(used.map((color) => color?.toLowerCase()));
    return CATEGORY_COLORS.find((color) => !taken.has(color)) ?? CATEGORY_COLORS[used.length % CATEGORY_COLORS.length];
};

const EMPTY_CATEGORY = { name: '', color: CATEGORY_COLORS[0] };

export const CategoryForm = () => {
    const categories = useStoreState((state) => state.categories);
    const fetchCategories = useStoreActions((actions) => actions.fetchCategories);
    const createCategory = useStoreActions((actions) => actions.createCategory);
    const updateCategory = useStoreActions((actions) => actions.updateCategory);
    const deleteCategory = useStoreActions((actions) => actions.deleteCategory);

    const [newCategory, setNewCategory] = useState(EMPTY_CATEGORY);
    const [editingCategory, setEditingCategory] = useState<ICategory | null>(null);
    const [isCreating, setIsCreating] = useState(false);

    useEffect(() => {
        fetchCategories().catch((error) => showErrorToast('Could not load categories', error));
    }, [fetchCategories]);

    // Offer a colour no existing category uses, unless the user is already filling the form in.
    useEffect(() => {
        setNewCategory((current) =>
            current.name ? current : { name: '', color: nextColor(categories.map((cat) => cat.color)) },
        );
    }, [categories]);

    const handleCreate = async () => {
        const name = newCategory.name.trim();
        if (!name) {
            return;
        }
        setIsCreating(true);
        try {
            await createCategory({ name, color: newCategory.color });
            setNewCategory({ name: '', color: nextColor([...categories.map((cat) => cat.color), newCategory.color]) });
        } catch (error) {
            showErrorToast('Could not add category', error);
        } finally {
            setIsCreating(false);
        }
    };

    const handleUpdate = async () => {
        if (!editingCategory) {
            return;
        }
        try {
            await updateCategory({
                id: editingCategory.id,
                category: { name: editingCategory.name.trim(), color: editingCategory.color },
            });
            setEditingCategory(null);
        } catch (error) {
            showErrorToast('Could not save category', error);
        }
    };

    const handleDelete = async (id: number) => {
        try {
            await deleteCategory(id);
        } catch (error) {
            showErrorToast('Could not delete category', error);
        }
    };

    return (
        <SettingsSection
            id="categories"
            title="Categories"
            description="Group apps so App usage on the timeline can show time by category."
        >
            <SettingsPanel>
                {categories.length === 0 ? (
                    <Text color="fg.muted" px={4} py={3}>
                        No categories yet. Add one below, for example “Development” or “Communication”.
                    </Text>
                ) : (
                    <Table.Root size="sm">
                        <Table.Header>
                            <Table.Row>
                                <Table.ColumnHeader ps={4}>Name</Table.ColumnHeader>
                                <Table.ColumnHeader w="7rem">Colour</Table.ColumnHeader>
                                <Table.ColumnHeader w="11rem" textAlign="right" pe={4}>
                                    <VisuallyHidden>Actions</VisuallyHidden>
                                </Table.ColumnHeader>
                            </Table.Row>
                        </Table.Header>
                        <Table.Body>
                            {categories.map((cat) => {
                                const isEditing = editingCategory?.id === cat.id;
                                return (
                                    <Table.Row key={cat.id}>
                                        <Table.Cell ps={4}>
                                            {isEditing ? (
                                                <Input
                                                    aria-label="Category name"
                                                    value={editingCategory.name}
                                                    autoFocus
                                                    onChange={(e) =>
                                                        setEditingCategory({ ...editingCategory, name: e.target.value })
                                                    }
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Enter') void handleUpdate();
                                                        if (e.key === 'Escape') setEditingCategory(null);
                                                    }}
                                                />
                                            ) : (
                                                cat.name
                                            )}
                                        </Table.Cell>
                                        <Table.Cell>
                                            {isEditing ? (
                                                <ColorPicker
                                                    compact
                                                    color={editingCategory.color || '#ffffff'}
                                                    onChange={(color: string) =>
                                                        setEditingCategory({ ...editingCategory, color })
                                                    }
                                                />
                                            ) : (
                                                <Box
                                                    w="16px"
                                                    h="16px"
                                                    borderRadius="sm"
                                                    borderWidth="1px"
                                                    borderColor="border.emphasized"
                                                    bg={cat.color || 'transparent'}
                                                    role="img"
                                                    aria-label={cat.color || 'No colour'}
                                                />
                                            )}
                                        </Table.Cell>
                                        <Table.Cell pe={4}>
                                            <HStack justifyContent="flex-end" gap={1}>
                                                {isEditing ? (
                                                    <>
                                                        <Button
                                                            size="xs"
                                                            variant="ghost"
                                                            onClick={() => setEditingCategory(null)}
                                                        >
                                                            Cancel
                                                        </Button>
                                                        <Button size="xs" onClick={handleUpdate}>
                                                            Save
                                                        </Button>
                                                    </>
                                                ) : (
                                                    <>
                                                        <Button
                                                            size="xs"
                                                            h={7}
                                                            variant="outline"
                                                            aria-label={`Edit ${cat.name}`}
                                                            onClick={() => setEditingCategory(cat)}
                                                        >
                                                            Edit
                                                        </Button>
                                                        <ConfirmDeleteButton
                                                            size="xs"
                                                            h={7}
                                                            variant="outline"
                                                            aria-label={`Delete ${cat.name}`}
                                                            title={`Delete “${cat.name}”?`}
                                                            description="Apps in this category go back to having no category. Recorded time is not affected."
                                                            onConfirm={() => handleDelete(cat.id)}
                                                        >
                                                            Delete
                                                        </ConfirmDeleteButton>
                                                    </>
                                                )}
                                            </HStack>
                                        </Table.Cell>
                                    </Table.Row>
                                );
                            })}
                        </Table.Body>
                    </Table.Root>
                )}
                <HStack
                    alignItems="flex-end"
                    gap={2}
                    px={4}
                    py={3}
                    borderTopWidth="1px"
                    borderColor="border"
                    bg="bg.subtle"
                    asChild
                >
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            void handleCreate();
                        }}
                    >
                        <Field.Root flex="1">
                            <Field.Label>New category</Field.Label>
                            <Input
                                value={newCategory.name}
                                onChange={(e) => setNewCategory({ ...newCategory, name: e.target.value })}
                                placeholder="Category name"
                            />
                        </Field.Root>
                        <Field.Root width="auto">
                            <Field.Label>Colour</Field.Label>
                            <ColorPicker
                                compact
                                color={newCategory.color}
                                onChange={(color: string) => setNewCategory({ ...newCategory, color })}
                            />
                        </Field.Root>
                        <Button type="submit" flexShrink={0} loading={isCreating} disabled={!newCategory.name.trim()}>
                            Add category
                        </Button>
                    </form>
                </HStack>
            </SettingsPanel>
        </SettingsSection>
    );
};
