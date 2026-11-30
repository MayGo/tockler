import { Button, HStack, Input, Table, VStack, Field } from '@chakra-ui/react';
import { useEffect, useState } from 'react';
import { ICategory } from '../../@types/ICategory';
import { useStoreActions, useStoreState } from '../../store/easyPeasy';
import { Card } from '../Card';
import { showErrorToast } from './categoryErrors';

const EMPTY_CATEGORY = { name: '', color: '#ffffff' };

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

    const handleCreate = async () => {
        const name = newCategory.name.trim();
        if (!name) {
            return;
        }
        setIsCreating(true);
        try {
            await createCategory({ name, color: newCategory.color });
            setNewCategory(EMPTY_CATEGORY);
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
        <Card title="Categories" extra={null}>
            <VStack gap={4} align="stretch">
                <Table.Root>
                    <Table.Header>
                        <Table.Row>
                            <Table.ColumnHeader>Name</Table.ColumnHeader>
                            <Table.ColumnHeader>Color</Table.ColumnHeader>
                            <Table.ColumnHeader>Actions</Table.ColumnHeader>
                        </Table.Row>
                    </Table.Header>
                    <Table.Body>
                        {categories.map((cat) => (
                            <Table.Row key={cat.id}>
                                <Table.Cell>
                                    {editingCategory?.id === cat.id ? (
                                        <Input
                                            value={editingCategory.name}
                                            onChange={(e) =>
                                                setEditingCategory({ ...editingCategory, name: e.target.value })
                                            }
                                        />
                                    ) : (
                                        cat.name
                                    )}
                                </Table.Cell>
                                <Table.Cell>
                                    {editingCategory?.id === cat.id ? (
                                        <Input
                                            type="color"
                                            value={editingCategory.color || ''}
                                            onChange={(e) =>
                                                setEditingCategory({ ...editingCategory, color: e.target.value })
                                            }
                                        />
                                    ) : (
                                        <div
                                            style={{ width: '20px', height: '20px', backgroundColor: cat.color || '' }}
                                        />
                                    )}
                                </Table.Cell>
                                <Table.Cell>
                                    {editingCategory?.id === cat.id ? (
                                        <HStack>
                                            <Button size="sm" onClick={handleUpdate}>
                                                Save
                                            </Button>
                                            <Button size="sm" onClick={() => setEditingCategory(null)}>
                                                Cancel
                                            </Button>
                                        </HStack>
                                    ) : (
                                        <HStack>
                                            <Button size="sm" onClick={() => setEditingCategory(cat)}>
                                                Edit
                                            </Button>
                                            <Button size="sm" colorPalette="red" onClick={() => handleDelete(cat.id)}>
                                                Delete
                                            </Button>
                                        </HStack>
                                    )}
                                </Table.Cell>
                            </Table.Row>
                        ))}
                    </Table.Body>
                </Table.Root>

                <HStack alignItems="flex-end" asChild>
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            void handleCreate();
                        }}
                    >
                        <Field.Root>
                            <Field.Label>New Category Name</Field.Label>
                            <Input
                                value={newCategory.name}
                                onChange={(e) => setNewCategory({ ...newCategory, name: e.target.value })}
                                placeholder="Category name"
                            />
                        </Field.Root>
                        <Field.Root width="auto">
                            <Field.Label>Color</Field.Label>
                            <Input
                                type="color"
                                width="64px"
                                p={1}
                                value={newCategory.color}
                                onChange={(e) => setNewCategory({ ...newCategory, color: e.target.value })}
                            />
                        </Field.Root>
                        <Button type="submit" flexShrink={0} loading={isCreating}>
                            Add Category
                        </Button>
                    </form>
                </HStack>
            </VStack>
        </Card>
    );
};
