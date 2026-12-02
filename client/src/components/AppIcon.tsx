import { Box, Image } from '@chakra-ui/react';
import { readableOn, themedColor } from '../color.util';
import { useAppIcon, useHasAppIcons } from '../services/appIcons';
import { useColorMode } from './ui/color-mode';

interface AppIconProps {
    app: string | undefined;
    /** Width and height in pixels. */
    size?: number;
    /** The app's own colour, for the tile of an app that has no icon. */
    color?: string | null;
}

/**
 * The icon of a recorded app. Decorative: the app's name is always beside it.
 * While no app has an icon nothing is drawn; once some do, apps without one get their initial in a tile of the
 * app's own colour, so the names in a list still start at the same place and two apps with the same initial
 * are still told apart.
 */
export const AppIcon = ({ app, size = 16, color }: AppIconProps) => {
    const icon = useAppIcon(app);
    const hasIcons = useHasAppIcons();
    const { colorMode } = useColorMode();

    if (icon) {
        return (
            <Image
                src={icon}
                alt=""
                aria-hidden
                draggable={false}
                boxSize={`${size}px`}
                flexShrink={0}
                data-testid="app-icon"
            />
        );
    }
    if (!hasIcons) {
        return null;
    }
    // The app's initial in a tile reads as "no icon", where an empty frame would read as one that failed.
    const fill = color ? themedColor(color, colorMode === 'dark') : undefined;
    return (
        <Box
            boxSize={`${size}px`}
            flexShrink={0}
            borderRadius="4px"
            bg={fill ?? 'bg.muted'}
            color={fill ? readableOn(fill) : 'fg.muted'}
            fontSize={`${Math.round(size * 0.625)}px`}
            fontWeight="semibold"
            lineHeight={`${size}px`}
            textAlign="center"
            textTransform="uppercase"
            aria-hidden
        >
            {(app ?? '').trim().charAt(0) || '?'}
        </Box>
    );
};
