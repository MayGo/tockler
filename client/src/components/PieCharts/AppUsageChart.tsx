import { memo, ReactNode, useEffect, useMemo, useState } from 'react';

import { Box, Button, ButtonGroup, Flex, Text, VisuallyHidden } from '@chakra-ui/react';
import { useNavigate } from 'react-router-dom';
import { ITrackItem } from '../../@types/ITrackItem';
import { TrackItemType } from '../../enum/TrackItemType';
import { Logger } from '../../logger';
import { useStoreActions, useStoreState } from '../../store/easyPeasy';
import { formatDurationCompact, formatDurationInternal } from '../../utils';
import { themedColor } from '../../color.util';
import { AppIcon } from '../AppIcon';
import { CardBox } from '../CardBox';
import { useColorMode } from '../ui/color-mode';
import { Tooltip } from '../ui/tooltip';
import { matchesTitleKeyword } from '../Timeline/titleSearch.utils';
import { useTitleSearchMatches } from '../Timeline/useTitleSearchMatches';
import { getUsageBars, UNCATEGORIZED } from './AppUsageChart.utils';
import { ColorSwatch } from '../ColorSwatch';

type ViewMode = 'app' | 'category';

const EMPTY_ARRAY: ITrackItem[] = [];

// The legend lists this many rows before "Show all".
const LEGEND_LIMIT = 8;

const formatShare = (share: number) => (share < 0.01 ? '<1%' : `${Math.round(share * 100)}%`);

interface AppUsageChartProps {
    /** One line: the bar and the three biggest shares. For windows too short to show the full card. */
    compact?: boolean;
    /** Shown in the card's header after the view switch. */
    headerExtra?: ReactNode;
    /** The card stands in the column beside the list of items: as tall as its rows, one column of them. */
    rail?: boolean;
}

