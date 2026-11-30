import { VStack, Separator } from '@chakra-ui/react';
import '../../types/electron-bridge';
import { AnalyserForm } from './AnalyserForm';
import { AppCategoryForm } from './AppCategoryForm';
import { AppForm } from './AppForm';
import { AppVersion } from './AppVersion';
import { CategoryForm } from './CategoryForm';
import { DataForm } from './DataForm';
import { WorkForm } from './WorkForm';

export const SettingsForm = () => {
    return (
        <VStack gap={4} p={4} alignItems="flex-start" width="100%">
            <WorkForm />
            <DataForm />
            <AppForm />
            <CategoryForm />
            <AppCategoryForm />
            <AnalyserForm />

            <Separator my={2} />

            <AppVersion />
        </VStack>
    );
};
