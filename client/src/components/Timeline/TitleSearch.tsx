import { IconButton, Input, InputGroup } from '@chakra-ui/react';
import { ChangeEvent, memo, useState } from 'react';
import { AiOutlineClose, AiOutlineSearch } from 'react-icons/ai';
import { useDebouncedCallback } from 'use-debounce';
import { useStoreActions, useStoreState } from '../../store/easyPeasy';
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

    return (
        <InputGroup
            flex="1 1 10rem"
            maxW={{ base: 'none', lg: '16rem' }}
            startElement={<AiOutlineSearch />}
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
                placeholder="Highlight in timeline by title"
                aria-label="Highlight items by title"
                value={value}
                onChange={handleChange}
                onKeyDown={(event) => event.key === 'Escape' && clear()}
            />
        </InputGroup>
    );
});
