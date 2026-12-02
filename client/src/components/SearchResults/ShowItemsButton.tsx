import { Box, Button, SystemStyleObject } from '@chakra-ui/react';
import { LuList } from 'react-icons/lu';
import { SHORT_WINDOW } from '../../theme/theme.utils';
import { Tooltip } from '../ui/tooltip';

/**
 * A list wide enough for the words "Show items" in each of its rows, with the names keeping their room. The list
 * has to be a size container (`containerType="inline-size"`) for this to apply.
 */
const WIDE_LIST = '@container (min-width: 25rem)';

/** Where the words stand beside the icon. Everywhere else the button is the icon alone. */
type WordsShownIn = 'wideWindow' | 'wideList';

// The button's side padding and whether the words show, for each case.
const WORDS: Record<WordsShownIn, { button: SystemStyleObject; words: SystemStyleObject }> = {
    wideWindow: {
        button: { px: { base: 0, lg: 2 } },
        words: { display: { base: 'none', lg: 'inline' } },
    },
    wideList: {
        button: { px: 0, [WIDE_LIST]: { px: 2 } },
        words: { display: 'none', [WIDE_LIST]: { display: 'inline' } },
    },
};

interface ShowItemsButtonProps {
    /** What the row is about. Screen readers hear "Show items: Slack". */
    name: string;
    /** Says where the items open. */
    tooltip: string;
    wordsShownIn: WordsShownIn;
    onClick: () => void;
}

/**
 * The action at the end of a row that stands for many items: lists those items. One button for every such row
 * in the app, so it is learned once.
 */
export const ShowItemsButton = ({ name, tooltip, wordsShownIn, onClick }: ShowItemsButtonProps) => (
    // With room, the action says what it does; an icon alone left that to a tooltip.
    <Tooltip content={tooltip} positioning={{ placement: 'left' }}>
        <Button
            variant="ghost"
            size="xs"
            h={7}
            minW={7}
            // The size of the row's own text: smaller, it was the smallest words on the page.
            textStyle="sm"
            // Quiet in a column of twenty; full ink on the row being pointed at and on focus.
            color="fg.muted"
            _hover={{ color: 'fg' }}
            _focusVisible={{ color: 'fg' }}
            css={{
                '& svg': { width: '1rem', height: '1rem' },
                // A short window has 32px rows; the button shrinks with them.
                [SHORT_WINDOW]: { height: '1.5rem', minWidth: '1.5rem' },
                ...WORDS[wordsShownIn].button,
            }}
            aria-label={`Show items: ${name}`}
            onClick={onClick}
        >
            <LuList />
            <Box as="span" css={WORDS[wordsShownIn].words}>
                Show items
            </Box>
        </Button>
    </Tooltip>
);
