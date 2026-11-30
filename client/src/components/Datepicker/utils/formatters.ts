import dateFormat from 'date-fns/format';

export { weekdayLabelFormat as weekdayLabelFormatFn } from '@datepicker-react/hooks';

export const weekdayLabelFormatShort = (date: Date) => dateFormat(date, 'EEE');

export const dayLabelFormatFn = (date: Date) => dateFormat(date, 'd');
export const monthLabelFormatFn = (date: Date) => dateFormat(date, 'MMMM');

// Day first with the month spelled out, so 3 April cannot be read as 4 March.
export const defaultDisplayFormat = 'd MMM yyyy';
export const dayAriaLabelFormatFn = (date: Date) => dateFormat(date, 'EEEE, d MMMM yyyy');
