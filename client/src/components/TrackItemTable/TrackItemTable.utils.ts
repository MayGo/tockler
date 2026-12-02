import { Row, SortingState } from '@tanstack/react-table';
import { DateTime } from 'luxon';
import { ITrackItem } from '../../@types/ITrackItem';
import { TrackItemTableFeatures } from './trackItemTableFeatures';

/** Case-insensitive; every whitespace-separated word of `query` must appear somewhere in `value`, in any order. */
export const containsAllWords = (value: unknown, query: string) => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const text = (typeof value === 'string' || typeof value === 'number' ? String(value) : '').toLowerCase();
    return words.every((word) => text.includes(word));
};

export interface TableButtonsProps {
    selectedFlatRows: Row<TrackItemTableFeatures, ITrackItem>[];
    selectedRowIds: Record<string, boolean>;
    setAllFilters: () => void;
    hasActiveFilters?: boolean;
    isDefaultSorting?: boolean;
    setSortBy: (sortBy: SortingState) => void;
    pageIndex: number;
    pageSize: number;
    fetchData?: (options: { pageIndex: number; pageSize: number; sortBy: SortingState }) => void;
}

export const defaultTableButtonsProps: TableButtonsProps = {
    selectedFlatRows: [],
    selectedRowIds: {},
    setAllFilters: () => {},
    setSortBy: () => {},
    pageIndex: 0,
    pageSize: 10,
    fetchData: () => {},
};

export const pluralizeItems = (count: number) => `${count} ${count === 1 ? 'item' : 'items'}`;

/** A range of time as a list's Duration column names it: "15:40–17:40", with the days when it spans several. */
export const rangeLabel = ([from, to]: DateTime[]) => {
    if (!from || !to) {
        return '';
    }
    const format = from.hasSame(to, 'day') ? 'HH:mm' : 'd MMM HH:mm';
    return `${from.toFormat(format)}–${to.toFormat(format)}`;
};

/**
 * The whole story of a duration that the listed range cuts: the part inside the range, which the cell shows,
 * and the item's full length. "11m 24s inside 15:40–17:40, 22m 32s in total".
 */
export const cutDurationNote = ({ inRange, full, range }: { inRange: string; full: string; range?: string }) =>
    `${inRange} inside ${range || 'the listed range'}, ${full} in total`;
