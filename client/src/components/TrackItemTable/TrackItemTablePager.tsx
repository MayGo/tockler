import { Flex, IconButton, NumberInput, Text } from '@chakra-ui/react';

import { Tooltip } from '../ui/tooltip';
import { ArrowLeftIcon, ArrowRightIcon, ChevronLeftIcon, ChevronRightIcon } from '../ui/icons';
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

    return (
        <Flex justifyContent="space-between" m={4} alignItems="center">
            <Flex>
                <Tooltip content="First Page">
                    <IconButton aria-label="First Page" onClick={() => gotoPage(0)} disabled={!canPreviousPage} mr={4}>
                        <ArrowLeftIcon h={3} w={3} />
                    </IconButton>
                </Tooltip>
                <Tooltip content="Previous Page">
                    <IconButton aria-label="Previous Page" onClick={previousPage} disabled={!canPreviousPage}>
                        <ChevronLeftIcon h={6} w={6} />
                    </IconButton>
                </Tooltip>
            </Flex>

            <Flex alignItems="center">
                <Text flexShrink={0} mr={8}>
                    Page{' '}
                    <Text fontWeight="bold" as="span">
                        {pageIndex + 1}
                    </Text>{' '}
                    of{' '}
                    <Text fontWeight="bold" as="span">
                        {Math.max(pageCount, 1)}
                    </Text>
                </Text>
                <Text flexShrink={0}>Go to page:</Text>{' '}
                <NumberInput.Root
                    ml={2}
                    mr={8}
                    w={28}
                    min={1}
                    max={Math.max(pageCount, 1)}
                    onValueChange={({ value }) => {
                        const currentPage = Number(value);
                        const page = currentPage ? currentPage - 1 : 0;
                        gotoPage(page);
                    }}
                    value={String(pageIndex + 1)}
                >
                    <NumberInput.Input />
                    <NumberInput.Control>
                        <NumberInput.IncrementTrigger />
                        <NumberInput.DecrementTrigger />
                    </NumberInput.Control>
                </NumberInput.Root>
                <NativeSelect
                    w={32}
                    value={pageSize}
                    onChange={(e) => {
                        setPageSize(Number(e.target.value));
                    }}
                >
                    {[10, 20, 30, 40, 50].map((size) => (
                        <option key={size} value={size}>
                            Show {size}
                        </option>
                    ))}
                </NativeSelect>
            </Flex>

            <Flex>
                <Tooltip content="Next Page">
                    <IconButton aria-label="Next Page" onClick={nextPage} disabled={!canNextPage}>
                        <ChevronRightIcon h={6} w={6} />
                    </IconButton>
                </Tooltip>
                <Tooltip content="Last Page">
                    <IconButton
                        aria-label="Last Page"
                        onClick={() => gotoPage(Math.max(pageCount - 1, 0))}
                        disabled={!canNextPage}
                        ml={4}
                    >
                        <ArrowRightIcon h={3} w={3} />
                    </IconButton>
                </Tooltip>
            </Flex>
        </Flex>
    );
};
