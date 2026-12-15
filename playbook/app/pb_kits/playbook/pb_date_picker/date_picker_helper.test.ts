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
