import { chakra } from '@chakra-ui/react';
import React, { useEffect, useRef } from 'react';

interface IndeterminateCheckboxProps {
    indeterminate?: boolean;
    checked?: boolean;
    disabled?: boolean;
    onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
    'aria-label'?: string;
}

const tick =
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M3.5 8.5l3 3 6-6.5' fill='none' stroke='white' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\")";
const dash =
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M4 8h8' fill='none' stroke='white' stroke-width='2' stroke-linecap='round'/%3E%3C/svg%3E\")";

const Checkbox = chakra('input', {
    base: {
        appearance: 'none',
        display: 'block',
        width: '4',
        height: '4',
        margin: '0',
        flexShrink: 0,
        borderWidth: '1px',
        borderColor: 'border.control',
        borderRadius: 'sm',
        bg: 'bg',
        cursor: 'pointer',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        transitionProperty: 'background-color, border-color',
        transitionDuration: 'fast',
        _hover: { borderColor: { base: 'gray.600', _dark: 'gray.400' } },
        _checked: { bg: 'brand.solid', borderColor: 'brand.solid', backgroundImage: tick },
        _indeterminate: { bg: 'brand.solid', borderColor: 'brand.solid', backgroundImage: dash },
        _focusVisible: { outline: '2px solid', outlineColor: 'brand.focusRing', outlineOffset: '2px' },
        _disabled: { opacity: 0.5, cursor: 'not-allowed' },
    },
});

export const IndeterminateCheckbox: React.FC<IndeterminateCheckboxProps> = ({
    indeterminate = false,
    checked = false,
    disabled = false,
    onChange,
    ...rest
}) => {
    const ref = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (ref.current) {
            ref.current.indeterminate = !!indeterminate;
        }
    }, [indeterminate]);

    return <Checkbox type="checkbox" ref={ref} checked={checked} disabled={disabled} onChange={onChange} {...rest} />;
};