export const AppUsageChart = memo(({ compact = false, headerExtra, rail = false }: AppUsageChartProps) => {
    const visibleTimerange = useStoreState((state) => state.visibleTimerange);
    const allAppItems = useStoreState((state) => state.timeItems[TrackItemType.AppTrackItem]) || EMPTY_ARRAY;
    // A title filter narrows this card like the chart and the table, so the whole page shows one selection.
    const { keyword } = useTitleSearchMatches();
    const appItems = useMemo(
        () => (keyword ? allAppItems.filter((item) => matchesTitleKeyword(item, keyword)) : allAppItems),
        [allAppItems, keyword],
    );
    const appSettings = useStoreState((state) => state.appSettings);
    const fetchAppSettings = useStoreActions((actions) => actions.fetchAppSettings);
    const navigate = useNavigate();
    const isDark = useColorMode().colorMode === 'dark';
    const [viewMode, setViewMode] = useState<ViewMode>('app');

    useEffect(() => {
        if (viewMode === 'category') {
            fetchAppSettings().catch((error) => Logger.error('Failed to load app categories', error));
        }
    }, [viewMode, fetchAppSettings]);

    const categoryByApp = useMemo(
        () => new Map(appSettings.map((setting) => [setting.name, setting.category])),
        [appSettings],
    );

    const bars = useMemo(
        () =>
            getUsageBars(appItems, visibleTimerange, (item) =>
                viewMode === 'app'
                    ? { name: item.app, color: item.color }
                    : (categoryByApp.get(item.app) ?? UNCATEGORIZED),
            ),
        [appItems, visibleTimerange, viewMode, categoryByApp],
    );

    const [showAll, setShowAll] = useState(false);

    const totalMs = bars.reduce((sum, bar) => sum + bar.timeDiffInMs, 0);
    const rows = bars.map((bar) => ({ ...bar, share: totalMs > 0 ? bar.timeDiffInMs / totalMs : 0 }));
    const legendRows = showAll ? rows : rows.slice(0, LEGEND_LIMIT);
    const hiddenCount = rows.length - legendRows.length;

    const onlyUncategorized =
        viewMode === 'category' && rows.length > 0 && rows.every((row) => row.name === UNCATEGORIZED.name);

    const viewToggle = (
        <ButtonGroup attached variant="outline" role="group" aria-label="Group usage by">
            <Button
                onClick={() => setViewMode('app')}
                variant={viewMode === 'app' ? 'subtle' : 'outline'}
                aria-pressed={viewMode === 'app'}
                zIndex={viewMode === 'app' ? 1 : undefined}
            >
                By app
            </Button>
            <Button
                onClick={() => setViewMode('category')}
                variant={viewMode === 'category' ? 'subtle' : 'outline'}
                aria-pressed={viewMode === 'category'}
                zIndex={viewMode === 'category' ? 1 : undefined}
            >
                By category
            </Button>
        </ButtonGroup>
    );

    const categoryPrompt = (
        <Flex alignItems="center" gap={2} flexWrap="wrap">
            <Text color="fg.muted">No app has a category yet.</Text>
            <Button variant="outline" onClick={() => navigate('/app/settings', { state: { section: 'categories' } })}>
                Set up categories
            </Button>
        </Flex>
    );

    const usageBar = (
        <Flex
            h={compact ? '10px' : '20px'}
            gap="2px"
            borderRadius="sm"
            overflow="hidden"
            role="img"
            aria-label={`Share of time: ${rows
                .slice(0, 5)
                .map((row) => `${row.name} ${formatShare(row.share)}`)
                .join(', ')}`}
        >
            {rows.map((row) => (
                <Tooltip
                    key={row.name}
                    content={`${row.name} · ${formatDurationInternal(row.timeDiffInMs)} · ${formatShare(row.share)}`}
                    openDelay={100}
                >
                    <Box flexGrow={row.timeDiffInMs} flexBasis={0} minW="2px" bg={themedColor(row.color, isDark)} />
                </Tooltip>
            ))}
        </Flex>
    );

    if (compact) {
        return (
            <Flex alignItems="center" gap={3} flex="1" minW={0} overflow="hidden">
                {/* The strip opens with its scope ("Visible range:"); the bar and app names say the rest. */}
                <VisuallyHidden>App usage</VisuallyHidden>
                {onlyUncategorized ? (
                    categoryPrompt
                ) : rows.length === 0 ? (
                    <Text color="fg.muted">Nothing in the visible range.</Text>
                ) : (
                    <>
                        {/* The bar gives up its width before the name beside it is cut. The shrink factor is large
                            enough that the name's share of the squeeze rounds to nothing: a thirtieth of a pixel
                            was enough to put an ellipsis on a name that had room. */}
                        <Box flex="1 1000000 8rem" minW={{ base: '2.5rem', lg: '6rem' }}>
                            {usageBar}
                        </Box>
                        <Flex as="ul" listStyleType="none" columnGap={3} flexShrink={1} minW={0}>
                            {rows.slice(0, 3).map((row, index) => (
                                <Flex
                                    as="li"
                                    key={row.name}
                                    alignItems="center"
                                    gap={1.5}
                                    // Lets the name inside shrink, so the share after it keeps its place.
                                    minW={0}
                                    // One share up to the default size, two when wide, three when very wide: the
                                    // strip must never run into the tasks named beside it.
                                    display={
                                        index === 0
                                            ? 'flex'
                                            : index === 1
                                              ? { base: 'none', xl: 'flex' }
                                              : { base: 'none', '2xl': 'flex' }
                                    }
                                >
                                    <ColorSwatch color={row.color} />
                                    {/* The name gives way before the number: "Visual Stu… 46%", never "46". */}
                                    <Text truncate minW={0} maxW="9rem">
                                        {row.name}
                                    </Text>
                                    <Text color="fg.muted" flexShrink={0}>
                                        {formatShare(row.share)}
                                    </Text>
                                </Flex>
                            ))}
                        </Flex>
                        {rows.length > 1 && (
                            <Text
                                color="fg.muted"
                                whiteSpace="nowrap"
                                flexShrink={0}
                                display={{ base: 'block', xl: 'none' }}
                            >
                                +{rows.length - 1} more
                            </Text>
                        )}
                        {rows.length > 2 && (
                            <Text
                                color="fg.muted"
                                whiteSpace="nowrap"
                                flexShrink={0}
                                display={{ base: 'none', xl: 'block', '2xl': 'none' }}
                            >
                                +{rows.length - 2} more
                            </Text>
                        )}
                        {rows.length > 3 && (
                            <Text
                                color="fg.muted"
                                whiteSpace="nowrap"
                                flexShrink={0}
                                display={{ base: 'none', '2xl': 'block' }}
                            >
                                +{rows.length - 3} more
                            </Text>
                        )}
                    </>
                )}
            </Flex>
        );
    }

    return (
        <CardBox
            title="App usage"
            subtitle={keyword ? 'Visible range, matching titles' : 'Visible range'}
            extra={
                <Flex alignItems="center" gap={2}>
                    {viewToggle}
                    {headerExtra}
                </Flex>
            }
            h={rail ? undefined : '100%'}
            stackedTitle={rail}
            fillBody={onlyUncategorized}
        >
            {onlyUncategorized ? (
                // In the middle of the card, which is as tall as the Tasks card beside it.
                <Flex h="100%" alignItems="center" justifyContent="center">
                    {categoryPrompt}
                </Flex>
            ) : rows.length === 0 ? (
                <Text color="fg.muted">
                    {keyword
                        ? 'No matching titles in this range.'
                        : allAppItems.length === 0
                          ? 'Nothing was recorded on this day.'
                          : 'No app usage in the visible range.'}
                </Text>
            ) : (
                <>
                    {usageBar}
                    <Box
                        as="ul"
                        mt={3}
                        // Columns that fill top to bottom, so each reads down in order of time. Wide enough for
                        // a name such as “Visual Studio Code” beside an hours-long duration.
                        css={{ columnWidth: '19.5rem', columnGap: 'var(--chakra-spacing-6)' }}
                        listStyleType="none"
                    >
                        {legendRows.map((row) => (
                            <Flex
                                as="li"
                                key={row.name}
                                alignItems="center"
                                gap={2}
                                minW={0}
                                h={6}
                                mb={1}
                                breakInside="avoid"
                            >
                                <ColorSwatch color={row.color} />
                                {viewMode === 'app' && <AppIcon app={row.name} color={row.color} />}
                                <Text flex="1" minW={0} truncate title={row.name}>
                                    {row.name}
                                </Text>
                                <Text color="fg.muted" whiteSpace="nowrap" fontVariantNumeric="tabular-nums">
                                    {/* Like the Tasks card beside it: no seconds once there is an hour. */}
                                    {formatDurationCompact(row.timeDiffInMs)}
                                </Text>
                                <Text color="fg.subtle" textStyle="xs" w="2.25rem" textAlign="right">
                                    {formatShare(row.share)}
                                </Text>
                            </Flex>
                        ))}
                    </Box>
                    {(hiddenCount > 0 || showAll) && rows.length > LEGEND_LIMIT && (
                        <Button variant="outline" mt={3} onClick={() => setShowAll(!showAll)}>
                            {showAll ? 'Show fewer' : `Show all ${rows.length}`}
                        </Button>
                    )}
                </>
            )}
        </CardBox>
    );
});
