import flatpickr from 'flatpickr'

// datePickerHelper's default timeFormat, appended to the format when enableTime is on
export const DEFAULT_TIME_FORMAT = 'at h:i K'

const RANGE_SEPARATOR = ' to '

type DatePickerFormat = { format: string, enableTime: boolean }

// A Rails Date Picker's input format, readable before its calendar initializes.
// The kit only sets these data attributes when no selection_type plugin changes the format.
export const datePickerFormatFor = (input: Element | null): DatePickerFormat | null => {
  const kit = input?.closest<HTMLElement>('[data-pb-date-format]')
  const format = kit?.dataset.pbDateFormat
  if (!format) return null
  const enableTime = kit.dataset.pbDateEnableTime === 'true'
  return { format: enableTime ? `${format} ${DEFAULT_TIME_FORMAT}` : format, enableTime }
}

// Dates as the input's Date Picker would display them, or null if its format is unknown
export const formatDatesFor = (input: Element | null, dates: Date[]): string | null => {
  const pickerFormat = datePickerFormatFor(input)
  if (!pickerFormat) return null
  return dates.map((date) => flatpickr.formatDate(date, pickerFormat.format)).join(RANGE_SEPARATOR)
}

// Parse a value in the input's Date Picker format, or null if the format is unknown or doesn't match
export const parseDatesFor = (input: Element | null, value: string): Date[] | null => {
  const pickerFormat = datePickerFormatFor(input)
  if (!pickerFormat || !value) return null
  const dates = value.split(RANGE_SEPARATOR).map((part) => flatpickr.parseDate(part, pickerFormat.format))
  return dates.every((date) => date && !Number.isNaN(date.getTime())) ? dates : null
}
