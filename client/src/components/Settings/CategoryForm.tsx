import { colorName } from '../../color.util';
import { Button, Field, HStack, Input, Table, Text, VisuallyHidden } from '@chakra-ui/react';
import { useEffect, useRef, useState } from 'react';
import { LuPencil } from 'react-icons/lu';
import { ICategory } from '../../@types/ICategory';
import { useStoreActions, useStoreState } from '../../store/easyPeasy';
import { ConfirmDeleteButton } from '../ConfirmDeleteButton';
import { ColorPicker } from '../Timeline/ColorPicker';
import { SavedSign, useReportSaved } from './SavedSign';
import { SettingsPanel, SettingsSection } from './SettingRow';
import { showErrorToast } from './categoryErrors';
import { ColorSwatch } from '../ColorSwatch';

// Starting colours for new categories: distinct from each other and readable on both themes.
// None from blue round to violet, which the interface keeps for buttons and selection.
const CATEGORY_COLORS = ['#2f9e78', '#e2734b', '#c9a13b', '#c2569b', '#7aa33a', '#8a5a3c', '#22a1a8', '#8a8f98'];

const nextColor = (used: (string | null | undefined)[]) => {
    const taken = new Set(used.map((color) => color?.toLowerCase()));
    return CATEGORY_COLORS.find((color) => !taken.has(color)) ?? CATEGORY_COLORS[used.length % CATEGORY_COLORS.length];
};

const EMPTY_CATEGORY = { name: '', color: CATEGORY_COLORS[0] };

const categorySavedKey = (id: number) => `category.${id}`;

export const CategoryForm = () => {
    const categories = useStoreState((state) => state.categories);
    const fetchCategories = useStoreActions((actions) => actions.fetchCategories);
    const createCategory = useStoreActions((actions) => actions.createCategory);
    const updateCategory = useStoreActions((actions) => actions.updateCategory);
    const deleteCategory = useStoreActions((actions) => actions.deleteCategory);

    const [newCategory, setNewCategory] = useState(EMPTY_CATEGORY);
    const [editingCategory, setEditingCategory] = useState<ICategory | null>(null);
    const [isCreating, setIsCreating] = useState(false);
    const [nameMissing, setNameMissing] = useState(false);
    const newNameRef = useRef<HTMLInputElement>(null);
    const reportSaved = useReportSaved();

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
        // The button stays enabled, like the other forms: a press says what is missing.
        if (!name) {
            setNameMissing(true);
            newNameRef.current?.focus();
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
            reportSaved(categorySavedKey(editingCategory.id));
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
                                <Table.ColumnHeader ps={4}>Category</Table.ColumnHeader>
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
                                        {/* The colour sits before the name it belongs to, as in every app list. */}
                                        <Table.Cell ps={4}>
                                            {isEditing ? (
                                                <HStack gap={2}>
                                                    <ColorPicker
                                                        label="Category colour"
                                                        color={editingCategory.color || '#ffffff'}
                                                        onChange={(color: string) =>
                                                            setEditingCategory({ ...editingCategory, color })
                                                        }
                                                    />
                                                    <Input
                                                        aria-label="Category name"
                                                        value={editingCategory.name}
                                                        autoFocus
                                                        onChange={(e) =>
                                                            setEditingCategory({
                                                                ...editingCategory,
                                                                name: e.target.value,
                                                            })
                                                        }
                                                        onKeyDown={(e) => {
                                                            if (e.key === 'Enter') void handleUpdate();
                                                            if (e.key === 'Escape') setEditingCategory(null);
                                                        }}
                                                    />
                                                </HStack>
                                            ) : (
                                                <HStack gap={2}>
                                                    <ColorSwatch
                                                        color={cat.color}
                                                        aria-hidden={undefined}
                                                        role="img"
                                                        aria-label={
                                                            cat.color ? `Colour: ${colorName(cat.color)}` : 'No colour'
                                                        }
                                                    />
                                                    <Text>{cat.name}</Text>
                                                    {/* After the name, where the row has room to spare. */}
                                                    <SavedSign name={categorySavedKey(cat.id)} />
                                                </HStack>
                                            )}
                                        </Table.Cell>
                                        <Table.Cell pe={4}>
                                            <HStack justifyContent="flex-end" gap={2}>
                                                {isEditing ? (
                                                    <>
                                                        <Button
                                                            variant="ghost"
                                                            onClick={() => setEditingCategory(null)}
                                                        >
                                                            Cancel
                                                        </Button>
                                                        <Button onClick={handleUpdate}>Save</Button>
                                                    </>
                                                ) : (
                                                    <>
                                                        {/* The same two buttons as in the Timeline's edit panel:
                                                            bordered, an icon each, Delete in red. */}
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            aria-label={`Edit ${cat.name}`}
                                                            onClick={() => setEditingCategory(cat)}
                                                        >
                                                            <LuPencil />
                                                            Edit
                                                        </Button>
                                                        <ConfirmDeleteButton
                                                            size="sm"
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
                        <Field.Root flex="1" invalid={nameMissing}>
                            <Field.Label>New category</Field.Label>
                            <Input
                                ref={newNameRef}
                                value={newCategory.name}
                                onChange={(e) => {
                                    setNameMissing(false);
                                    setNewCategory({ ...newCategory, name: e.target.value });
                                }}
                                placeholder="Category name"
                            />
                            <Field.ErrorText>Enter a name for the category.</Field.ErrorText>
                        </Field.Root>
                        <Field.Root width="auto">
                            <Field.Label>Colour</Field.Label>
                            <ColorPicker
                                color={newCategory.color}
                                onChange={(color: string) => setNewCategory({ ...newCategory, color })}
                            />
                        </Field.Root>
                        <Button type="submit" variant="outline" flexShrink={0} loading={isCreating}>
                            Add category
                        </Button>
                    </form>
                </HStack>
            </SettingsPanel>
        </SettingsSection>
    );
};
