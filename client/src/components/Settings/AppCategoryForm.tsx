import { Box, Input, InputGroup, Table, Text, VStack } from '@chakra-ui/react';
import { useEffect, useMemo, useState } from 'react';
import { AiOutlineSearch } from 'react-icons/ai';
import { useStoreActions, useStoreState } from '../../store/easyPeasy';
import { Card } from '../Card';
import { filterApps } from './AppCategoryForm.utils';
import { showErrorToast } from './categoryErrors';
import { NativeSelect } from '../ui/native-select';

export const AppCategoryForm = () => {
    const appSettings = useStoreState((state) => state.appSettings);
    const categories = useStoreState((state) => state.categories);
    const fetchAppSettings = useStoreActions((actions) => actions.fetchAppSettings);
    const setCategoryForApp = useStoreActions((actions) => actions.setCategoryForApp);
    const [query, setQuery] = useState('');
    const { visible, total } = useMemo(() => filterApps(appSettings, query), [appSettings, query]);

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

    return (
        <Card title="App Categories" extra={null}>
            <VStack gap={4} align="stretch">
                <InputGroup maxW="320px" startElement={<AiOutlineSearch />} startElementProps={{ color: 'inherit' }}>
                    <Input
                        size="sm"
                        placeholder="Filter apps"
                        aria-label="Filter apps"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                    />
                </InputGroup>
                <Box maxH="480px" overflowY="auto">
                    <Table.Root size="sm">
                        <Table.Header position="sticky" top={0} zIndex={1} bg="inherit">
                            <Table.Row>
                                <Table.ColumnHeader>Application</Table.ColumnHeader>
                                <Table.ColumnHeader>Category</Table.ColumnHeader>
                            </Table.Row>
                        </Table.Header>
                        <Table.Body>
                            {visible.map((app) => (
                                <Table.Row key={app.id}>
                                    <Table.Cell>{app.name}</Table.Cell>
                                    <Table.Cell>
                                        <NativeSelect
                                            value={app.categoryId || ''}
                                            onChange={(e) => handleCategoryChange(app.name, e.target.value)}
                                            size="sm"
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
                <Text fontSize="sm" color="gray.500">
                    {total === 0
                        ? 'No apps match.'
                        : visible.length < total
                          ? `Showing ${visible.length} of ${total} apps. Filter to find others.`
                          : `${total} apps`}
                </Text>
            </VStack>
        </Card>
    );
};
