import { Button, IconButton, Input, InputGroup, useBreakpointValue } from '@chakra-ui/react';
import { ChangeEvent, memo, useState } from 'react';
import { AiOutlineClose } from 'react-icons/ai';
import { LuListFilter } from 'react-icons/lu';
import { useDebouncedCallback } from 'use-debounce';
import { useStoreActions, useStoreState } from '../../store/easyPeasy';
import { Tooltip } from '../ui/tooltip';
import { normalizeKeyword } from './titleSearch.utils';

export const TitleSearch = memo(() => {
    const titleSearch = useStoreState((state) => state.titleSearch);
    const setTitleSearch = useStoreActions((actions) => actions.setTitleSearch);
    const [value, setValue] = useState(titleSearch);
    const [syncedTitleSearch, setSyncedTitleSearch] = useState(titleSearch);

    // Follow changes made elsewhere (e.g. "Show all" under the table). Our own debounced updates already match.
    if (titleSearch !== syncedTitleSearch) {
        setSyncedTitleSearch(titleSearch);
        if (normalizeKeyword(titleSearch) !== normalizeKeyword(value)) {
            setValue(titleSearch);
        }
    }

    const setTitleSearchDebounced = useDebouncedCallback(setTitleSearch, 250);

    const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
        setValue(event.target.value);
        setTitleSearchDebounced(event.target.value);
    };

    const clear = () => {
        setValue('');
        setTitleSearchDebounced.cancel();
        setTitleSearch('');
    };

    // In a narrow window the field is an icon until it is opened or holds text; open, it takes a row of its own.
    const isWide = useBreakpointValue({ base: false, lg: true }) ?? true;
    const [isOpen, setIsOpen] = useState(false);
    const isCollapsed = !isWide && !isOpen && !value;

    if (isCollapsed) {
        return (
            <Tooltip content="Filter the items in view by title">
                {/* The word stays in a narrow window; only the field folds away. */}
                <Button variant="outline" px={3} aria-label="Filter by title" onClick={() => setIsOpen(true)}>
                    <LuListFilter />
                    Filter
                </Button>
            </Tooltip>
        );
    }

    return (
        <InputGroup
            flex="1 1 7rem"
            maxW={{ base: 'none', lg: '16rem' }}
            data-filter-open={isWide ? undefined : ''}
            startElement={<LuListFilter />}
            startElementProps={{ color: 'fg.muted', fontSize: 'sm' }}
            endElement={
                value ? (
                    <IconButton aria-label="Clear title search" size="xs" variant="ghost" onClick={clear}>
                        <AiOutlineClose />
                    </IconButton>
                ) : undefined
            }
        >
            <Input
                placeholder="Filter titles"
                aria-label="Filter by title"
                value={value}
                onChange={handleChange}
                // Opened from the icon, so the caret goes straight into the field.
                autoFocus={!isWide && isOpen}
                onBlur={() => setIsOpen(false)}
                onKeyDown={(event) => event.key === 'Escape' && clear()}
            />
        </InputGroup>
    );
});
