/* eslint-disable no-console */
import React, { useState } from 'react'
import { fireEvent, render, screen, waitFor, within } from '../utilities/test-utils'

import DatePicker from './_date_picker'
import Dropdown from '../pb_dropdown/_dropdown'
import DateTime from "../pb_kit/dateTime.ts"
import { getTimezoneText } from './plugins/timeSelect'

// Freeze Date while letting Flatpickr updates and waitFor polling run normally.
const freezeDate = (date) => {
  jest.useFakeTimers({
    doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame'],
  });
  jest.setSystemTime(date);
}
freezeDate(new Date('01/01/2020'));
const DEFAULT_DATE = new Date()

const formatDate = (date) => {
  const month = (date.getMonth() + 1).toString().padStart(2, "0")
  const day = (date.getDate()).toString().padStart(2, "0")
  const year = date.getFullYear()

  return `${month}/${day}/${year}`
}

describe('DatePicker Kit', () => {
  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => { });
  });

  test('renders DatePicker input field', () => {
    const testId = 'datepicker-kit'
    render(
      <DatePicker
          data={{ testid: testId }}
          defaultDate={DEFAULT_DATE}
          pickerId="date-picker"
      />
    )

    const kit = screen.getByTestId(testId)
    expect(kit).toHaveClass('pb_date_picker_kit mb_sm')
  })

  test('exposes data-default-value on kit root when defaultDate is set', () => {
    const testId = 'datepicker-def-attr'
    render(
      <DatePicker
          data={{ testid: testId }}
          defaultDate={DEFAULT_DATE}
          pickerId="date-picker-def-attr"
      />
    )
    const kit = screen.getByTestId(testId)
    expect(kit).toHaveAttribute('data-default-value', DEFAULT_DATE.toISOString())
  })

  test('omits data-default-value when defaultDate is empty', () => {
    const testId = 'datepicker-no-def-attr'
    render(
      <DatePicker
          data={{ testid: testId }}
          defaultDate=""
          pickerId="date-picker-no-def-attr"
      />
    )
    const kit = screen.getByTestId(testId)
    expect(kit).not.toHaveAttribute('data-default-value')
  })

  test('renders without error when defaultDate is an invalid Date', () => {
    const testId = 'datepicker-invalid-date'
    const invalidDate = new Date('UndefinedT00:00')

    expect(() => {
      render(
        <DatePicker
            data={{ testid: testId }}
            defaultDate={invalidDate}
            pickerId="date-picker-invalid-date"
        />
      )
    }).not.toThrow()

    const kit = screen.getByTestId(testId)
    expect(kit).not.toHaveAttribute('data-default-value')
  })

  test('omits data-default-value when defaultDate is constructed from undefined', () => {
    const testId = 'datepicker-undefined-date'
    const invalidDate = new Date(undefined + 'T00:00')

    render(
      <DatePicker
          data={{ testid: testId }}
          defaultDate={invalidDate}
          pickerId="date-picker-undefined-date"
      />
    )

    const kit = screen.getByTestId(testId)
    expect(kit).not.toHaveAttribute('data-default-value')
  })

  test.each([
    ['no-separators', '08152026', '08/15/2026'],
    ['all-separators', '08/15/2026', '08/15/2026'],
    ['year-end', '12312026', '12/31/2026'],
    ['separator-before-year-only', '0326/2026', '03/26/2026'],
    ['separator-after-month-only', '03/262026', '03/26/2026'],
  ])('allowInput saves the typed date %s as %s', async (caseName, typedValue, expectedValue) => {
    const testId = `datepicker-allow-input-${caseName}`
    render(
      <DatePicker
          allowInput
          data={{ testid: testId }}
          format="m/d/Y"
          pickerId={`date-picker-allow-input-${caseName}`}
          placeholder="mm/dd/yyyy"
      />
    )

    const kit = screen.getByTestId(testId)
    const input = within(kit).getByPlaceholderText('mm/dd/yyyy')

    fireEvent.change(input, { target: { value: typedValue } })
    fireEvent.blur(input)

    await waitFor(() => {
      expect(input).toHaveValue(expectedValue)
    })
  })

  test.each([
    ['no-slashes', '08122026 at 12:00 AM', '08/12/2026 at 12:00 AM'],
    ['with-slashes', '08/12/2026 at 12:00 AM', '08/12/2026 at 12:00 AM'],
  ])('allowInput with enableTime saves %s as %s', async (caseName, typedValue, expectedValue) => {
    const testId = `datepicker-allow-input-time-${caseName}`
    render(
      <DatePicker
          allowInput
          data={{ testid: testId }}
          enableTime
          format="m/d/Y"
          pickerId={`date-picker-allow-input-time-${caseName}`}
          placeholder="mm/dd/yyyy"
      />
    )

    const kit = screen.getByTestId(testId)
    const input = within(kit).getByPlaceholderText('mm/dd/yyyy')

    fireEvent.change(input, { target: { value: typedValue } })
    fireEvent.blur(input)

    await waitFor(() => {
      expect(input).toHaveValue(expectedValue)
    })
  })

  test('allowInput leaves ambiguous digit-only input to flatpickr', async () => {
    const testId = 'datepicker-allow-input-unpadded'
    render(
      <DatePicker
          allowInput
          data={{ testid: testId }}
          format="m/d/Y"
          pickerId="date-picker-allow-input-unpadded"
          placeholder="mm/dd/yyyy"
      />
    )

    const kit = screen.getByTestId(testId)
    const input = within(kit).getByPlaceholderText('mm/dd/yyyy')

    fireEvent.change(input, { target: { value: '0815' } })
    fireEvent.blur(input)

    await waitFor(() => {
      expect(input).not.toHaveValue('08/15')
    })
  })

  test('inLine alone adds inline-date-picker class and inline control icons, not the calendar icon', () => {
    const testId = 'datepicker-inline-only'
    render(
      <DatePicker
          data={{ testid: testId }}
          inLine
          pickerId="date-picker-inline-only"
      />
    )

    const kit = screen.getByTestId(testId)
    expect(kit).toHaveClass('inline-date-picker')
    expect(kit.querySelector('#cal-icon-date-picker-inline-only')).not.toBeInTheDocument()
    expect(kit.querySelector('#date-picker-inline-only-icon-plus')).toBeInTheDocument()
    expect(kit.querySelector('#date-picker-inline-only-angle-down')).toBeInTheDocument()
  })

  test('hideIcon without inLine does not render inline control icons', () => {
    const testId = 'datepicker-hide-icon-only'
    render(
      <DatePicker
          data={{ testid: testId }}
          hideIcon
          pickerId="date-picker-hide-icon-only"
      />
    )

    const kit = screen.getByTestId(testId)
    expect(kit.querySelector('#date-picker-hide-icon-only-icon-plus')).not.toBeInTheDocument()
  })

  test('shows DatePicker date format m/d/Y', async () => {
    const testId = 'datepicker-date'
    render(
      <DatePicker
          data={{ testid: testId }}
          defaultDate={DEFAULT_DATE}
          format="m/d/Y"
          pickerId="date-picker-date"
      />
    )

    const kit = screen.getByTestId(testId)


    const input = within(kit).getByPlaceholderText('Select Date')
    expect(input).toBeInTheDocument()

    await waitFor(() => {
      expect(input).toHaveValue('01/01/2020')
    })
  })

  test('shows DatePicker time caption text', async () => {
    const testId = 'datepicker-time-caption'
    render(
      <DatePicker
          data={{ testid: testId }}
          defaultDate={DEFAULT_DATE}
          enableTime
          pickerId="date-picker-time-caption"
      />
    )

    const kit = screen.getByTestId(testId)
    const input = within(kit).getByPlaceholderText('Select Date')

    fireEvent(
      input,
      new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
      }),
    )
    await waitFor(() => {
      const caption = within(kit).getByText('Select Time')
      expect(caption).toBeInTheDocument()
    })
  })

  test('shows DatePicker timezone text', async () => {
    const testId = 'datepicker-timezone'
    render(
      <DatePicker
          data={{ testid: testId }}
          defaultDate={DEFAULT_DATE}
          enableTime
          pickerId="date-picker-timezone"
          showTimezone
      />
    )

    const kit = screen.getByTestId(testId)
    const input = within(kit).getByPlaceholderText('Select Date')
    const defaultTimezoneText = getTimezoneText(DEFAULT_DATE)

    fireEvent(
      input,
      new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
      }),
    )
    await waitFor(() => {
      const timezoneText = within(kit).getByText(defaultTimezoneText)
      expect(timezoneText).toBeInTheDocument()
    })
  })

  test('shows DatePicker meridiem toggle', async () => {
    const testId = 'datepicker-meridiem'
    render(
      <DatePicker
          data={{ testid: testId }}
          defaultDate={DEFAULT_DATE}
          enableTime
          pickerId="date-picker-meridiem"
      />
    )

    const kit = screen.getByTestId(testId)
    const input = within(kit).getByPlaceholderText('Select Date')

    fireEvent(
      input,
      new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
      }),
    )
    const meridiemToggleAM = within(kit).getByLabelText('AM')
    const meridiemTogglePM = within(kit).getByLabelText('PM')
    await waitFor(() => {
      expect(meridiemToggleAM).toBeInTheDocument()
      expect(meridiemTogglePM).toBeInTheDocument()
    })

    fireEvent(
      meridiemToggleAM,
      new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
      }),
    )
    await waitFor(() => {
      expect(input).toHaveValue('01/01/2020 at 12:00 AM')
    })

    fireEvent(
      meridiemTogglePM,
      new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
      }),
    )
    await waitFor(() => {
      expect(input).toHaveValue('01/01/2020 at 12:00 PM')
    })
  })

  test('shows DatePicker QuickPick dropdown and adds correct date to input', async () => {
    const testId = 'datepicker-quick-pick'
    render(
      <DatePicker
          allowInput
          data={{ testid: testId }}
          mode="range"
          pickerId="date-picker-quick-pick"
          placeholder="mm/dd/yyyy to mm/dd/yyyy"
          selectionType="quickpick"
      />
    )

    const kit = screen.getByTestId(testId)
    const input = within(kit).getByPlaceholderText('mm/dd/yyyy to mm/dd/yyyy')

    fireEvent(
      input,
      new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
      }),
    )
    const today = within(kit).getByText('Today')
    const thisYear = within(kit).getByText('This year')
    await waitFor(() => {
      expect(today).toBeInTheDocument()
      expect(thisYear).toBeInTheDocument()
    })

    fireEvent(
      thisYear,
      new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
      }),
    )

    await waitFor(() => {
      expect(input).toHaveValue(formatDate(DateTime.getYearStartDate(new Date())) + " to " + formatDate(DateTime.getYearEndDate(new Date())))
    })
  })

  test('shows DatePicker QuickPick ranges ending today', async () => {
    // On January 1 "This year" ending today is one day, which shows as a single date. Use a
    // mid-year date. The older Testing Library's waitFor also unfreezes Jest's clock (React 17),
    // so freeze it again here and compute the expected range before waiting.
    freezeDate(new Date('06/15/2020'))
    const today = new Date()
    const expected = formatDate(DateTime.getYearStartDate(today)) + " to " + formatDate(today)

    const testId = 'datepicker-quick-pick-ends-today'
    render(
      <DatePicker
          allowInput
          data={{ testid: testId }}
          mode="range"
          pickerId="date-picker-quick-pick"
          placeholder="mm/dd/yyyy to mm/dd/yyyy"
          selectionType="quickpick"
          thisRangesEndToday
      />
    )

    const kit = screen.getByTestId(testId)
    const input = within(kit).getByPlaceholderText('mm/dd/yyyy to mm/dd/yyyy')

    fireEvent(
      input,
      new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
      }),
    )

    const thisYear = within(kit).getByText('This year')

    fireEvent(
      thisYear,
      new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
      }),
    )

    try {
      await waitFor(() => {
        expect(input).toHaveValue(expected)
      })
    } finally {
      freezeDate(DEFAULT_DATE)
    }
  })


  test('displays defaultDate when it is later than maxDate', async () => {
    const testId = 'datepicker-out-of-range-after'
    const futureDateString = '01/15/2020'
    const maxDateString = '01/10/2020'

    render(
      <DatePicker
          data={{ testid: testId }}
          defaultDate={futureDateString}
          format="m/d/Y"
          maxDate={maxDateString}
          pickerId="date-picker-out-of-range-after"
      />
    )

    const kit = screen.getByTestId(testId)
    const input = within(kit).getByPlaceholderText('Select Date')

    await waitFor(() => {
      expect(input).toHaveValue('01/15/2020')
    }, { timeout: 5000 })
  })

  test('reads the year dropdown bounds from timestamp minDate and maxDate', async () => {
    const pickerId = 'date-picker-timestamp-bounds'

    render(
      <DatePicker
          maxDate={new Date('01/01/2020').getTime()}
          minDate={new Date('06/15/2018').getTime()}
          pickerId={pickerId}
      />
    )

    await waitFor(() => {
      const years = Array.from(document.querySelectorAll(`#year-${pickerId} option`))
        .map((option) => option.value)
      expect(years).toEqual(['2020', '2019', '2018'])
    })
  })

  test('reads the year dropdown bounds from pre-1970 (negative) timestamps', async () => {
    const pickerId = 'date-picker-negative-timestamp-bounds'

    render(
      <DatePicker
          maxDate={new Date('01/01/1967').getTime()}
          minDate={new Date('06/15/1965').getTime()}
          pickerId={pickerId}
      />
    )

    await waitFor(() => {
      const years = Array.from(document.querySelectorAll(`#year-${pickerId} option`))
        .map((option) => option.value)
      expect(years).toEqual(['1967', '1966', '1965'])
    })
  })

  test('does not throw when a quickpick defaultValue is first set while its linked DatePickers rebuild', async () => {
    // eslint-disable-next-line react/no-multi-comp, react/prop-types
    const LinkedRange = ({ preset }) => (
      <>
        <Dropdown
            controlsEndId="linked-end"
            controlsStartId="linked-start"
            defaultValue={preset}
            id="linked-quickpick"
            variant="quickpick"
        />
        <DatePicker
            pickerId="linked-start"
            syncStartWith="linked-quickpick"
        />
        <DatePicker
            pickerId="linked-end"
            syncEndWith="linked-quickpick"
        />
      </>
    )

    // The quickpick queues its defaultValue range the first time it is set (e.g. a parent stores the
    // picked preset), in the same commit where both DatePickers are destroyed and rebuilt
    const { rerender } = render(<LinkedRange />)
    expect(() => rerender(<LinkedRange preset="Last Year" />)).not.toThrow()

    await waitFor(() => {
      expect(document.getElementById('linked-start')._flatpickr.config).toBeDefined()
      expect(document.getElementById('linked-end')._flatpickr.config).toBeDefined()
    })
  })

  test('does not throw when the quickpick reports its defaultValue on mount and the parent re-renders the linked DatePickers', async () => {
    // eslint-disable-next-line react/no-multi-comp
    const LinkedRangeWithState = () => {
      const [range, setRange] = useState({ label: 'This Year', start: '', end: '' })
      return (
        <>
          <Dropdown
              controlsEndId="state-end"
              controlsStartId="state-start"
              defaultValue={range.label}
              id="state-quickpick"
              onSelect={(selected) => setRange({
                label: selected?.label ?? null,
                start: selected?.value?.[0]?.toLocaleDateString('en-US') ?? '',
                end: selected?.value?.[1]?.toLocaleDateString('en-US') ?? '',
              })}
              variant="quickpick"
          />
          <DatePicker
              defaultDate={range.start}
              pickerId="state-start"
              syncStartWith="state-quickpick"
          />
          <DatePicker
              defaultDate={range.end}
              pickerId="state-end"
              syncEndWith="state-quickpick"
          />
        </>
      )
    }

    expect(() => render(<LinkedRangeWithState />)).not.toThrow()

    await waitFor(() => {
      expect(document.getElementById('state-start')._flatpickr.config).toBeDefined()
      expect(document.getElementById('state-end')._flatpickr.config).toBeDefined()
      expect(document.getElementById('state-start').value).not.toBe('')
    })
  })

  test("renders required indicator asterisk when requiredIndicator is true", () => {
    const testId = "datepicker-required-indicator"

    render(
      <DatePicker
          data={{ testid: testId }}
          label="Required Date"
          pickerId="date-picker-required-indicator"
          requiredIndicator
      />
    )

    const kit = screen.getByTestId(testId)
    const label = within(kit).getByText(/Required Date/)
    expect(label).toBeInTheDocument()
    expect(kit).toHaveTextContent("*")
  })

  test("does not render required indicator asterisk when requiredIndicator is false", () => {
    const testId = "datepicker-no-required-indicator"

    render(
      <DatePicker
          data={{ testid: testId }}
          label="Optional Date"
          pickerId="date-picker-no-required-indicator"
      />
    )

    const kit = screen.getByTestId(testId)
    const label = within(kit).getByText(/Optional Date/)
    expect(label).toBeInTheDocument()
    expect(kit).not.toHaveTextContent("*")
  })

  test('Last month quickpick includes the correct last day of previous month', async () => {
    const testId = 'datepicker-last-month'
    render(
      <DatePicker
          allowInput
          data={{ testid: testId }}
          mode="range"
          pickerId="date-picker-last-month"
          placeholder="mm/dd/yyyy to mm/dd/yyyy"
          selectionType="quickpick"
      />
    )
  
    const kit = screen.getByTestId(testId)
    const input = within(kit).getByPlaceholderText('mm/dd/yyyy to mm/dd/yyyy')
  
    fireEvent(input, new MouseEvent('click', { bubbles: true, cancelable: true }))
  
    const lastMonth = within(kit).getByText('Last month')
    fireEvent(lastMonth, new MouseEvent('click', { bubbles: true, cancelable: true }))
  
    await waitFor(() => {
      expect(input).toHaveValue(
        formatDate(DateTime.getPreviousMonthStartDate(new Date())) +
        " to " +
        formatDate(DateTime.getPreviousMonthEndDate(new Date()))
      )
    })
  })

  test('passes closeOnSelect to flatpickr', async () => {
    render(
      <DatePicker
          closeOnSelect={false}
          pickerId="date-picker-close-on-select"
      />
    )

    await waitFor(() => {
      const input = document.getElementById('date-picker-close-on-select')
      expect(input._flatpickr.config.closeOnSelect).toBe(false)
    })
  })
})

