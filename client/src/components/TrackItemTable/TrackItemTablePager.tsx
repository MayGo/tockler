import { ButtonGroup, Flex, IconButton, NumberInput, Text } from '@chakra-ui/react';

import { Tooltip } from '../ui/tooltip';
import { LuChevronFirst, LuChevronLast, LuChevronLeft, LuChevronRight } from 'react-icons/lu';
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
    setPageSize: (size: number) => void;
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
}: TrackItemTablePagerProps) => {
    if (pageCount === 0) return null;

    const lastPage = Math.max(pageCount, 1);

    return (
        <Flex as="nav" aria-label="Table pages" alignItems="center" gap={3} flexWrap="wrap">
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

            <Flex alignItems="center" gap={2}>
                <Text color="fg.muted" whiteSpace="nowrap" aria-hidden>
                    Page
                </Text>
                <NumberInput.Root
                    w="4.5rem"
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
                    <NumberInput.Control>
                        <NumberInput.IncrementTrigger />
                        <NumberInput.DecrementTrigger />
                    </NumberInput.Control>
                </NumberInput.Root>
                <Text color="fg.muted" whiteSpace="nowrap">
                    of {lastPage}
                </Text>
            </Flex>

            <ButtonGroup attached variant="outline">
                <Tooltip content="First page">
                    <IconButton aria-label="First page" onClick={() => gotoPage(0)} disabled={!canPreviousPage}>
                        <LuChevronFirst />
                    </IconButton>
                </Tooltip>
                <Tooltip content="Previous page">
                    <IconButton aria-label="Previous page" onClick={previousPage} disabled={!canPreviousPage}>
                        <LuChevronLeft />
                    </IconButton>
                </Tooltip>
                <Tooltip content="Next page">
                    <IconButton aria-label="Next page" onClick={nextPage} disabled={!canNextPage}>
                        <LuChevronRight />
                    </IconButton>
                </Tooltip>
                <Tooltip content="Last page">
                    <IconButton
                        aria-label="Last page"
                        onClick={() => gotoPage(Math.max(pageCount - 1, 0))}
                        disabled={!canNextPage}
                    >
                        <LuChevronLast />
                    </IconButton>
                </Tooltip>
            </ButtonGroup>
        </Flex>
    );
};
