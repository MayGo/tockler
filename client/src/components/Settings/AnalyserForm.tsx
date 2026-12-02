import { Box, Button, HStack, Text } from '@chakra-ui/react';

import { useEffect, useState } from 'react';
import { AiOutlinePlus } from 'react-icons/ai';
import { ITrackItem } from '../../@types/ITrackItem';
import { TrackItemType } from '../../enum/TrackItemType';
import {
    fetchAnalyserSettings,
    getTaskAnalyserEnabled,
    saveAnalyserSettings,
    setTaskAnalyserEnabled,
} from '../../services/settings.api';
import { useStoreState } from '../../store/easyPeasy';
import { useReportSaved } from './SavedSign';
import { SettingRow, SettingsPanel, SettingsSection } from './SettingRow';
import { AnalyserItem } from './AnalyserForm.util';
import { AnalyserFormItem } from './AnalyserFormItem';
import { Switch } from '../ui/switch';

const defaultAnalyserSettings: AnalyserItem[] = [
    { findRe: '\\w+-\\d+.*JIRA', takeTitle: '', takeGroup: '\\w+-\\d+', enabled: true },
    { findRe: '9GAG', takeTitle: '', takeGroup: '9GAG', enabled: true },
];

const emptyItem: AnalyserItem = { findRe: '', takeTitle: '', takeGroup: '', enabled: false };

const EMPTY_APP_ITEMS: ITrackItem[] = [];

const ENABLED_SAVED_KEY = 'analyser.enabled';
const patternSavedKey = (index: number) => `analyser.pattern.${index}`;

export const AnalyserForm = () => {
    const timeItems = useStoreState((state) => state.timeItems);
    const appItems = timeItems[TrackItemType.AppTrackItem];
    const [analyserItems, setAnalyserItems] = useState<AnalyserItem[]>([]);
    const [isAnalyserEnabled, setIsAnalyserEnabled] = useState(false);
    const reportSaved = useReportSaved();

    useEffect(() => {
        async function fetchSettings() {
            const items = await fetchAnalyserSettings();
            setAnalyserItems(items || []);

            const enabled = await getTaskAnalyserEnabled();
            setIsAnalyserEnabled(enabled);
        }

        void fetchSettings();
    }, []);

    const removeItem = (index: number) => () => {
        analyserItems.splice(index, 1);
        setAnalyserItems([...analyserItems]);
        saveAnalyserSettings([...analyserItems]);
    };
    const saveItem = (index: number) => (data: AnalyserItem) => {
        analyserItems[index] = data;
        setAnalyserItems([...analyserItems]);
        saveAnalyserSettings([...analyserItems]);
        reportSaved(patternSavedKey(index));
    };

    const addItem = () => {
        setAnalyserItems([...analyserItems, emptyItem]);
    };

    const setDefaults = () => {
        setAnalyserItems([...analyserItems, ...defaultAnalyserSettings]);
        saveAnalyserSettings([...analyserItems, ...defaultAnalyserSettings]);
    };

    const handleAnalyserToggle = async (e) => {
        const enabled = e.target.checked;
        setIsAnalyserEnabled(enabled);
        await setTaskAnalyserEnabled(enabled);
        reportSaved(ENABLED_SAVED_KEY);
    };

    return (
        <SettingsSection
            id="analyser"
            title="Task suggestions"
            description="Offer to start a task when a window title matches a pattern."
        >
            <SettingsPanel>
                <SettingRow
                    label="Suggest tasks from window titles"
                    description="A notification offers to start the task. Notifications for Tockler must be allowed in your system settings."
                    savedKey={ENABLED_SAVED_KEY}
                >
                    <Switch checked={isAnalyserEnabled} onChange={handleAnalyserToggle} />
                </SettingRow>
                {isAnalyserEnabled && (
                    <Box px={4} py={3} borderTopWidth="1px" borderColor="border">
                        {analyserItems.length === 0 ? (
                            <Text color="fg.muted">
                                No patterns yet. Add one, or add the samples to see how they work.
                            </Text>
                        ) : (
                            <Box display="grid" gap={3}>
                                {analyserItems.map((item, index) => (
                                    <AnalyserFormItem
                                        key={index}
                                        appItems={appItems || EMPTY_APP_ITEMS}
                                        removeItem={removeItem(index)}
                                        saveItem={saveItem(index)}
                                        analyserItem={item}
                                        savedKey={patternSavedKey(index)}
                                        showLabels={index === 0}
                                    />
                                ))}
                            </Box>
                        )}
                        <HStack pt={4} gap={2}>
                            <Button onClick={addItem} variant="outline">
                                <AiOutlinePlus />
                                Add pattern
                            </Button>
                            <Button onClick={setDefaults} variant="outline">
                                Add sample patterns
                            </Button>
                        </HStack>
                    </Box>
                )}
            </SettingsPanel>
        </SettingsSection>
    );
};
