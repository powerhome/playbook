import { applyPendingQuickPickDate, setQuickPickDateOnPicker, syncQuickPickDateTarget } from './quickpickDateSync'

describe('Quickpick DatePicker synchronization', () => {
  test('date-only pickers retain their formatted string submission', () => {
    const picker = { config: { enableTime: false }, setDate: jest.fn() }
    setQuickPickDateOnPicker(picker, '10/21/2026', 'end')
    expect(picker.setDate).toHaveBeenCalledWith('10/21/2026', true, 'm/d/Y')
  })

  test.each([
    ['start', 0, 0],
    ['end', 23, 59],
  ] as const)('timed pickers use the %s boundary for date-only values', (bound, hours, minutes) => {
    const picker = { config: { enableTime: true }, setDate: jest.fn() }
    setQuickPickDateOnPicker(picker, '10/21/2026', bound)
    expect(picker.setDate).toHaveBeenCalledWith(new Date(2026, 9, 21, hours, minutes), true)
  })

  test('explicit custom times are preserved for the end boundary', () => {
    const picker = { config: { enableTime: true }, setDate: jest.fn() }
    setQuickPickDateOnPicker(picker, '10/21/2026 2:30 PM', 'end')
    expect(picker.setDate).toHaveBeenCalledWith(new Date(2026, 9, 21, 14, 30), true)
  })
})

describe('Quickpick sync to a DatePicker that has not initialized yet', () => {
  let input: HTMLInputElement & { _flatpickr?: { config: { enableTime: boolean }, setDate: jest.Mock, clear: jest.Mock } }

  beforeEach(() => {
    input = document.createElement('input')
    input.id = 'qp-start'
    document.body.appendChild(input)
  })

  afterEach(() => input.remove())

  const initPicker = () => {
    input._flatpickr = { config: { enableTime: false }, setDate: jest.fn(), clear: jest.fn() }
    return input._flatpickr
  }

  test('writes the value to the input, fires change, and applies it once the picker initializes', () => {
    const onChange = jest.fn()
    input.addEventListener('change', onChange)

    syncQuickPickDateTarget('qp-start', '10/21/2026', 'start')
    expect(input.value).toBe('10/21/2026')
    expect(onChange).toHaveBeenCalledTimes(1)

    const preInitValue = input.value
    const picker = initPicker()
    applyPendingQuickPickDate(input, preInitValue)
    expect(picker.setDate).toHaveBeenCalledWith('10/21/2026', true, 'm/d/Y')
  })

  test('skips the pending value when the input changed after the quickpick set it', () => {
    syncQuickPickDateTarget('qp-start', '10/21/2026', 'start')
    input.value = '10/25/2026'

    const preInitValue = input.value
    const picker = initPicker()
    applyPendingQuickPickDate(input, preInitValue)
    expect(picker.setDate).not.toHaveBeenCalled()
  })

  test('a pending clear clears the picker on init', () => {
    syncQuickPickDateTarget('qp-start', '', 'start')
    const picker = initPicker()
    applyPendingQuickPickDate(input, '')
    expect(picker.clear).toHaveBeenCalled()
  })

  test('writes the value in the Date Picker format, with start/end of day when enableTime', () => {
    // Rails Date Picker kit roots expose their format before the calendar initializes
    const kit = document.createElement('div')
    kit.dataset.pbDateFormat = 'Y-m-d'
    kit.dataset.pbDateEnableTime = 'true'
    kit.appendChild(input)
    document.body.appendChild(kit)

    syncQuickPickDateTarget('qp-start', '10/21/2026', 'start')
    expect(input.value).toBe('2026-10-21 at 12:00 AM')
    syncQuickPickDateTarget('qp-start', '10/21/2026', 'end')
    expect(input.value).toBe('2026-10-21 at 11:59 PM')

    // On init the picker gets the quickpick's own value, not the formatted string
    const picker = initPicker()
    picker.config.enableTime = true
    applyPendingQuickPickDate(input, input.value)
    expect(picker.setDate).toHaveBeenCalledWith(new Date(2026, 9, 21, 23, 59), true)
    kit.remove()
  })

  test('initialized pickers are set directly', () => {
    const picker = initPicker()
    syncQuickPickDateTarget('qp-start', '10/21/2026', 'start')
    expect(picker.setDate).toHaveBeenCalledWith('10/21/2026', true, 'm/d/Y')
    syncQuickPickDateTarget('qp-start', '', 'start')
    expect(picker.clear).toHaveBeenCalled()
  })
})
