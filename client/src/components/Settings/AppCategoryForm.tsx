import { Box, Flex, Input, InputGroup, Table, Text } from '@chakra-ui/react';
import { useEffect, useMemo, useState } from 'react';
import { AiOutlineSearch } from 'react-icons/ai';
import { useStoreActions, useStoreState } from '../../store/easyPeasy';
import { SettingsPanel } from './SettingRow';
import { filterApps } from './AppCategoryForm.utils';
import { showErrorToast } from './categoryErrors';
import { NativeSelect } from '../ui/native-select';

// The list grows with every app ever used; the filter finds the rest.
const VISIBLE_APPS = 30;

export const AppCategoryForm = () => {
    const appSettings = useStoreState((state) => state.appSettings);
    const categories = useStoreState((state) => state.categories);
    const fetchAppSettings = useStoreActions((actions) => actions.fetchAppSettings);
    const setCategoryForApp = useStoreActions((actions) => actions.setCategoryForApp);
    const [query, setQuery] = useState('');
    const assignedCount = appSettings.filter((app) => app.categoryId).length;
    const { visible, total } = useMemo(() => filterApps(appSettings, query, VISIBLE_APPS), [appSettings, query]);

    // CategoryForm, rendered next to this one, loads the categories.
    useEffect(() => {
        fetchAppSettings().catch((error) => showErrorToast('Could not load apps', error));
    }, [fetchAppSettings]);

    const handleCategoryChange = async (appName: string, categoryId: string) => {
        try {
            await setCategoryForApp({ appName, categoryId: categoryId ? parseInt(categoryId, 10) : null });
        } catch (error) {
            showErrorToast(`Could not set category for ${appName}`, error);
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
                              : `${assignedCount} of ${total} apps have a category`}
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
                    <Table.Header>
                        <Table.Row>
                            <Table.ColumnHeader ps={4}>App</Table.ColumnHeader>
                            <Table.ColumnHeader w="16rem" pe={4}>
                                Category
                            </Table.ColumnHeader>
                        </Table.Row>
                    </Table.Header>
                    <Table.Body>
                        {visible.map((app) => (
                            <Table.Row key={app.id}>
                                <Table.Cell ps={4}>{app.name}</Table.Cell>
                                <Table.Cell pe={4}>
                                    <NativeSelect
                                        aria-label={`Category for ${app.name}`}
                                        value={app.categoryId || ''}
                                        onChange={(e) => handleCategoryChange(app.name, e.target.value)}
                                        size="xs"
                                        h={7}
                                    >
                                        <option value="">No category</option>
                                        {categories.map((cat) => (
                                            <option key={cat.id} value={cat.id}>
                                                {cat.name}
                                            </option>
                                        ))}
                                    </NativeSelect>
                                </Table.Cell>
                            </Table.Row>
                        ))}
                    </Table.Body>
                </Table.Root>
            </Box>
        </SettingsPanel>
    );
};
