import { Box, Image } from '@chakra-ui/react';
import { useAppIcon, useHasAppIcons } from '../services/appIcons';

interface AppIconProps {
    app: string | undefined;
    /** Width and height in pixels. */
    size?: number;
}

/**
 * The icon of a recorded app. Decorative: the app's name is always beside it.
 * While no app has an icon nothing is drawn; once some do, apps without one get their initial in a neutral tile
 * so the names in a list still start at the same place.
 */
export const AppIcon = ({ app, size = 16 }: AppIconProps) => {
    const icon = useAppIcon(app);
    const hasIcons = useHasAppIcons();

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
    // The app's initial in a quiet tile reads as "no icon", where an empty frame would read as one that failed.
    return (
        <Box
            boxSize={`${size}px`}
            flexShrink={0}
            borderRadius="4px"
            bg="bg.muted"
            color="fg.muted"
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
