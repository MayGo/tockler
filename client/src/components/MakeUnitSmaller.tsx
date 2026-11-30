import { Text } from '@chakra-ui/react';

/** Renders "7h 26m" with the unit letters smaller and quieter than the digits. */
export const MakeUnitSmaller = ({ children }: { children: string }) => {
    const values = children.split(/(\d+)/);

    return values.map((value, index) => {
        if (isNaN(Number(value)) || value.trim() === '') {
            return (
                <Text key={`${value}-${index}`} fontSize="0.7em" fontWeight="medium" as="span" color="fg.muted">
                    {value}
                </Text>
            );
        }
        return value;
    });
};
