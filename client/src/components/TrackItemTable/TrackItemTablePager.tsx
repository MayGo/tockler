import { Flex, IconButton, NumberInput, Text } from '@chakra-ui/react';

import { Tooltip } from '../ui/tooltip';
import { LuChevronLeft, LuChevronRight } from 'react-icons/lu';
import { NativeSelect } from '../ui/native-select';

interface TrackItemTablePagerProps {
    gotoPage: (page: number) => void;
    canPreviousPage: boolean;
    previousPage: () => void;
    pageIndex: number;
    pageSize: number;
    nextPage: () => void;
    canNextPage: boolean;
    pageCount: number;
    /** Left out above a list, where the same pager stands without the choice of page size. */
    setPageSize?: (size: number) => void;
    /** The name of this set of page controls, for when a page has two. */
    label?: string;
}

export const TrackItemTablePager = ({
    gotoPage,
    canPreviousPage,
    previousPage,
    pageIndex,
    pageSize,
    nextPage,
    canNextPage,
    pageCount,
    setPageSize,
    label = 'Table pages',
}: TrackItemTablePagerProps) => {
    if (pageCount === 0) return null;

    const lastPage = Math.max(pageCount, 1);

    return (
        <Flex as="nav" aria-label={label} alignItems="center" gap={3} flexWrap="wrap">
            {setPageSize && (
                <NativeSelect
                    w="7.5rem"
                    aria-label="Rows per page"
                    value={pageSize}
                    onChange={(e) => {
                        setPageSize(Number(e.target.value));
                    }}
                >
                    {[10, 20, 30, 40, 50].map((size) => (
                        <option key={size} value={size}>
                            {size} per page
                        </option>
                    ))}
                </NativeSelect>
            )}

            {/* With a single page there is nowhere to go: only the page size stays. Otherwise arrows either side
                of the page, whose number is a field, so any page is one entry away. The same above a list of
                search results and under it. */}
            <Flex alignItems="center" gap={1} display={pageCount > 1 ? 'flex' : 'none'}>
                <Tooltip content="Previous page">
                    <IconButton
                        variant="outline"
                        aria-label="Previous page"
                        onClick={previousPage}
                        disabled={!canPreviousPage}
                    >
                        <LuChevronLeft />
                    </IconButton>
                </Tooltip>
                <Flex alignItems="center" gap={2} px={1}>
                    <Text color="fg.muted" whiteSpace="nowrap" aria-hidden>
                        Page
                    </Text>
                    <NumberInput.Root
                        w="3.5rem"
                        size="sm"
                        min={1}
                        max={lastPage}
                        onValueChange={({ value }) => {
                            const currentPage = Number(value);
                            const page = currentPage ? currentPage - 1 : 0;
                            gotoPage(page);
                        }}
                        value={String(pageIndex + 1)}
                    >
                        <NumberInput.Input aria-label={`Page, ${pageIndex + 1} of ${lastPage}`} />
                    </NumberInput.Root>
                    <Text color="fg.muted" whiteSpace="nowrap" fontVariantNumeric="tabular-nums">
                        of {lastPage.toLocaleString('en-GB')}
                    </Text>
                </Flex>
                <Tooltip content="Next page">
                    <IconButton variant="outline" aria-label="Next page" onClick={nextPage} disabled={!canNextPage}>
                        <LuChevronRight />
                    </IconButton>
                </Tooltip>
            </Flex>
        </Flex>
    );
};
