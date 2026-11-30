import { range } from 'lodash';
import { NativeSelect } from '../ui/native-select';

export const YearSelect = ({ value, onChange }) => {
    var currentYear = new Date().getFullYear();
    const years = range(2016, currentYear + 1);

    return (
        <NativeSelect aria-label="Year" w="5.5rem" value={value} onChange={onChange}>
            {years.map((year) => (
                <option key={year} value={year}>
                    {year}
                </option>
            ))}
        </NativeSelect>
    );
};
