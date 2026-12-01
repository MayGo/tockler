export interface DatepickerPhrases {
    datepickerStartDatePlaceholder: string;
    datepickerStartDateLabel: string;
    datepickerEndDateLabel: string;
    datepickerEndDatePlaceholder: string;
    resetDates: string;
    close: string;
}

export interface DateRangeInputPhrases extends DatepickerPhrases {
    startDateAriaLabel: string;
    endDateAriaLabel: string;
    startDatePlaceholder: string;
    endDatePlaceholder: string;
    /** Used while the range is one day and shows as a single field. */
    singleDateAriaLabel: string;
    singleDateTitle: string;
    chooseRange: string;
}

export interface DateSingleInputPhrases extends DatepickerPhrases {
    dateAriaLabel: string;
    datePlaceholder: string;
}

export const datepickerPhrases: DatepickerPhrases = {
    datepickerStartDatePlaceholder: 'Select',
    datepickerStartDateLabel: 'From',
    datepickerEndDatePlaceholder: 'Select',
    datepickerEndDateLabel: 'To',
    resetDates: 'Reset dates',
    close: 'Close',
};

export const dateRangeInputPhrases: DateRangeInputPhrases = {
    ...datepickerPhrases,

    startDateAriaLabel: 'Start date',
    endDateAriaLabel: 'End date',

    startDatePlaceholder: 'Start date',
    endDatePlaceholder: 'End date',

    singleDateAriaLabel: 'Date',
    singleDateTitle: 'Go to a day',
    chooseRange: 'Choose several days',
};

export const dateSingleInputPhrases: DateSingleInputPhrases = {
    ...datepickerPhrases,
    dateAriaLabel: 'Select date',
    datePlaceholder: 'Select date',
};
