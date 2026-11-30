import { NativeSelect } from '../ui/native-select';

export const MonthSelect = ({ value, onChange }) => {
    const months = [
        'January',
        'February',
        'March',
        'April',
        'May',
        'June',
        'July',
        'August',
        'September',
        'October',
        'November',
        'December',
    ];
    return (
        <NativeSelect aria-label="Month" w="8.5rem" value={value} onChange={onChange}>
            {months.map((month, idx) => (
                <option key={month} value={idx}>
                    {month}
                </option>
            ))}
        </NativeSelect>
    );
};
