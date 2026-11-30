import { ITEM_TYPES } from '../utils';
import { NativeSelect } from './ui/native-select';

export const TypeSelect = ({ value, onChange }) => {
    return (
        <NativeSelect
            value={value}
            onChange={onChange}
            w="8rem"
            name="type-select"
            aria-label="Item type"
        >
            {Object.keys(ITEM_TYPES).map((key) => (
                <option key={key} value={key}>
                    {ITEM_TYPES[key]}
                </option>
            ))}
        </NativeSelect>
    );
};