describe('DatePicker defaultDate cleared by parent', () => {
  test('clears the picker when defaultDate changes to an empty string', () => {
    const { rerender } = render(
      <DatePicker
          defaultDate="03/15/2026"
          pickerId="cleared-default"
      />
    )
    expect(document.getElementById('cleared-default').value).toBe('03/15/2026')

    rerender(
      <DatePicker
          defaultDate=""
          pickerId="cleared-default"
      />
    )

    const input = document.getElementById('cleared-default')
    expect(input.value).toBe('')
    expect(input._flatpickr.selectedDates).toHaveLength(0)
  })

  test('resets to a new non-empty defaultDate (smart default) after the user picked a date', () => {
    const { rerender } = render(
      <DatePicker
          defaultDate="03/15/2026"
          pickerId="smart-default"
      />
    )
    document.getElementById('smart-default')._flatpickr.setDate('04/20/2026')

    rerender(
      <DatePicker
          defaultDate="01/01/2026"
          pickerId="smart-default"
      />
    )

    const input = document.getElementById('smart-default')
    expect(input.value).toBe('01/01/2026')
    expect(input._flatpickr.selectedDates).toHaveLength(1)
  })

  test('keeps a picked date across re-renders when defaultDate was never set', () => {
    const { rerender } = render(<DatePicker pickerId="never-default" />)
    document.getElementById('never-default')._flatpickr.setDate('04/20/2026')

    rerender(<DatePicker pickerId="never-default" />)

    const input = document.getElementById('never-default')
    expect(input.value).toBe('04/20/2026')
    expect(input._flatpickr.selectedDates).toHaveLength(1)
  })
})
