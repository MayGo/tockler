import {
    columnFacetingFeature,
    columnFilteringFeature,
    columnSizingFeature,
    createFacetedMinMaxValues,
    createFacetedRowModel,
    createFacetedUniqueValues,
    createFilteredRowModel,
    createPaginatedRowModel,
    createSortedRowModel,
    filterFn_equalsString,
    rowPaginationFeature,
    rowSelectionFeature,
    rowSortingFeature,
    sortFn_alphanumeric,
    sortFn_text,
    tableFeatures,
} from '@tanstack/react-table';

export const trackItemTableFeatures = tableFeatures({
    columnFacetingFeature,
    columnFilteringFeature,
    columnSizingFeature,
    rowPaginationFeature,
    rowSelectionFeature,
    rowSortingFeature,
    filteredRowModel: createFilteredRowModel(),
    sortedRowModel: createSortedRowModel(),
    paginatedRowModel: createPaginatedRowModel(),
    facetedRowModel: createFacetedRowModel(),
    facetedMinMaxValues: createFacetedMinMaxValues(),
    facetedUniqueValues: createFacetedUniqueValues(),
    // String filter names resolve only against what is registered here.
    filterFns: { equalsString: filterFn_equalsString },
    // Text columns sort with one of these two; number columns fall back to the built-in basic sort.
    sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text },
});

export type TrackItemTableFeatures = typeof trackItemTableFeatures;
