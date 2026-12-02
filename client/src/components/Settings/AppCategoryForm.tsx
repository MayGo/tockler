import { Box, Button, chakra, Flex, Input, InputGroup, Table, Text } from '@chakra-ui/react';
import { useEffect, useMemo, useState } from 'react';
import { AiOutlineSearch } from 'react-icons/ai';
import { useStoreActions, useStoreState } from '../../store/easyPeasy';
import { AppIcon } from '../AppIcon';
import { ColorSwatch } from '../ColorSwatch';
import { SelectionBar } from '../SelectionBar';
import { IndeterminateCheckbox } from '../TrackItemTable/IndeterminateCheckbox';
import { NativeSelect } from '../ui/native-select';
import { toaster } from '../ui/toaster';
import { filterApps } from './AppCategoryForm.utils';
import { showErrorToast } from './categoryErrors';
import { SavedSign, useReportSaved } from './SavedSign';
import { SettingsPanel } from './SettingRow';

// The list grows with every app ever used; the filter finds the rest.
const VISIBLE_APPS = 30;

const NO_CATEGORY = '';

const pluralizeApps = (count: number) => (count === 1 ? '1 app' : `${count} apps`);

const appSavedKey = (appName: string) => `appCategory.${appName}`;

// The cell's own inset, the width of the "Saved" sign (see SavedSign) and the gap after it.
const CATEGORY_HEADING_INSET = 'calc(0.5rem + 3.75rem + 0.5rem)';

// The heading row is as high as the rows under it, with the column names in it or with the bar for ticked apps:
// room for the bar's 32px select and buttons. One height in both states, so no row moves when a box is ticked.
const HEADING_CELL = { h: '11', py: '0', verticalAlign: 'middle' };

