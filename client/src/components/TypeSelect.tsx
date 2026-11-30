import { ITEM_TYPES } from '../utils';
import { NativeSelect } from './ui/native-select';

export const TypeSelect = ({ value, onChange }) => {
    return (
        <NativeSelect
            value={value}
            onChange={onChange}
            w="200px"
            name="type-select"
            aria-label="Type Select"
            aria-expanded="false"
            aria-haspopup="listbox"
        >
            {Object.keys(ITEM_TYPES).map((key) => (
                <option key={key} value={key}>
                    {ITEM_TYPES[key]}
                </option>
            ))}
        </NativeSelect>
    );
};
