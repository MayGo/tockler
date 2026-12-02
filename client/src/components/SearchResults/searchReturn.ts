import { createContext } from 'react';

/** What the Search page shows, in a form that can ride along in the router's navigation state. */
export interface SearchSnapshot {
    searchText: string;
    taskName: string;
    from: number;
    to: number;
    pageIndex: number;
    /** How the results are shown; left out, they are listed item by item. */
    view?: 'list' | 'app' | 'title';
}

/** The current search, for the row action that opens a result on the timeline and must be able to come back. */
export const SearchSnapshotContext = createContext<SearchSnapshot | null>(null);

/** Router state keys: the snapshot travels to the timeline and back under these names. */
export interface FromSearchState {
    fromSearch?: SearchSnapshot;
    /** The result that was opened, to mark it on the timeline. */
    openedItem?: { id: number; title: string };
}

export interface RestoreSearchState {
    restoreSearch?: SearchSnapshot;
}
