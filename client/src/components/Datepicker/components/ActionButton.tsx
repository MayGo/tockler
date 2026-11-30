import { IconButton, IconButtonProps } from '@chakra-ui/react';

import { Tooltip } from '../../ui/tooltip';

import { useStyleProps } from '../context/StylesContext';
import { ActionButtonStyles } from '../types';
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, ChevronUpIcon } from '../../ui/icons';

export interface ActionButtonProps extends Omit<IconButtonProps, 'aria-label'> {
    direction?: 'up' | 'right' | 'down' | 'left';
    tooltipLabel;
}

export const ActionButton = ({ direction, tooltipLabel, ...props }: ActionButtonProps) => {
    let IconComponent = ChevronLeftIcon;

    const styleProps = useStyleProps<ActionButtonStyles>({
        actionButton: {
            position: 'relative',
        },
    });

    if (direction === 'up') {
        IconComponent = ChevronUpIcon;
    } else if (direction === 'right') {
        IconComponent = ChevronRightIcon;
    } else if (direction === 'down') {
        IconComponent = ChevronDownIcon;
    } else if (direction === 'left') {
        IconComponent = ChevronLeftIcon;
    }

    return (
        <Tooltip content={tooltipLabel}>
            <IconButton variant="outline" aria-label={tooltipLabel} {...styleProps.actionButton} {...props}>
                <IconComponent />
            </IconButton>
        </Tooltip>
    );
};
