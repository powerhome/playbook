import datePickerHelper from './date_picker_helper'
import { syncQuickPickDateTarget } from '../pb_dropdown/utilities/quickpickDateSync'

describe('datePickerHelper with a pending linked quickpick date', () => {
  let input: HTMLInputElement & { _flatpickr?: { input: HTMLInputElement } }

  beforeEach(() => {
    jest.useFakeTimers()
    document.body.innerHTML = '<div class="pb_date_picker_kit"><input id="pending-start" /></div>'
    input = document.getElementById('pending-start') as typeof input
  })

  afterEach(() => {
    jest.useRealTimers()
    document.body.innerHTML = ''
  })

  test('keeps the quickpick date over an out-of-range default after init', () => {
    // Set while the picker was uninitialized, e.g. inside a closed filter popover
    syncQuickPickDateTarget('pending-start', '06/10/2026', 'start')

    datePickerHelper({
      pickerId: 'pending-start',
      defaultDate: '01/01/2026',
      minDate: '06/01/2026',
      format: 'm/d/Y',
      yearRange: [2020, 2030],
      plugins: [],
      mode: 'single',
    } as Parameters<typeof datePickerHelper>[0], '')
    jest.runAllTimers()

    expect(input.value).toBe('06/10/2026')
  })
})

describe('datePickerHelper form reset', () => {
  afterEach(() => {
    jest.useRealTimers()
    document.body.innerHTML = ''
  })

  test('clears the calendar selection when there is no defaultDate', () => {
    jest.useFakeTimers()
    document.body.innerHTML = '<form><div class="pb_date_picker_kit"><input id="no-default" /></div></form>'
    const input = document.getElementById('no-default') as HTMLInputElement & { _flatpickr?: { selectedDates: Date[], setDate: (date: string) => void } }

    datePickerHelper({
      pickerId: 'no-default',
      format: 'm/d/Y',
      yearRange: [2020, 2030],
      plugins: [],
      mode: 'single',
    } as Parameters<typeof datePickerHelper>[0], '')
    jest.runAllTimers()
    input._flatpickr.setDate('05/13/2026')

    input.form.reset()
    jest.runAllTimers()

    expect(input.value).toBe('')
    expect(input._flatpickr.selectedDates).toEqual([])
  })
})

describe('datePickerHelper with pending interactive filter chip dates', () => {
  type ChipInput = HTMLInputElement & {
    _pbPendingDates?: { value: string, dates: Date[] },
    _flatpickr?: { selectedDates: Date[] },
  }
  let input: ChipInput

  const config = {
    pickerId: 'chip-start',
    defaultDate: '01/01/2026',
    format: 'm/d/Y',
    yearRange: [2020, 2030],
    plugins: [],
    mode: 'single',
  } as Parameters<typeof datePickerHelper>[0]

  beforeEach(() => {
    jest.useFakeTimers()
    document.body.innerHTML =
      '<form><div class="pb_date_picker_kit"><input id="chip-start" value="05/13/2026" /></div></form>'
    input = document.getElementById('chip-start') as ChipInput
    // Set by the chip while the picker was uninitialized, e.g. inside a closed filter popover
    input._pbPendingDates = { value: '05/13/2026', dates: [new Date(2026, 4, 13)] }
  })

  afterEach(() => {
    jest.useRealTimers()
    document.body.innerHTML = ''
  })

  test('starts with the chip date instead of defaultDate', () => {
    datePickerHelper(config, '')
    jest.runAllTimers()

    expect(input.value).toBe('05/13/2026')
    expect(input._pbPendingDates).toBeUndefined()
  })

  test('keeps the chip date over an out-of-range default', () => {
    datePickerHelper({ ...config, minDate: '05/01/2026' }, '')
    jest.runAllTimers()

    expect(input.value).toBe('05/13/2026')
    expect(input._flatpickr.selectedDates).toEqual([new Date(2026, 4, 13)])
  })

  test('ignores chip dates when the input changed since', () => {
    input.value = '05/20/2026'
    datePickerHelper(config, '')
    jest.runAllTimers()

    expect(input.value).toBe('01/01/2026')
  })

  test('a form reset restores defaultDate, not the chip date', () => {
    datePickerHelper(config, '')
    jest.runAllTimers()

    input.form.reset()
    jest.runAllTimers()

    expect(input.value).toBe('01/01/2026')
  })
})