export const AppCategoryForm = () => {
    const appSettings = useStoreState((state) => state.appSettings);
    const categories = useStoreState((state) => state.categories);
    const fetchAppSettings = useStoreActions((actions) => actions.fetchAppSettings);
    const setCategoryForApp = useStoreActions((actions) => actions.setCategoryForApp);
    const setCategoryForApps = useStoreActions((actions) => actions.setCategoryForApps);
    const [query, setQuery] = useState('');
    const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
    const [bulkCategory, setBulkCategory] = useState(NO_CATEGORY);
    const [isApplying, setIsApplying] = useState(false);
    const reportSaved = useReportSaved();
    const assignedCount = appSettings.filter((app) => app.categoryId).length;
    const { visible, total } = useMemo(() => filterApps(appSettings, query, VISIBLE_APPS), [appSettings, query]);

    // CategoryForm, rendered next to this one, loads the categories.
    useEffect(() => {
        fetchAppSettings().catch((error) => showErrorToast('Could not load apps', error));
    }, [fetchAppSettings]);

    // Only apps in the list can be ticked, so a narrower filter also narrows what the bulk action changes.
    const selectedVisible = visible.filter((app) => selected.has(app.name));
    const allSelected = visible.length > 0 && selectedVisible.length === visible.length;
    const hasSelection = selectedVisible.length > 0;

    const toggleApp = (appName: string) => {
        setSelected((current) => {
            const next = new Set(current);
            if (!next.delete(appName)) {
                next.add(appName);
            }
            return next;
        });
    };

    const toggleAll = () => {
        setSelected(allSelected ? new Set() : new Set(visible.map((app) => app.name)));
    };

    const handleCategoryChange = async (appName: string, categoryId: string) => {
        try {
            await setCategoryForApp({ appName, categoryId: categoryId ? parseInt(categoryId, 10) : null });
            reportSaved(appSavedKey(appName));
        } catch (error) {
            showErrorToast(`Could not set category for ${appName}`, error);
        }
    };

    const applyToSelected = async () => {
        const appNames = selectedVisible.map((app) => app.name);
        const categoryId = bulkCategory ? parseInt(bulkCategory, 10) : null;
        const categoryName = categories.find((category) => category.id === categoryId)?.name;
        setIsApplying(true);
        try {
            await setCategoryForApps({ appNames, categoryId });
            toaster.create({
                title: categoryName
                    ? `${pluralizeApps(appNames.length)} set to ${categoryName}`
                    : `Category removed from ${pluralizeApps(appNames.length)}`,
                type: 'success',
                duration: 4000,
                closable: true,
            });
            setSelected(new Set());
        } catch (error) {
            showErrorToast(`Could not set the category for ${pluralizeApps(appNames.length)}`, error);
        } finally {
            setIsApplying(false);
        }
    };

    if (categories.length === 0) {
        return (
            <SettingsPanel mt={4}>
                <Box px={4} py={3}>
                    <Text as="h3" fontWeight="medium">
                        Category for each app
                    </Text>
                    <Text color="fg.muted" textStyle="xs" mt={0.5}>
                        {total} apps have been recorded. Add a category above, then choose one for each app here.
                    </Text>
                </Box>
            </SettingsPanel>
        );
    }

    const categoryOptions = (
        <>
            <option value={NO_CATEGORY}>No category</option>
            {categories.map((category) => (
                <option key={category.id} value={category.id}>
                    {category.name}
                </option>
            ))}
        </>
    );

    return (
        <SettingsPanel mt={4}>
            <Flex alignItems="center" justifyContent="space-between" gap={3} px={4} py={3}>
                <Box>
                    <Text as="h3" fontWeight="medium">
                        Category for each app
                    </Text>
                    <Text color="fg.muted" textStyle="xs" mt={0.5}>
                        {total === 0
                            ? 'No apps match.'
                            : visible.length < total
                              ? `Showing ${visible.length} of ${total} apps. Filter to find others.`
                              : `${assignedCount} of ${total} apps have a category. Tick apps to set several at once.`}
                    </Text>
                </Box>
                <InputGroup w="14rem" startElement={<AiOutlineSearch />} startElementProps={{ color: 'fg.muted' }}>
                    <Input
                        placeholder="Filter apps"
                        aria-label="Filter apps"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                    />
                </InputGroup>
            </Flex>
            <Box borderTopWidth="1px" borderColor="border">
                <Table.Root size="sm">
                    {/* The widths are set on the columns, not on the heading cells. The table's layout is fixed:
                        without these it takes its widths from the first row, and the bar for ticked apps is one
                        cell across two columns of that row. */}
                    <Table.ColumnGroup>
                        <Table.Column w="2.75rem" />
                        <Table.Column />
                        <Table.Column w="20.25rem" />
                    </Table.ColumnGroup>
                    <Table.Header>
                        <Table.Row bg={hasSelection ? 'brand.subtle' : undefined}>
                            <Table.ColumnHeader ps={4} {...HEADING_CELL}>
                                <IndeterminateCheckbox
                                    aria-label="Tick every app in the list"
                                    checked={allSelected}
                                    indeterminate={hasSelection && !allSelected}
                                    onChange={toggleAll}
                                />
                            </Table.ColumnHeader>
                            {hasSelection ? (
                                // A plain cell: as a heading it would be read out as the name of both columns.
                                // It starts where "App" starts and ends where the selects end.
                                <Table.Cell colSpan={2} ps={2} pe={4} {...HEADING_CELL}>
                                    <SelectionBar
                                        label="Set a category for the ticked apps"
                                        counted={pluralizeApps(selectedVisible.length)}
                                        onClear={() => setSelected(new Set())}
                                    >
                                        <chakra.label htmlFor="bulk-category" color="fg.muted">
                                            Category
                                        </chakra.label>
                                        <NativeSelect
                                            id="bulk-category"
                                            // Sets this select apart from the one in each row.
                                            aria-label="Category for the ticked apps"
                                            value={bulkCategory}
                                            onChange={(e) => setBulkCategory(e.target.value)}
                                            w="11rem"
                                            bg="bg"
                                        >
                                            {categoryOptions}
                                        </NativeSelect>
                                        <Button
                                            onClick={applyToSelected}
                                            loading={isApplying}
                                            // The count is in the same bar; the full name is for screen readers
                                            // and speech input.
                                            aria-label={`Apply to ${pluralizeApps(selectedVisible.length)}`}
                                        >
                                            Apply
                                        </Button>
                                    </SelectionBar>
                                </Table.Cell>
                            ) : (
                                <>
                                    <Table.ColumnHeader {...HEADING_CELL}>App</Table.ColumnHeader>
                                    {/* The select ends at the card's inner edge, where the switches, the number
                                        fields and Apply end. Before it is the place of the "Saved" sign, and the
                                        heading is set in past that place, so it starts where the select starts. */}
                                    <Table.ColumnHeader ps={CATEGORY_HEADING_INSET} pe={4} {...HEADING_CELL}>
                                        Category
                                    </Table.ColumnHeader>
                                </>
                            )}
                        </Table.Row>
                    </Table.Header>
                    <Table.Body>
                        {visible.map((app) => (
                            <Table.Row
                                key={app.id}
                                data-selected={selected.has(app.name) || undefined}
                                css={{ '&[data-selected]': { background: 'var(--chakra-colors-brand-subtle)' } }}
                            >
                                <Table.Cell ps={4}>
                                    <IndeterminateCheckbox
                                        aria-label={`Tick ${app.name}`}
                                        checked={selected.has(app.name)}
                                        onChange={() => toggleApp(app.name)}
                                    />
                                </Table.Cell>
                                <Table.Cell>
                                    <Flex alignItems="center" gap={2} minW={0}>
                                        <ColorSwatch color={app.color} />
                                        <AppIcon app={app.name} color={app.color} />
                                        <Text truncate>{app.name}</Text>
                                    </Flex>
                                </Table.Cell>
                                <Table.Cell pe={4}>
                                    <Flex alignItems="center" gap={2}>
                                        {/* Before the select, as it stands before a switch. Its place is
                                            kept while it is not shown, so the select does not move. */}
                                        <SavedSign name={appSavedKey(app.name)} />
                                        <NativeSelect
                                            aria-label={`Category for ${app.name}`}
                                            value={app.categoryId || NO_CATEGORY}
                                            onChange={(e) => handleCategoryChange(app.name, e.target.value)}
                                            flex="1"
                                            minW={0}
                                        >
                                            {categoryOptions}
                                        </NativeSelect>
                                    </Flex>
                                </Table.Cell>
                            </Table.Row>
                        ))}
                    </Table.Body>
                </Table.Root>
            </Box>
        </SettingsPanel>
    );
};
