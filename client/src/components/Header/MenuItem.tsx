import { chakra } from '@chakra-ui/react';
import { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';

const NavItem = chakra(NavLink, {
    base: {
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '1.5',
        px: '2.5',
        textStyle: 'sm',
        fontWeight: 'medium',
        color: 'fg.muted',
        whiteSpace: 'nowrap',
        transitionProperty: 'color, background-color',
        transitionDuration: 'fast',
        outline: '0',
        '& svg': { width: '1rem', height: '1rem', flexShrink: 0 },
        _hover: { color: 'fg', bg: 'bg.subtle' },
        _focusVisible: {
            outline: '2px solid',
            outlineColor: 'brand.focusRing',
            outlineOffset: '-2px',
            borderRadius: 'md',
        },
        // The current page: stronger text and a brand bar sitting on the header's bottom edge.
        '&[aria-current="page"]': {
            color: 'fg',
            _after: {
                content: '""',
                position: 'absolute',
                insetInline: '2.5',
                bottom: '-1px',
                height: '2px',
                bg: 'brand.solid',
                borderRadius: 'full',
            },
        },
    },
});

interface MenuItemProps {
    to: string;
    icon: ReactNode;
    title: string;
    end?: boolean;
}

export const MenuItem = ({ to, icon, title, end }: MenuItemProps) => (
    <NavItem to={to} end={end}>
        {icon}
        {title}
    </NavItem>
);
