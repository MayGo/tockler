import { Box, Image } from '@chakra-ui/react';
import { LuAppWindow } from 'react-icons/lu';
import { useAppIcon, useHasAppIcons } from '../services/appIcons';

interface AppIconProps {
    app: string | undefined;
    /** Width and height in pixels. */
    size?: number;
}

/**
 * The icon of a recorded app. Decorative: the app's name is always beside it.
 * While no app has an icon nothing is drawn; once some do, apps without one get a neutral mark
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
    return (
        <Box
            boxSize={`${size}px`}
            flexShrink={0}
            color="fg.subtle"
            display="inline-flex"
            alignItems="center"
            justifyContent="center"
            aria-hidden
        >
            <LuAppWindow size={Math.round(size * 0.875)} />
        </Box>
    );
};
