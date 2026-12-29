import React, { useState } from "react"
import { render, screen, fireEvent, waitFor, act } from "../utilities/test-utils"

import { DatePicker, Dropdown, Icon, IconCircle } from 'playbook-ui'
import DateTime from "../pb_kit/dateTime.ts"

const testId = 'dropdown'

const options = [
  {
    label: "United States",
    value: "United States",
    areaCode: "+1",
    icon: "🇺🇸",
    id: "United-states"
  },
  {
    label: "Canada",
    value: "Canada",
    areaCode: "+1",
    icon: "🇨🇦",
    id: "canada"
  },
  {
    label: "Pakistan",
    value: "Pakistan",
    areaCode: "+92",
    icon: "🇵🇰",
    id: "pakistan"
  }
];

const DefaultDropdownKit = () => {
  return (
    <Dropdown
        data={{ testid: testId }}
        options={options}
    >
    {options.map((option) => (
      <Dropdown.Option key={option.id} 
          option={option}
      /> 
    ))}
    </Dropdown>
  )
}

test('generated default kit and classname', () => {
  render(<DefaultDropdownKit/>)

  const kit = screen.getByTestId(testId)
  expect(kit).toBeInTheDocument()
  expect(kit).toHaveClass('pb_dropdown_default')
  expect(kit).not.toHaveAttribute('data-default-value')
})

test('generated default Trigger and Container when none passed in', () => {
  render(<DefaultDropdownKit/>)

  const kit = screen.getByTestId(testId)

  const trigger = kit.querySelector('.pb_dropdown_trigger')
  expect(trigger).toBeInTheDocument()

  const container = kit.querySelector('.pb_dropdown_container')
  expect(container).toBeInTheDocument()

  const defaultTrigger = kit.querySelector('.dropdown_trigger_wrapper_select_only')
  expect(defaultTrigger).toBeInTheDocument()
})

test('generated Options', () => {
  render(<DefaultDropdownKit/>)

  const kit = screen.getByTestId(testId)
  const option = kit.querySelector('.pb_dropdown_option_list')
  expect(option).toBeInTheDocument()
})

test('generated customDisplay for trigger', () => {  
  render (
    <Dropdown
        data={{ testid: testId }}
        options={options}
    >
      <Dropdown.Trigger 
          customDisplay={<Icon icon="flag" />}
      />
      {options.map((option) => (
      <Dropdown.Option key={option.id} 
          option={option}
      /> 
    ))}
    </Dropdown>
  )

  const kit = screen.getByTestId(testId)
  const trigger = kit.querySelector('.pb_dropdown_trigger')
  const customDisplay = trigger.querySelector('.pb_custom_icon')
  expect(customDisplay).toBeInTheDocument()
})

test('generated placeholder prop', () => { 
  render (
    <Dropdown
        data={{ testid: testId }}
        options={options}
    >
      <Dropdown.Trigger 
          placeholder="Select a country"
      />
      {options.map((option) => (
      <Dropdown.Option key={option.id} 
          option={option}
      /> 
    ))}
    </Dropdown>
  )

  const kit = screen.getByTestId(testId)
  const trigger = kit.querySelector('.pb_dropdown_trigger')
  expect(trigger).toHaveTextContent('Select a country')

})

test('placeholder prop passed directly to Dropdown', () => {
  render(
    <Dropdown
        data={{ testid: testId }}
        options={options}
        placeholder="Choose a country"
    />
  )

  const kit = screen.getByTestId(testId)
  const trigger = kit.querySelector('.pb_dropdown_trigger')
  expect(trigger).toHaveTextContent('Choose a country')
})

test('placeholder works with default variant', () => {
  render(
    <Dropdown
        data={{ testid: testId }}
        options={options}
        placeholder="Select an option"
        variant="default"
    />
  )

  const kit = screen.getByTestId(testId)
  const trigger = kit.querySelector('.pb_dropdown_trigger')
  expect(trigger).toHaveTextContent('Select an option')
})

test('placeholder works with subtle variant', () => {
  render(
    <Dropdown
        data={{ testid: testId }}
        options={options}
        placeholder="Pick an option"
        separators={false}
        variant="subtle"
    />
  )

  const kit = screen.getByTestId(testId)
  expect(kit).toHaveClass('pb_dropdown_subtle_separators_hidden')
  const trigger = kit.querySelector('.pb_dropdown_trigger')
  expect(trigger).toHaveTextContent('Pick an option')
})

test('placeholder works with quickpick variant', () => {
  render(
    <Dropdown
        data={{ testid: testId }}
        placeholder="Select a date range"
        variant="quickpick"
    />
  )

  const kit = screen.getByTestId(testId)
  expect(kit).toHaveClass('pb_dropdown_quickpick')
  const trigger = kit.querySelector('.pb_dropdown_trigger')
  expect(trigger).toHaveTextContent('Select a date range')
})

test('placeholder shows default "Select..." when not provided', () => {
  render(
    <Dropdown
        data={{ testid: testId }}
        options={options}
    />
  )

  const kit = screen.getByTestId(testId)
  const trigger = kit.querySelector('.pb_dropdown_trigger')
  expect(trigger).toHaveTextContent('Select...')
})

test('placeholder Body uses lighter color', () => {
  render(
    <Dropdown
        data={{ testid: testId }}
        options={options}
        placeholder="Choose a country"
    />
  )

  const kit = screen.getByTestId(testId)
  const placeholderBody = kit.querySelector('.dropdown_trigger_wrapper_select_only .pb_body_kit_lighter')
  expect(placeholderBody).toBeInTheDocument()
  expect(placeholderBody).toHaveTextContent('Choose a country')
})

test('selected value Body does not use lighter color', () => {
  render(
    <Dropdown
        data={{ testid: testId }}
        defaultValue={options[0]}
        options={options}
        placeholder="Choose a country"
    />
  )

  const kit = screen.getByTestId(testId)
  const triggerBodies = kit.querySelectorAll('.dropdown_trigger_wrapper_select_only [class^="pb_body_kit"]')
  const selectedBody = Array.from(triggerBodies).find((el) => el.textContent === options[0].label)
  expect(selectedBody).toBeTruthy()
  expect(selectedBody).not.toHaveClass('pb_body_kit_lighter')
})

test('generated label prop', () => { 
  render (
    <Dropdown
        data={{ testid: testId }}
        label="Countries"
        options={options}
    >
      {options.map((option) => (
      <Dropdown.Option key={option.id} 
          option={option}
      /> 
    ))}
    </Dropdown>
  )

  const kit = screen.getByTestId(testId)
  const label = kit.querySelector('.pb_caption_kit_md_lighter')
  expect(label).toHaveTextContent('Countries')
})

test('generated custom option', () => {
  render (
    <Dropdown
        data={{ testid: testId }}
        options={options}
    >
      {options.map((option) => (
      <Dropdown.Option key={option.id} 
          option={option}
      >
         <Icon icon={option.icon} />
      </Dropdown.Option>
    ))}
    </Dropdown>
  )

  const kit = screen.getByTestId(testId)
  const customOption = kit.querySelector('.pb_icon_kit_emoji')
  expect(customOption).toBeInTheDocument()
})

test('disabled custom option does not select and marks child wrapper disabled', () => {
  const onSelect = jest.fn()
  const disabledOptions = [
    {
      label: 'Enabled',
      value: 'enabled',
      id: 'enabled',
    },
    {
      label: 'Disabled',
      value: 'disabled',
      id: 'disabled',
      disabled: true,
    },
  ]

  render(
    <Dropdown
        data={{ testid: testId }}
        onSelect={onSelect}
        options={disabledOptions}
    >
      {disabledOptions.map((option) => (
        <Dropdown.Option key={option.id}
            option={option}
        >
          <span>{option.label}</span>
        </Dropdown.Option>
      ))}
    </Dropdown>
  )

  const disabledChild = screen.getByText('Disabled')
  fireEvent.click(disabledChild)

  expect(onSelect).not.toHaveBeenCalled()
  expect(disabledChild.parentElement).toHaveClass('dropdown_option_wrapper', 'disabled')
  expect(disabledChild.closest('[aria-disabled="true"]')).toBeInTheDocument()
})

test('generated custom Trigger', () => {
  render (
    <Dropdown
        data={{ testid: testId }}
        options={options}
    >
      <Dropdown.Trigger>
          <Icon icon="flag" />
      </Dropdown.Trigger>
      {options.map((option) => (
      <Dropdown.Option key={option.id} 
          option={option}
      /> 
    ))}
    </Dropdown>
  )

  const kit = screen.getByTestId(testId)
  const trigger = kit.querySelector('.pb_dropdown_trigger')
  const customTrigger = trigger.querySelector('.pb_custom_icon')
  expect(customTrigger).toBeInTheDocument()
})

test('selected option on click', () => {  
  render (
    <Dropdown
        data={{ testid: testId }}
        options={options}
    >
      {options.map((option) => (
      <Dropdown.Option key={option.id} 
          option={option}
      /> 
    ))}
    </Dropdown>
  )

  const kit = screen.getByTestId(testId)
  const option = kit.querySelector('.pb_dropdown_option_list')
  fireEvent.click(option)
  expect(option).toHaveClass('pb_dropdown_option_selected')
})

test('show error message', () => {
  const errorMessage = 'Please make a valid selection'

  render (
    <Dropdown
        data={{ testid: testId }}
        error={errorMessage}
        options={options}
    />
  )

  const kit = screen.getByTestId(testId)
  expect(kit).toHaveTextContent(errorMessage)
})

test("autocomplete prop to render input", () => {
  render (
    <Dropdown
        autocomplete
        data={{ testid: testId }}
        options={options}
    />   
  )

  const kit = screen.getByTestId(testId)
  const input = kit.querySelector('.dropdown_input')
  expect(input).toBeInTheDocument()
})

test("defaultValue renders in autocomplete input", () => {
  render(
    <Dropdown
        autocomplete
        data={{ testid: testId }}
        defaultValue={options[2]}
        options={options}
    />
  )

  const kit = screen.getByTestId(testId)
  const input = kit.querySelector('.dropdown_input')
  expect(input).toBeInTheDocument()
  expect(input).toHaveValue(options[2].label)
  expect(input).toHaveAttribute("placeholder", "")
})

test("autocomplete defaultValue still shows all options when opened", () => {
  render(
    <Dropdown
        autocomplete
        data={{ testid: testId }}
        defaultValue={options[2]}
        options={options}
    />
  )

  const kit = screen.getByTestId(testId)
  const optionEls = kit.querySelectorAll('.pb_dropdown_option_list, .pb_dropdown_option_selected')
  expect(optionEls).toHaveLength(options.length)
  expect(kit).toHaveTextContent(options[0].label)
  expect(kit).toHaveTextContent(options[1].label)
  expect(kit).toHaveTextContent(options[2].label)
})

test("searchbar prop to render TextInput in container", () => {  
  render (
    <Dropdown
        data={{ testid: testId }}
        options={options}
    >
      <Dropdown.Trigger>
          <IconCircle
              cursor="pointer"
              icon="flag"
              variant="royal"
          />
      </Dropdown.Trigger>
      <Dropdown.Container maxWidth="xs"
          searchbar
      >
      {options.map((option) => (
      <Dropdown.Option key={option.id} 
          option={option}
      /> 
    ))}
    </Dropdown.Container>
    </Dropdown>
  )

  const kit = screen.getByTestId(testId)
  const searchbar = kit.querySelector('.pb_text_input_kit')
  expect(searchbar).toBeInTheDocument()
})

test("MultiSelect prop to allow multiple selections + add correct Form Pills", () => {
  render(
    <Dropdown 
        data={{ testid: testId }} 
        multiSelect 
        options={options} 
    />
 );

  const kit = screen.getByTestId(testId);
  const option = Array.from(kit.querySelectorAll(".pb_dropdown_option_list"));
  fireEvent.click(option[0]); // Select first option
  fireEvent.click(option[1]); // Select second option
  const formPills = kit.querySelectorAll(".pb_form_pill_kit.pb_form_pill_primary");
  expect(formPills.length).toBe(2);
  expect(formPills[0]).toHaveTextContent("United States");
  expect(formPills[1]).toHaveTextContent("Canada");
});

 test("hides each selected option from the dropdown", () => {

    render(
      <Dropdown 
          data={{ testid: testId }} 
          multiSelect 
          options={options} 
      />
    );

  const kit = screen.getByTestId(testId);
  const option = Array.from(kit.querySelectorAll(".pb_dropdown_option_list"));
  const firstOpt = options[0].label
  fireEvent.click(option[0]);
  const option2 = Array.from(kit.querySelectorAll(".pb_dropdown_option_list"));
  expect(option2[0]).not.toHaveTextContent(firstOpt)
  })

test("renders form pills inside trigger", () => {
      render(
        <Dropdown 
            data={{ testid: testId }} 
            multiSelect 
            options={options} 
        />
      );

  const kit = screen.getByTestId(testId)
  const option = kit.querySelector('.pb_dropdown_option_list')
  fireEvent.click(option)
  const formPill = kit.querySelector(".pb_form_pill_kit.pb_form_pill_primary")
  expect(formPill).toBeInTheDocument()
  })

test("multiSelect and autocomplete to work together", () => {
  render (
    <Dropdown
        autocomplete
        data={{ testid: testId }}
        multiSelect
        options={options}
    />   
  )

  const kit = screen.getByTestId(testId)
  const input = kit.querySelector('.dropdown_input')
  expect(input).toBeInTheDocument()
    const option = kit.querySelector('.pb_dropdown_option_list')
  fireEvent.click(option)
  const formPill = kit.querySelector(".pb_form_pill_kit.pb_form_pill_primary")
  expect(formPill).toBeInTheDocument()
})

describe("multiSelect autocomplete placeholder", () => {
  const renderMultiAutocomplete = (props = {}) => render(
    <Dropdown
        autocomplete
        data={{ testid: testId }}
        multiSelect
        options={options}
        placeholder="Select countries"
        {...props}
    />
  )
  const getInput = () => screen.getByTestId(testId).querySelector('.dropdown_input')

  test("hides after the first selection and returns when the last is removed", () => {
    renderMultiAutocomplete()
    const kit = screen.getByTestId(testId)
    expect(getInput()).toHaveAttribute("placeholder", "Select countries")

    fireEvent.click(kit.querySelector('.pb_dropdown_option_list'))
    expect(getInput()).toHaveAttribute("placeholder", "")

    fireEvent.click(kit.querySelector('.pb_form_pill_close'))
    expect(getInput()).toHaveAttribute("placeholder", "Select countries")
  })

  test("stays hidden while preselected values remain", () => {
    renderMultiAutocomplete({ defaultValue: [options[0], options[1]] })
    expect(getInput()).toHaveAttribute("placeholder", "")

    fireEvent.click(screen.getByTestId(testId).querySelector('.pb_form_pill_close'))
    expect(getInput()).toHaveAttribute("placeholder", "")
  })

  test("still allows typing while hidden", () => {
    renderMultiAutocomplete({ defaultValue: [options[0]] })
    fireEvent.change(getInput(), { target: { value: "Can" } })
    expect(getInput()).toHaveValue("Can")
  })

  test.each([false, true])("places the input right after the selected pills (enablePillReorder: %s)", (enablePillReorder) => {
    renderMultiAutocomplete({ defaultValue: [options[0], options[1]], enablePillReorder })
    const pills = getInput().previousElementSibling
    expect(pills).toHaveClass("pb_dropdown_autocomplete_pills")
    expect(pills.querySelectorAll(".pb_form_pill_close")).toHaveLength(2)

    fireEvent.click(pills.querySelector(".pb_form_pill_close"))
    expect(getInput().previousElementSibling).toHaveClass("pb_dropdown_autocomplete_pills")
  })

  test("leaves the pill layout alone without autocomplete", () => {
    renderMultiAutocomplete({ autocomplete: false, defaultValue: [options[0]] })
    const kit = screen.getByTestId(testId)
    expect(kit.querySelector(".pb_form_pill_close")).toBeInTheDocument()
    expect(kit.querySelector(".pb_dropdown_autocomplete_pills")).not.toBeInTheDocument()
  })
})

test("renders form pills with size and color", () => {
      render(
        <Dropdown 
            data={{ testid: testId }} 
            formPillProps={{ size: "small", color: "neutral" }}
            multiSelect 
            options={options} 
        />
      );

  const kit = screen.getByTestId(testId)
  const option = kit.querySelector('.pb_dropdown_option_list')
  fireEvent.click(option)
  const formPill = kit.querySelector(".pb_form_pill_kit.pb_form_pill_neutral")
  expect(formPill).toBeInTheDocument()
  expect(formPill).toHaveClass("pb_form_pill_small")
  })

test("defaultValue works with multiSelect", () => {
    render(
      <Dropdown
          data={{ testid: testId }}
          defaultValue={[
            { label: options[0].label, value: options[0].value },
            { label: options[2].label, value: options[2].value },
          ]}
          multiSelect
          options={options}
      />
    )
    const kit = screen.getByTestId(testId)
    expect(kit).toHaveAttribute("data-default-value", "United-states,pakistan")
    expect(kit.querySelectorAll(".pb_form_pill_kit.pb_form_pill_primary")).toHaveLength(2)
    const option2 = Array.from(kit.querySelectorAll(".pb_dropdown_option_list"));
    const firstOpt = options[0].label
    expect(option2[0]).not.toHaveTextContent(firstOpt)
  })

test("applies activeStyle backgroundColor and fontColor when selected", () => {
    render(
      <Dropdown
          activeStyle={{
            backgroundColor: "bg_light",
            fontColor: "primary",
          }}
          data={{ testid: testId }}
          options={options}
      />
    )
  
    const kit = screen.getByTestId(testId)
    const option = kit.querySelectorAll(".pb_dropdown_option_list")[1]
  
    fireEvent.click(option)
  
    const selected = kit.querySelector(".pb_dropdown_option_selected")

    expect(selected).toBeInTheDocument()
    expect(selected).toHaveClass("bg-bg_light")
    expect(selected).toHaveClass("font-primary")
  })

test("renders quickpick variant with auto-generated options", () => {
  render(
    <Dropdown
        data={{ testid: testId }}
        variant="quickpick"
    />
  )
  
  const kit = screen.getByTestId(testId)
  expect(kit).toHaveClass('pb_dropdown_quickpick')
  
  // Check that quickpick options are generated
  const options = kit.querySelectorAll('.pb_dropdown_option_list')
  expect(options.length).toBe(10)
  expect(options[0]).toHaveTextContent("Today")
})

test("quickpick variant accepts string defaultValue", () => {
  render(
    <Dropdown
        data={{ testid: testId }}
        defaultValue="This Month"
        variant="quickpick"
    />
  )
  
  const kit = screen.getByTestId(testId)
  const trigger = kit.querySelector('.pb_dropdown_trigger')
  
  expect(trigger).toHaveTextContent("This Month")
  expect(kit).toHaveAttribute("data-default-value", "quickpick-this-month")
})

test("quickpick attaches _dropdownRef to DOM element when id is provided", () => {
  render(
    <Dropdown
        data={{ testid: testId }}
        id="test-quickpick"
        variant="quickpick"
    />
  )
  
  const kit = screen.getByTestId(testId)
  
  // Check that the element has the _dropdownRef attached
  expect(kit._dropdownRef).toBeDefined()
  expect(kit._dropdownRef.current).toBeDefined()
  expect(kit._dropdownRef.current.clearSelected).toBeDefined()
})

describe("quickpick with linked DatePickers", () => {
  const mockPicker = (id) => {
    const picker = { config: {}, setDate: jest.fn(), clear: jest.fn() }
    document.getElementById(id)._flatpickr = picker
    return picker
  }

  // eslint-disable-next-line react/no-multi-comp, react/prop-types
  const LinkedQuickpick = ({ dropdownRef, ...props }) => (
    <>
      <Dropdown
          controlsEndId="end-picker"
          controlsStartId="start-picker"
          data={{ testid: testId }}
          id="linked-quickpick"
          ref={dropdownRef}
          variant="quickpick"
          {...props}
      />
      <input id="start-picker" />
      <input id="end-picker" />
    </>
  )

  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  const selectOption = (label) => {
    const option = Array.from(screen.getByTestId(testId).querySelectorAll('.pb_dropdown_option_list'))
      .find((opt) => opt.textContent.includes(label))
    fireEvent.click(option)
    act(() => jest.runAllTimers())
  }

  test("selecting an option after defaultValue is not overwritten by the default range", () => {
    const { rerender } = render(<LinkedQuickpick defaultValue="This Quarter" />)
    const startPicker = mockPicker("start-picker")
    const endPicker = mockPicker("end-picker")

    act(() => jest.runAllTimers())
    const quarterStart = startPicker.setDate.mock.calls[0][0]
    expect(startPicker.setDate).toHaveBeenCalledTimes(1)

    // A parent re-render must not re-apply the default range
    rerender(<LinkedQuickpick defaultValue="This Quarter" />)
    act(() => jest.runAllTimers())
    expect(startPicker.setDate).toHaveBeenCalledTimes(1)

    selectOption("Last Year")

    const lastStart = startPicker.setDate.mock.calls.at(-1)[0]
    expect(lastStart).not.toEqual(quarterStart)
    expect(startPicker.setDate).toHaveBeenCalledTimes(2)
    expect(endPicker.setDate).toHaveBeenCalledTimes(2)

    // Re-render after a new selection must not snap back to This Quarter
    rerender(<LinkedQuickpick defaultValue="This Quarter" />)
    act(() => jest.runAllTimers())
    expect(startPicker.setDate).toHaveBeenCalledTimes(2)
    expect(endPicker.setDate).toHaveBeenCalledTimes(2)
    expect(screen.getByTestId(testId).querySelector('.pb_dropdown_trigger')).toHaveTextContent("Last Year")
  })

  test("form reset restores defaultValue on the Dropdown and linked DatePickers", async () => {
    const { container } = render(
      <form>
        <LinkedQuickpick
            defaultValue="This Quarter"
            enableFormSupport
            name="date_range"
        />
      </form>
    )
    const startPicker = mockPicker("start-picker")
    const endPicker = mockPicker("end-picker")

    act(() => jest.runAllTimers())
    const quarterStart = startPicker.setDate.mock.calls[0][0]
    const quarterEnd = endPicker.setDate.mock.calls[0][0]

    selectOption("Last Year")
    expect(startPicker.setDate.mock.calls.at(-1)[0]).not.toEqual(quarterStart)

    await act(async () => { container.querySelector("form").reset() })
    act(() => jest.runAllTimers())

    expect(screen.getByTestId(testId).querySelector('.pb_dropdown_trigger')).toHaveTextContent("This Quarter")
    expect(startPicker.setDate.mock.calls.at(-1)[0]).toEqual(quarterStart)
    expect(endPicker.setDate.mock.calls.at(-1)[0]).toEqual(quarterEnd)
  })

  // Mirrors a filter form: uncontrolled quickpick, DatePickers fed back through defaultDate, state-based Defaults button
  // eslint-disable-next-line react/no-multi-comp, react/prop-types
  const FilterForm = ({ onSelect, quickpickDefault }) => {
    const [startDate, setStartDate] = useState("")
    const [endDate, setEndDate] = useState("")
    return (
      <form>
        <Dropdown
            controlsEndId="form-end"
            controlsStartId="form-start"
            data={{ testid: testId }}
            defaultValue={quickpickDefault}
            id="form-range"
            onSelect={onSelect}
            placeholder="Select a date range"
            variant="quickpick"
        />
        <DatePicker
            defaultDate={startDate}
            onChange={(date) => setStartDate(date || "")}
            pickerId="form-start"
            syncStartWith="form-range"
        />
        <DatePicker
            defaultDate={endDate}
            onChange={(date) => setEndDate(date || "")}
            pickerId="form-end"
            syncEndWith="form-range"
        />
        <button
            onClick={() => {
              setStartDate("")
              setEndDate("")
            }}
            type="button"
        >
          {"Defaults"}
        </button>
      </form>
    )
  }

  const pickerStart = (id) => document.getElementById(id)._flatpickr.selectedDates[0]?.getTime()

  const triggerText = () => screen.getByTestId(testId).querySelector('.pb_dropdown_trigger').textContent

  test.each([
    ["no defaultValue", undefined],
    ["defaultValue This Quarter", "This Quarter"],
  ])("state-based Defaults button clears the quickpick and DatePickers (%s)", (_name, quickpickDefault) => {
    render(<FilterForm quickpickDefault={quickpickDefault} />)
    act(() => jest.runAllTimers())
    if (quickpickDefault) expect(triggerText()).toContain(quickpickDefault)

    selectOption("Last Year")
    expect(triggerText()).toContain("Last Year")
    expect(document.getElementById("form-start").value).not.toBe("")
    expect(document.getElementById("form-end").value).not.toBe("")

    fireEvent.click(screen.getByText("Defaults"))
    act(() => jest.runAllTimers())

    expect(document.getElementById("form-start").value).toBe("")
    expect(document.getElementById("form-end").value).toBe("")
    expect(document.getElementById("form-start")._flatpickr.selectedDates).toHaveLength(0)
    expect(triggerText()).toContain("Select a date range")
    expect(triggerText()).not.toContain("Last Year")
  })

  test("DatePickers follow quickpick changes when defaultValue is set", () => {
    render(<FilterForm quickpickDefault="This Quarter" />)
    act(() => jest.runAllTimers())
    const quarterStart = pickerStart("form-start")
    expect(quarterStart).toBeDefined()

    selectOption("Last Year")
    act(() => jest.runAllTimers())

    const lastYearStart = pickerStart("form-start")
    expect(lastYearStart).not.toEqual(quarterStart)
    expect(new Date(lastYearStart).getFullYear()).toBe(new Date().getFullYear() - 1)
  })

  test("ref clearSelected clears the linked DatePickers", () => {
    const dropdownRef = React.createRef()
    render(
      <LinkedQuickpick
          defaultValue="This Quarter"
          dropdownRef={dropdownRef}
      />
    )
    const startPicker = mockPicker("start-picker")
    const endPicker = mockPicker("end-picker")

    act(() => dropdownRef.current.clearSelected())

    expect(startPicker.clear).toHaveBeenCalled()
    expect(endPicker.clear).toHaveBeenCalled()
    expect(screen.getByTestId(testId).querySelector('.pb_dropdown_trigger')).toHaveTextContent("Select...")
  })

  test("DatePicker sync clear leaves the linked DatePickers alone", () => {
    render(<LinkedQuickpick defaultValue="This Quarter" />)
    const startPicker = mockPicker("start-picker")
    const endPicker = mockPicker("end-picker")
    const kit = screen.getByTestId(testId)

    act(() => kit._dropdownRef.current.clearSelected())

    expect(startPicker.clear).not.toHaveBeenCalled()
    expect(endPicker.clear).not.toHaveBeenCalled()
    expect(kit.querySelector('.pb_dropdown_trigger')).toHaveTextContent("Select...")
  })

  // eslint-disable-next-line react/no-multi-comp, react/prop-types
  const LatePickersForm = ({ showPickers }) => (
    <>
      <Dropdown
          controlsEndId="late-end"
          controlsStartId="late-start"
          data={{ testid: testId }}
          defaultValue="This Quarter"
          id="late-range"
          variant="quickpick"
      />
      {showPickers && (
        <>
          <DatePicker
              pickerId="late-start"
              syncStartWith="late-range"
          />
          <DatePicker
              pickerId="late-end"
              syncEndWith="late-range"
          />
        </>
      )}
    </>
  )

  test("defaultValue range reaches DatePickers that mount after the Dropdown", () => {
    const { rerender } = render(<LatePickersForm showPickers={false} />)
    act(() => jest.runAllTimers())

    rerender(<LatePickersForm showPickers />)
    act(() => jest.runAllTimers())

    const quarterStartMonth = Math.floor(new Date().getMonth() / 3) * 3
    const start = new Date(pickerStart("late-start"))
    expect(start.getMonth()).toBe(quarterStartMonth)
    expect(start.getDate()).toBe(1)
    expect(document.getElementById("late-end")._flatpickr.selectedDates).toHaveLength(1)
    expect(triggerText()).toContain("This Quarter")
  })

  test("a range picked before late DatePickers mount is not replaced by the defaultValue range", () => {
    const { rerender } = render(<LatePickersForm showPickers={false} />)
    act(() => jest.runAllTimers())
    selectOption("Last Year")

    rerender(<LatePickersForm showPickers />)
    act(() => jest.runAllTimers())

    expect(document.getElementById("late-start")._flatpickr.selectedDates).toHaveLength(0)
    expect(triggerText()).toContain("Last Year")
  })

  test("clearing both DatePickers in one render emits a single selection change", () => {
    const onSelect = jest.fn()
    render(<FilterForm onSelect={onSelect} />)
    act(() => jest.runAllTimers())
    selectOption("Last Year")
    onSelect.mockClear()

    fireEvent.click(screen.getByText("Defaults"))
    act(() => jest.runAllTimers())

    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(onSelect).toHaveBeenCalledWith(null)
  })

  // eslint-disable-next-line react/no-multi-comp, react/prop-types
  const ControlledFilterForm = ({ onSelect }) => {
    const [range, setRange] = useState(null)
    const [startDate, setStartDate] = useState("")
    const [endDate, setEndDate] = useState("")
    return (
      <form>
        <Dropdown
            controlsEndId="controlled-end"
            controlsStartId="controlled-start"
            data={{ testid: testId }}
            id="controlled-range"
            onSelect={(selected) => {
              onSelect(selected)
              setRange(selected)
            }}
            placeholder="Select a date range"
            value={range}
            variant="quickpick"
        />
        <DatePicker
            defaultDate={startDate}
            onChange={(date) => setStartDate(date || "")}
            pickerId="controlled-start"
            syncStartWith="controlled-range"
        />
        <DatePicker
            defaultDate={endDate}
            onChange={(date) => setEndDate(date || "")}
            pickerId="controlled-end"
            syncEndWith="controlled-range"
        />
        <button
            onClick={() => {
              setRange(null)
              setStartDate("")
              setEndDate("")
            }}
            type="button"
        >
          {"Defaults"}
        </button>
      </form>
    )
  }

  test("DatePickers do not re-clear a controlled Dropdown the consumer already cleared", () => {
    const onSelect = jest.fn()
    render(<ControlledFilterForm onSelect={onSelect} />)
    act(() => jest.runAllTimers())
    selectOption("Last Year")
    expect(triggerText()).toContain("Last Year")
    onSelect.mockClear()

    fireEvent.click(screen.getByText("Defaults"))
    act(() => jest.runAllTimers())

    expect(onSelect).not.toHaveBeenCalled()
    expect(document.getElementById("controlled-start").value).toBe("")
    expect(triggerText()).toContain("Select a date range")
  })

  test("reports defaultValue through onSelect once on mount", () => {
    const onSelect = jest.fn()
    const { rerender } = render(
      <LinkedQuickpick
          defaultValue="This Quarter"
          onSelect={onSelect}
      />
    )
    act(() => jest.runAllTimers())

    expect(onSelect).toHaveBeenCalledTimes(1)
    const reported = onSelect.mock.calls[0][0]
    expect(reported.label).toBe("This Quarter")
    expect(reported.value).toHaveLength(2)

    // Parent re-renders must not report it again
    rerender(
      <LinkedQuickpick
          defaultValue="This Quarter"
          onSelect={onSelect}
      />
    )
    act(() => jest.runAllTimers())
    expect(onSelect).toHaveBeenCalledTimes(1)
  })

  test("does not call onSelect on mount without a defaultValue", () => {
    const onSelect = jest.fn()
    render(<LinkedQuickpick onSelect={onSelect} />)
    act(() => jest.runAllTimers())

    expect(onSelect).not.toHaveBeenCalled()
  })

  test("does not report a defaultValue that arrives after mount", () => {
    const onSelect = jest.fn()
    const { rerender } = render(<LinkedQuickpick onSelect={onSelect} />)
    act(() => jest.runAllTimers())

    // e.g. a saved filter that loads a preset label after the first render
    rerender(
      <LinkedQuickpick
          defaultValue="Last Year"
          onSelect={onSelect}
      />
    )
    act(() => jest.runAllTimers())

    expect(onSelect).not.toHaveBeenCalled()
  })

  test("does not call onSelect on mount for a controlled quickpick", () => {
    const onSelect = jest.fn()
    render(
      <LinkedQuickpick
          defaultValue="This Quarter"
          onSelect={onSelect}
          value={null}
      />
    )
    act(() => jest.runAllTimers())

    expect(onSelect).not.toHaveBeenCalled()
  })

  test("a parent that keys the quickpick on its preset settles after one mount report", () => {
    // eslint-disable-next-line react/no-multi-comp
    const KeyedOnPreset = () => {
      const [preset, setPreset] = useState("this quarter")
      return (
        <LinkedQuickpick
            defaultValue={preset}
            key={`range-${preset}`}
            onSelect={(selected) => setPreset(selected?.label ?? "")}
        />
      )
    }
    render(<KeyedOnPreset />)
    act(() => jest.runAllTimers())

    // Lowercase default remounts once with the option's label, then stops
    expect(triggerText()).toContain("This Quarter")
  })
})

test("quickpick clears selection when clicking X icon", () => {
  render(
    <Dropdown
        data={{ testid: testId }}
        defaultValue="This Week"
        variant="quickpick"
    />
  )
  
  const kit = screen.getByTestId(testId)
  const trigger = kit.querySelector('.pb_dropdown_trigger')
  
  expect(trigger).toHaveTextContent("This Week")
  
  const clearIcon = kit.querySelector('[aria-label="times icon"]')
  expect(clearIcon).toBeInTheDocument()
  
  fireEvent.click(clearIcon.parentElement)
  
  expect(trigger).toHaveTextContent("Select...")
})

test("quickpick hides clear icon when clearable is false", () => {
  render(
    <Dropdown
        clearable={false}
        data={{ testid: testId }}
        defaultValue="This Week"
        variant="quickpick"
    />
  )
  
  const kit = screen.getByTestId(testId)
  const trigger = kit.querySelector('.pb_dropdown_trigger')
  
  expect(trigger).toHaveTextContent("This Week")
  
  const clearIcon = kit.querySelector('[aria-label="times icon"]')
  expect(clearIcon).not.toBeInTheDocument()
})

test("quickpick returns date array values when option selected", () => {
  // eslint-disable-next-line react/no-multi-comp
  const TestComponent = () => {
    const [selected, setSelected] = useState(null)
    return (
      <>
        <Dropdown
            data={{ testid: testId }}
            onSelect={(item) => setSelected(item)}
            variant="quickpick"
        />
        {selected && (
          <div data-testid="selected-value">
            {JSON.stringify({
              label: selected.label,
              hasValue: !!selected.value,
              isArray: Array.isArray(selected.value),
              valueLength: selected.value?.length
            })}
          </div>
        )}
      </>
    )
  }

  render(<TestComponent />)
  
  const kit = screen.getByTestId(testId)
  const options = kit.querySelectorAll('.pb_dropdown_option_list')
  
  fireEvent.click(options[0])
  
  const selectedValue = screen.getByTestId('selected-value')
  const data = JSON.parse(selectedValue.textContent)
  
  expect(data.label).toBe("Today")
  expect(data.hasValue).toBe(true)
  expect(data.isArray).toBe(true)
  expect(data.valueLength).toBe(2)
})

test("quickpick option values are Date objects", () => {
  const onSelectMock = jest.fn()
  
  render(
    <Dropdown
        data={{ testid: testId }}
        onSelect={onSelectMock}
        variant="quickpick"
    />
  )
  
  const kit = screen.getByTestId(testId)
  const options = kit.querySelectorAll('.pb_dropdown_option_list')
  
  const thisMonthOption = Array.from(options).find(opt => opt.textContent === 'This Month')
  fireEvent.click(thisMonthOption)
  
  const selectedItem = onSelectMock.mock.calls[0][0]
  
  expect(selectedItem.label).toBe("This Month")
  expect(selectedItem.value).toBeDefined()
  expect(Array.isArray(selectedItem.value)).toBe(true)
  expect(selectedItem.value.length).toBe(2)
  
  const [startDate, endDate] = selectedItem.value
  
  expect(startDate instanceof Date).toBe(true)
  expect(endDate instanceof Date).toBe(true)
  
  expect(startDate.getTime()).not.toBeNaN()
  expect(endDate.getTime()).not.toBeNaN()
  
  expect(endDate.getTime()).toBeGreaterThanOrEqual(startDate.getTime())
})

test("customQuickPickDates overrides default options when override is true or undefined", () => {
  render(
    <Dropdown
        customQuickPickDates={{
          dates: [
            {
              label: "Last 15 months",
              value: { timePeriod: "months", amount: 15 }
            },
            {
              label: "Custom Range",
              value: ["06/01/2022", "06/07/2022"]
            }
          ]
        }}
        data={{ testid: testId }}
        variant="quickpick"
    />
  )
  
  const kit = screen.getByTestId(testId)
  const options = kit.querySelectorAll('.pb_dropdown_option_list')
  
  expect(options.length).toBe(2)
  expect(options[0]).toHaveTextContent("Last 15 months")
  expect(options[1]).toHaveTextContent("Custom Range")
})

test("customQuickPickDates appends to defaults when override is false", () => {
  render(
    <Dropdown
        customQuickPickDates={{
          override: false,
          dates: [
            {
              label: "Custom Option",
              value: { timePeriod: "days", amount: 30 }
            }
          ]
        }}
        data={{ testid: testId }}
        variant="quickpick"
    />
  )
  
  const kit = screen.getByTestId(testId)
  const options = kit.querySelectorAll('.pb_dropdown_option_list')
  
  expect(options.length).toBe(11)
  expect(options[0]).toHaveTextContent("Today")
  expect(options[10]).toHaveTextContent("Custom Option")
})

test("customQuickPickDates with explicit date array returns correct values", () => {
  const onSelectMock = jest.fn()
  
  render(
    <Dropdown
        customQuickPickDates={{
          dates: [
            {
              label: "First Week of June 2022",
              value: ["06/01/2022", "06/07/2022"]
            }
          ]
        }}
        data={{ testid: testId }}
        onSelect={onSelectMock}
        variant="quickpick"
    />
  )
  
  const kit = screen.getByTestId(testId)
  const option = kit.querySelector('.pb_dropdown_option_list')
  
  fireEvent.click(option)
  
  const selectedItem = onSelectMock.mock.calls[0][0]
  
  expect(selectedItem.label).toBe("First Week of June 2022")
  expect(Array.isArray(selectedItem.value)).toBe(true)
  expect(selectedItem.value.length).toBe(2)
})

test("customQuickPickDates with timePeriod calculates dates correctly", () => {
  const onSelectMock = jest.fn()
  
  render(
    <Dropdown
        customQuickPickDates={{
          dates: [
            {
              label: "Last 7 days",
              value: { timePeriod: "days", amount: 7 }
            }
          ]
        }}
        data={{ testid: testId }}
        onSelect={onSelectMock}
        variant="quickpick"
    />
  )
  
  const kit = screen.getByTestId(testId)
  const option = kit.querySelector('.pb_dropdown_option_list')
  
  fireEvent.click(option)
  
  const selectedItem = onSelectMock.mock.calls[0][0]
  
  expect(selectedItem.label).toBe("Last 7 days")
  expect(Array.isArray(selectedItem.value)).toBe(true)
  
  const [startDate, endDate] = selectedItem.value
  expect(startDate instanceof Date).toBe(true)
  expect(endDate instanceof Date).toBe(true)
  
  const today = new Date()
  expect(endDate.toDateString()).toBe(today.toDateString())
})

test("requiredIndicator prop renders asterisk when true", () => {
  render(
    <Dropdown
        data={{ testid: testId }}
        label="Required Dropdown"
        options={options}
        requiredIndicator
    >
      {options.map((option) => (
        <Dropdown.Option key={option.id}
            option={option}
        />
      ))}
    </Dropdown>,
  );

  const kit = screen.getByTestId(testId);
  const label = screen.getByText("Required Dropdown");

  expect(label).toBeInTheDocument();
  expect(kit).toHaveTextContent("*");
});

describe("quickpick Last Month range when current month is shorter than the previous month", () => {
  const quickpickTestId = "dropdown-quickpick-last-month-march"

  const formatDate = (date) => {
    const month = (date.getMonth() + 1).toString().padStart(2, "0")
    const day = date.getDate().toString().padStart(2, "0")
    const year = date.getFullYear()
    return `${month}/${day}/${year}`
  }

  beforeEach(() => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date(2026, 3, 15, 12, 0, 0))
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  test("selecting Last Month matches DateTime previous-month range (full March when today is in April)", async () => {
    const onSelect = jest.fn()
    const now = new Date()

    render(
      <Dropdown
          data={{ testid: quickpickTestId }}
          onSelect={onSelect}
          variant="quickpick"
      />
    )

    const kit = screen.getByTestId(quickpickTestId)
    const lastMonthOption = Array.from(kit.querySelectorAll(".pb_dropdown_option_list")).find(
      (el) => el.textContent === "Last Month"
    )

    expect(lastMonthOption).toBeTruthy()
    fireEvent.click(lastMonthOption)

    await waitFor(() => {
      expect(onSelect).toHaveBeenCalled()
    })

    const [startDate, endDate] = onSelect.mock.calls[0][0].value

    expect(formatDate(startDate)).toBe(formatDate(DateTime.getPreviousMonthStartDate(now)))
    expect(formatDate(endDate)).toBe(formatDate(DateTime.getPreviousMonthEndDate(now)))
  })
})

test('disabled prop prevents dropdown from opening', () => {
  render(
    <Dropdown
        data={{ testid: testId }}
        disabled
        options={options}
    />
  )

  const kit = screen.getByTestId(testId)
  expect(kit).toHaveClass('disabled')

  const trigger = kit.querySelector('.dropdown_trigger_wrapper_select_only')
  const container = kit.querySelector('.pb_dropdown_container')

  fireEvent.click(trigger)

  expect(container).toHaveClass('close')
  expect(container).not.toHaveClass('open')
})

test('disabled prop prevents dropdown from opening with keyboard', () => {
  render(
    <Dropdown
        data={{ testid: testId }}
        disabled
        options={options}
    />
  )

  const kit = screen.getByTestId(testId)
  const trigger = kit.querySelector('.dropdown_trigger_wrapper_select_only')
  const container = kit.querySelector('.pb_dropdown_container')

  fireEvent.keyDown(trigger, { key: 'Enter' })

  expect(container).toHaveClass('close')
  expect(container).not.toHaveClass('open')
})

test('disabled prop disables autocomplete input', () => {
  render(
    <Dropdown
        autocomplete
        data={{ testid: testId }}
        disabled
        options={options}
    />
  )

  const kit = screen.getByTestId(testId)
  const input = kit.querySelector('.dropdown_input')

  expect(input).toBeDisabled()
})

test('onChange uses react-hook-form event shape', () => {
  const onChange = jest.fn()

  render(
    <Dropdown
        data={{ testid: testId }}
        name="color"
        onChange={onChange}
        options={options}
    />
  )

  const kit = screen.getByTestId(testId)
  fireEvent.click(kit.querySelectorAll('.pb_dropdown_option_list')[0])

  expect(onChange).toHaveBeenCalledWith({
    target: { name: 'color', value: options[0] },
  })
})

test('react-hook-form onChange receives selected options for multiSelect', () => {
  const onChange = jest.fn()

  render(
    <Dropdown
        data={{ testid: testId }}
        multiSelect
        name="languages"
        onChange={onChange}
        options={options}
    />
  )

  const kit = screen.getByTestId(testId)
  fireEvent.click(kit.querySelectorAll('.pb_dropdown_option_list')[0])
  fireEvent.click(kit.querySelectorAll('.pb_dropdown_option_list')[0])

  expect(onChange.mock.calls[0][0]).toEqual({
    target: { name: 'languages', value: [options[0]] },
  })
  expect(onChange.mock.calls[1][0]).toEqual({
    target: { name: 'languages', value: [options[0], options[1]] },
  })
})

test('onSelect still fires when onChange is provided', () => {
  const onSelect = jest.fn()
  const onChange = jest.fn()

  render(
    <Dropdown
        data={{ testid: testId }}
        name="country"
        onChange={onChange}
        onSelect={onSelect}
        options={options}
    />
  )

  const kit = screen.getByTestId(testId)
  fireEvent.click(kit.querySelectorAll('.pb_dropdown_option_list')[0])

  expect(onSelect).toHaveBeenCalledWith(options[0])
  expect(onChange).toHaveBeenCalledWith({
    target: { name: 'country', value: options[0] },
  })
})

test('onSelect-only single select still receives the option object', () => {
  const onSelect = jest.fn()

  render(
    <Dropdown
        data={{ testid: testId }}
        onSelect={onSelect}
        options={options}
    />
  )

  const kit = screen.getByTestId(testId)
  fireEvent.click(kit.querySelectorAll('.pb_dropdown_option_list')[0])

  expect(onSelect).toHaveBeenCalledTimes(1)
  expect(onSelect).toHaveBeenCalledWith(options[0])
})

test('onSelect-only multiSelect still receives the selected options array', () => {
  const onSelect = jest.fn()

  render(
    <Dropdown
        data={{ testid: testId }}
        multiSelect
        onSelect={onSelect}
        options={options}
    />
  )

  const kit = screen.getByTestId(testId)
  fireEvent.click(kit.querySelectorAll('.pb_dropdown_option_list')[0])
  fireEvent.click(kit.querySelectorAll('.pb_dropdown_option_list')[0])

  expect(onSelect.mock.calls[0][0]).toEqual([options[0]])
  expect(onSelect.mock.calls[1][0]).toEqual([options[0], options[1]])
})

test('onSelect-only clearSelected still receives null', () => {
  const onSelect = jest.fn()
  const dropdownRef = React.createRef()

  render(
    <Dropdown
        data={{ testid: testId }}
        defaultValue={options[0]}
        onSelect={onSelect}
        options={options}
        ref={dropdownRef}
    />
  )

  act(() => {
    dropdownRef.current.clearSelected()
  })

  expect(onSelect).toHaveBeenCalledWith(null)
})

test('onSelect-only clear icon still receives null', () => {
  const onSelect = jest.fn()

  render(
    <Dropdown
        data={{ testid: testId }}
        defaultValue={options[0]}
        onSelect={onSelect}
        options={options}
    />
  )

  const kit = screen.getByTestId(testId)
  fireEvent.click(kit.querySelector('[aria-label="times icon"]').closest('div'))

  expect(onSelect).toHaveBeenCalledWith(null)
})

test('onSelect-only removing a multiSelect pill still receives remaining options', () => {
  const onSelect = jest.fn()

  render(
    <Dropdown
        data={{ testid: testId }}
        defaultValue={[options[0], options[1]]}
        multiSelect
        onSelect={onSelect}
        options={options}
    />
  )

  const kit = screen.getByTestId(testId)
  fireEvent.click(kit.querySelector('.pb_form_pill_close'))

  expect(onSelect).toHaveBeenCalledWith([options[1]])
})

test('autocomplete typing does not fire onSelect or onChange', () => {
  const onSelect = jest.fn()
  const onChange = jest.fn()

  render(
    <Dropdown
        autocomplete
        data={{ testid: testId }}
        onChange={onChange}
        onSelect={onSelect}
        options={options}
    />
  )

  const kit = screen.getByTestId(testId)
  fireEvent.change(kit.querySelector('.dropdown_input'), { target: { value: 'Can' } })

  expect(onSelect).not.toHaveBeenCalled()
  expect(onChange).not.toHaveBeenCalled()
})

test('autocomplete selection still fires onSelect', () => {
  const onSelect = jest.fn()

  render(
    <Dropdown
        autocomplete
        data={{ testid: testId }}
        onSelect={onSelect}
        options={options}
    />
  )

  const kit = screen.getByTestId(testId)
  fireEvent.click(kit.querySelectorAll('.pb_dropdown_option_list')[1])

  expect(onSelect).toHaveBeenCalledWith(options[1])
})

describe('async Dropdown', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => { jest.clearAllTimers(); jest.useRealTimers(); });


  test('ignores stale callbacks and cancels pending search on Escape', () => {
    const loadOptions = jest.fn();
    render(<Dropdown async
        autocomplete
        loadOptions={loadOptions}
           />);
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'first' } });
    act(() => jest.advanceTimersByTime(250));
    fireEvent.change(input, { target: { value: 'second' } });
    act(() => loadOptions.mock.calls[0][1]([{ id: '1', label: 'Stale' }]));
    expect(screen.queryByText('Stale')).not.toBeInTheDocument();
    fireEvent.keyDown(input, { key: 'Escape', code: 'Escape' });
    act(() => jest.advanceTimersByTime(250));
    expect(loadOptions).toHaveBeenCalledTimes(1);
  });

  test('supports promise results and rejected requests', async () => {
    const loadOptions = jest.fn().mockResolvedValueOnce([]).mockRejectedValueOnce(new Error('Failed'));
    render(<Dropdown async
        autocomplete
        loadOptions={loadOptions}
           />);
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'empty' } });
    await act(async () => { jest.advanceTimersByTime(250); });
    expect(screen.getByRole('status')).toHaveTextContent('No results found');
    fireEvent.change(input, { target: { value: 'error' } });
    await act(async () => { jest.advanceTimersByTime(250); });
    expect(screen.getByRole('status')).toHaveTextContent('Unable to load options');
  });
});

describe('async Dropdown lifecycle', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => { jest.clearAllTimers(); jest.useRealTimers(); });

  test.each(['Tab', 'Escape'])('dismissal with %s invalidates in-flight responses', (key) => {
    const loadOptions = jest.fn();
    render(<Dropdown async
        autocomplete
        loadOptions={loadOptions}
           />);
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'query' } });
    act(() => jest.advanceTimersByTime(250));
    fireEvent.keyDown(input, { key });
    act(() => loadOptions.mock.calls[0][1]([{ id: 'late', label: 'Late result' }]));
    expect(screen.queryByText('Late result')).not.toBeInTheDocument();
  });


  test('times out callback loaders and ignores their late results', () => {
    const loadOptions = jest.fn();
    render(<Dropdown async
        autocomplete
        loadOptions={loadOptions}
           />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'a' } });
    act(() => jest.advanceTimersByTime(15000));
    expect(screen.getByRole('status')).toHaveTextContent('Unable to load options');
    act(() => loadOptions.mock.calls[0][1]([{ id: 'late', label: 'Late result' }]));
    expect(screen.queryByText('Late result')).not.toBeInTheDocument();
  });

  test('unmount cancels debounced work', () => {
    const loadOptions = jest.fn();
    const { unmount } = render(<Dropdown async
        autocomplete
        loadOptions={loadOptions}
                               />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'query' } });
    unmount();
    act(() => jest.advanceTimersByTime(250));
    expect(loadOptions).not.toHaveBeenCalled();
  });
});

describe('async Dropdown cancellation', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => { jest.clearAllTimers(); jest.useRealTimers(); });

  test.each(['Escape', 'outside', 'disable'])('reopening retries an interrupted search after %s', (dismissal) => {
    const loadOptions = jest.fn();
    const example = (disabled = false) => (
      <Dropdown async
          autocomplete
          disabled={disabled}
          loadOptions={loadOptions}
      />
    );
    const { rerender } = render(example());
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'Canada' } });
    act(() => jest.advanceTimersByTime(0));
    const staleCallback = loadOptions.mock.calls[0][1];
    if (dismissal === 'disable') rerender(example(true));
    else if (dismissal === 'outside') fireEvent.click(document.body);
    else fireEvent.keyDown(input, { key: 'Escape' });
    act(() => staleCallback([{ id: 'stale', label: 'Stale result' }]));
    if (dismissal === 'disable') rerender(example());
    expect(input).toHaveValue('Canada');
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(screen.getByRole('status')).toHaveTextContent('Loading');
    act(() => jest.advanceTimersByTime(0));
    expect(loadOptions).toHaveBeenCalledTimes(2);
    expect(loadOptions.mock.calls[1][0]).toBe('Canada');
    act(() => loadOptions.mock.calls[1][1]([options[1]]));
    expect(screen.getByText('Canada')).toBeInTheDocument();
    expect(screen.queryByText('Stale result')).not.toBeInTheDocument();
    fireEvent.keyDown(input, { key: 'Escape' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    act(() => jest.advanceTimersByTime(0));
    expect(loadOptions).toHaveBeenCalledTimes(2);
  });

  test.each(['Escape', 'outside', 'disable'])('cancelled search restores settled options and retries the query on reopen after %s', (dismissal) => {
    const loadOptions = jest.fn();
    const example = (disabled = false) => (
      <Dropdown async
          autocomplete
          defaultOptions={options}
          disabled={disabled}
          loadOptions={loadOptions}
      />
    );
    const { rerender } = render(example());
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'Can' } });
    act(() => jest.advanceTimersByTime(0));
    act(() => loadOptions.mock.calls[0][1]([options[1]]));
    expect(screen.getByText('Canada')).toBeInTheDocument();
    expect(screen.queryByText('United States')).not.toBeInTheDocument();

    fireEvent.change(input, { target: { value: 'Pak' } });
    act(() => jest.advanceTimersByTime(0));
    expect(screen.queryByText('Canada')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Loading');

    if (dismissal === 'disable') rerender(example(true));
    else if (dismissal === 'outside') fireEvent.click(document.body);
    else fireEvent.keyDown(input, { key: 'Escape' });

    act(() => loadOptions.mock.calls[1][1]([{ id: 'late', label: 'Late result' }]));
    expect(screen.queryByText('Late result')).not.toBeInTheDocument();
    expect(screen.getByText('Canada')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(input).toHaveValue('Pak');

    if (dismissal === 'disable') rerender(example());
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(screen.getByRole('status')).toHaveTextContent('Loading');
    act(() => jest.advanceTimersByTime(0));
    expect(loadOptions).toHaveBeenCalledTimes(3);
    expect(loadOptions.mock.calls[2][0]).toBe('Pak');
    act(() => loadOptions.mock.calls[2][1]([options[2]]));
    expect(screen.getByText('Pakistan')).toBeInTheDocument();
    expect(screen.queryByText('Late result')).not.toBeInTheDocument();
  });

  test.each(['error', 'empty'])('closing a settled %s search keeps that outcome', (outcome) => {
    const loadOptions = jest.fn();
    render(<Dropdown async
        autocomplete
        defaultOptions={options}
        loadOptions={loadOptions}
           />);
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'Can' } });
    act(() => jest.advanceTimersByTime(0));
    act(() => loadOptions.mock.calls[0][1](outcome === 'empty' ? [] : null));
    expect(screen.getByRole('status')).toHaveTextContent(outcome === 'empty' ? 'No results found' : 'Unable to load options');
    expect(screen.queryByText('Canada')).not.toBeInTheDocument();

    fireEvent.keyDown(input, { key: 'Escape' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    act(() => jest.advanceTimersByTime(0));
    expect(loadOptions).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent(outcome === 'empty' ? 'No results found' : 'Unable to load options');
    expect(screen.queryByText('Canada')).not.toBeInTheDocument();
  });

  test('clearing a cancelled search prevents retry on reopen', () => {
    const loadOptions = jest.fn();
    const ref = React.createRef();
    render(<Dropdown async
        autocomplete
        loadOptions={loadOptions}
        ref={ref}
           />);
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'Canada' } });
    act(() => jest.advanceTimersByTime(0));
    fireEvent.keyDown(input, { key: 'Escape' });
    act(() => ref.current.clearSelected());
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    act(() => jest.advanceTimersByTime(0));
    expect(loadOptions).toHaveBeenCalledTimes(1);
    expect(input).toHaveValue('');
  });


  test('outside click cancels a pending debounce', () => {
    const loadOptions = jest.fn();
    render(<Dropdown async
        autocomplete
        loadOptions={loadOptions}
           />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'query' } });
    fireEvent.click(document.body);
    act(() => jest.advanceTimersByTime(250));
    expect(loadOptions).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'ArrowDown' });
    act(() => jest.advanceTimersByTime(0));
    expect(loadOptions).toHaveBeenCalledTimes(1);
    expect(loadOptions.mock.calls[0][0]).toBe('query');
  });

  test('disabling invalidates an in-flight response', () => {
    const loadOptions = jest.fn();
    const { rerender } = render(<Dropdown async
        autocomplete
        loadOptions={loadOptions}
                                />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'query' } });
    act(() => jest.advanceTimersByTime(250));
    rerender(<Dropdown async
        autocomplete
        disabled
        loadOptions={loadOptions}
             />);
    act(() => loadOptions.mock.calls[0][1]([{ id: 'late', label: 'Late result' }]));
    expect(screen.queryByText('Late result')).not.toBeInTheDocument();
  });

  test('re-enabling a preloaded dropdown retries the interrupted query instead of preloading', () => {
    const loadOptions = jest.fn();
    const example = (disabled = false) => (
      <Dropdown async
          autocomplete
          defaultOptions
          disabled={disabled}
          loadOptions={loadOptions}
      />
    );
    const { rerender } = render(example());
    act(() => jest.advanceTimersByTime(0));
    act(() => loadOptions.mock.calls[0][1](options));
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'Canada' } });
    act(() => jest.advanceTimersByTime(0));
    rerender(example(true));
    rerender(example());
    act(() => jest.advanceTimersByTime(0));
    expect(loadOptions).toHaveBeenCalledTimes(2);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    act(() => jest.advanceTimersByTime(0));
    expect(loadOptions).toHaveBeenCalledTimes(3);
    expect(loadOptions.mock.calls[2][0]).toBe('Canada');
    act(() => loadOptions.mock.calls[2][1]([options[1]]));
    expect(screen.getByText('Canada')).toBeInTheDocument();
  });

  test('clear does not request an empty query', () => {
    const loadOptions = jest.fn();
    const ref = React.createRef();
    render(<Dropdown async
        autocomplete
        loadOptions={loadOptions}
        ref={ref}
           />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'query' } });
    act(() => ref.current.clearSelected());
    act(() => jest.advanceTimersByTime(250));
    expect(loadOptions).not.toHaveBeenCalled();
  });
});

describe('Dropdown rich option rendering', () => {
  test.each([false, true])('renders remote content and preserves selection data (searchbar: %s)', async (searchbar) => {
    const option = { id: 'user', value: 'user', label: 'Ada', company: { title: 'Engineer' } };
    const onSelect = jest.fn();
    const loadOptions = jest.fn().mockResolvedValue([option]);
    render(
      <Dropdown async
          autocomplete={!searchbar}
          loadOptions={loadOptions}
          onSelect={onSelect}
          renderOption={(user) => <span>{user.company.title}</span>}
      >
        {searchbar ? [<Dropdown.Trigger key="trigger" />, <Dropdown.Container key="container"
            searchbar
                                                          />] : undefined}
      </Dropdown>
    );
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'ada' } });
    const result = await screen.findByText('Engineer');
    if (searchbar) {
      fireEvent.keyDown(screen.getByRole('textbox'), { key: 'ArrowDown' });
      fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter' });
    } else {
      fireEvent.click(result);
    }
    expect(onSelect).toHaveBeenCalledWith(option);
  });

  test('explicit children override the renderer and null falls back to the label', () => {
    const renderOption = jest.fn(() => null);
    render(
      <Dropdown options={options}
          renderOption={renderOption}
      >
        <Dropdown.Option option={options[0]}><span>{'Explicit content'}</span></Dropdown.Option>
        <Dropdown.Option option={options[1]} />
      </Dropdown>
    );
    expect(screen.getByText('Explicit content')).toBeInTheDocument();
    expect(screen.getByText('Canada')).toBeInTheDocument();
    expect(renderOption).not.toHaveBeenCalledWith(options[0]);
    expect(renderOption).toHaveBeenCalledWith(options[1]);
  });
});

describe('Dropdown new-prop compatibility gates', () => {
  test.each([undefined, false])('keeps local filtering and callbacks when async is %s', (async) => {
    const loadOptions = jest.fn();
    const onChange = jest.fn();
    const onSelect = jest.fn();
    const { container } = render(
      <Dropdown async={async}
          autocomplete
          loadOptions={loadOptions}
          name="country"
          onChange={onChange}
          onSelect={onSelect}
          options={options}
      />
    );
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Can' } });
    expect(screen.queryByText('Pakistan')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Canada'));
    expect(loadOptions).not.toHaveBeenCalled();
    expect(onSelect).toHaveBeenCalledWith(options[1]);
    expect(onChange).toHaveBeenCalledWith({ target: { name: 'country', value: options[1] } });
    expect(container.querySelector('[aria-busy]')).toBeNull();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  test('removing async mode restores local results without an async status', () => {
    const loadOptions = jest.fn();
    const { rerender } = render(
      <Dropdown async
          autocomplete
          loadOptions={loadOptions}
      />
    );
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Can' } });
    expect(screen.getByRole('status')).toHaveTextContent('Loading');
    rerender(<Dropdown autocomplete
        options={options}
             />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByText('Canada')).toBeInTheDocument();
  });
});

describe('Dropdown controlled selection and identity', () => {
  test.each([false, true])('controlled single-select keeps all options after selection (searchbar: %s)', (searchbar) => {
    const Example = () => {
      const [selected, setSelected] = useState(options[0]);
      return (
        <Dropdown onSelect={setSelected}
            options={options}
            value={selected}
        >
          <Dropdown.Trigger />
          <Dropdown.Container searchbar={searchbar}>
            {options.map((option) => (
              <Dropdown.Option key={option.id}
                  option={option}
              />
            ))}
          </Dropdown.Container>
        </Dropdown>
      );
    };
    const { container } = render(<Example />);
    fireEvent.click(screen.getByText('Canada'));
    expect(Array.from(container.querySelectorAll('[class*="pb_dropdown_option_"]')).map((option) => option.textContent)).toEqual(options.map((option) => option.label));
    if (searchbar) expect(screen.getByRole('textbox')).toHaveValue('');
  });

  test.each([
    [false, 'icon'], [true, 'icon'],
    [false, 'ref'], [true, 'ref'],
  ])('controlled single-select clears its search (searchbar: %s, clear: %s)', (searchbar, method) => {
    const ref = React.createRef();
    const onSelect = jest.fn();
    const Example = () => {
      const [selected, setSelected] = useState(options[0]);
      return (
        <Dropdown onSelect={(option) => { onSelect(option); setSelected(option) }}
            options={options}
            ref={ref}
            value={selected}
        >
          <Dropdown.Trigger />
          <Dropdown.Container searchbar={searchbar}>
            {options.map((option) => (
              <Dropdown.Option key={option.id}
                  option={option}
              />
            ))}
          </Dropdown.Container>
        </Dropdown>
      );
    };
    const { container } = render(<Example />);
    if (searchbar) fireEvent.change(screen.getByRole('textbox'), { target: { value: 'United' } });
    if (method === 'ref') act(() => ref.current.clearSelected());
    else fireEvent.click(container.querySelector('[aria-label="times icon"]').closest('div'));
    expect(onSelect).toHaveBeenLastCalledWith(null);
    expect(container.querySelectorAll('[class*="pb_dropdown_option_"]')).toHaveLength(options.length);
    if (searchbar) expect(screen.getByRole('textbox')).toHaveValue('');
  });

  test('controlled selection waits for the parent and retains full data', () => {
    const onSelect = jest.fn();
    const ref = React.createRef();
    const { rerender } = render(
      <Dropdown autocomplete
          onSelect={onSelect}
          options={options}
          ref={ref}
          value={options[0]}
      />
    );
    fireEvent.click(screen.getByText('Canada'));
    expect(onSelect).toHaveBeenCalledWith(options[1]);
    expect(screen.getByRole('textbox')).toHaveValue('United States');
    rerender(<Dropdown autocomplete
        onSelect={onSelect}
        options={[]}
        ref={ref}
        value={options[1]}
             />);
    expect(screen.getByRole('textbox')).toHaveValue('Canada');
    act(() => ref.current.clearSelected());
    expect(onSelect).toHaveBeenLastCalledWith(null);
    expect(screen.getByRole('textbox')).toHaveValue('Canada');
    rerender(<Dropdown autocomplete
        onSelect={onSelect}
        options={[]}
        value={null}
             />);
    expect(screen.getByRole('textbox')).toHaveValue('');
    expect(onSelect).toHaveBeenCalledTimes(2);
  });

  test('controlled multi-select emits once without updating until the parent accepts', () => {
    const onSelect = jest.fn();
    const { container } = render(
      <React.StrictMode>
        <Dropdown multiSelect
            onSelect={onSelect}
            options={options}
            value={[]}
        />
      </React.StrictMode>
    );
    fireEvent.click(screen.getByText('Canada'));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith([options[1]]);
    expect(container.querySelectorAll('.pb_dropdown_option_list')).toHaveLength(3);
  });
});

describe('Dropdown input notifications', () => {
  test('reports typing and clears single selection only when the input becomes empty', () => {
    const onInputChange = jest.fn();
    const onSelect = jest.fn();
    render(<Dropdown autocomplete
        defaultValue={options[0]}
        onInputChange={onInputChange}
        onSelect={onSelect}
        options={options}
           />);
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'Can' } });
    expect(onSelect).not.toHaveBeenCalled();
    expect(onInputChange).toHaveBeenLastCalledWith('Can', { reason: 'input' });
    fireEvent.change(input, { target: { value: '' } });
    expect(onSelect).toHaveBeenCalledWith(null);
    expect(onInputChange).toHaveBeenLastCalledWith('', { reason: 'input' });
  });

  test('accepts externally loaded options without a loader or local filtering', () => {
    const onInputChange = jest.fn();
    const { rerender } = render(<Dropdown async
        autocomplete
        onInputChange={onInputChange}
        options={[]}
                                />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'remote query' } });
    rerender(<Dropdown async
        autocomplete
        onInputChange={onInputChange}
        options={options}
             />);
    expect(screen.getByText('Canada')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Canada'));
    expect(onInputChange).toHaveBeenCalledTimes(1);
    expect(onInputChange).toHaveBeenLastCalledWith('remote query', { reason: 'input' });
  });


});

describe('Dropdown input lifecycle', () => {
  test('query-only clear is opt-in and reports one clear notification', () => {
    const onInputChange = jest.fn();
    const { container, rerender } = render(<Dropdown autocomplete
        options={options}
                                           />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Can' } });
    expect(container.querySelector('[aria-label="times icon"]')).toBeNull();
    rerender(<Dropdown autocomplete
        onInputChange={onInputChange}
        options={options}
             />);
    fireEvent.click(container.querySelector('[aria-label="times icon"]').closest('div'));
    expect(onInputChange).toHaveBeenCalledTimes(1);
    expect(onInputChange).toHaveBeenCalledWith('', { reason: 'clear' });
    expect(screen.getByRole('textbox')).toHaveValue('');
  });

  test('empty multi-select query preserves selected pills', () => {
    const onSelect = jest.fn();
    render(<Dropdown autocomplete
        defaultValue={[options[0]]}
        multiSelect
        onInputChange={jest.fn()}
        onSelect={onSelect}
        options={options}
           />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Can' } });
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '' } });
    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.getByText('United States', { selector: '.pb_form_pill_tag' })).toBeInTheDocument();
  });

});

describe('Dropdown initial options and caching', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => { jest.clearAllTimers(); jest.useRealTimers(); });

  test('defaultOptions true preloads without opening the menu', () => {
    const loadOptions = jest.fn();
    const { container } = render(<Dropdown async
        autocomplete
        defaultOptions
        loadOptions={loadOptions}
                                 />);
    act(() => jest.advanceTimersByTime(0));
    expect(loadOptions.mock.calls[0][0]).toBe('');
    act(() => loadOptions.mock.calls[0][1](options));
    expect(container.querySelector('.pb_dropdown_container')).toHaveClass('close');
    expect(screen.getByText('Canada')).toBeInTheDocument();
  });

  test('an initial array needs no request', () => {
    const loadOptions = jest.fn();
    render(<Dropdown async
        autocomplete
        defaultOptions={options}
        loadOptions={loadOptions}
           />);
    act(() => jest.advanceTimersByTime(1000));
    expect(loadOptions).not.toHaveBeenCalled();
    expect(screen.getByText('Canada')).toBeInTheDocument();
  });

  test.each([false, true])('search reuse is gated by cacheOptions=%s', (cacheOptions) => {
    const loadOptions = jest.fn();
    render(<Dropdown async
        autocomplete
        cacheOptions={cacheOptions}
        loadOptions={loadOptions}
           />);
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'can' } });
    act(() => jest.advanceTimersByTime(250));
    act(() => loadOptions.mock.calls[0][1](options));
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.change(input, { target: { value: 'can' } });
    act(() => jest.advanceTimersByTime(250));
    expect(loadOptions).toHaveBeenCalledTimes(cacheOptions ? 1 : 2);
  });

});

describe('Dropdown cache isolation and opt-in', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => { jest.clearAllTimers(); jest.useRealTimers(); });

  test('initial loading and caching do nothing without async', () => {
    const loadOptions = jest.fn();
    render(<Dropdown autocomplete
        cacheOptions
        defaultOptions
        loadOptions={loadOptions}
        options={options}
           />);
    act(() => jest.advanceTimersByTime(250));
    expect(loadOptions).not.toHaveBeenCalled();
    expect(screen.getByText('Canada')).toBeInTheDocument();
  });

  test('errors are retried rather than cached', async () => {
    const loadOptions = jest.fn().mockRejectedValue(new Error('Failed'));
    render(<Dropdown async
        autocomplete
        cacheOptions
        loadOptions={loadOptions}
           />);
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'can' } });
    await act(async () => { jest.advanceTimersByTime(250); });
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.change(input, { target: { value: 'can' } });
    await act(async () => { jest.advanceTimersByTime(250); });
    expect(loadOptions).toHaveBeenCalledTimes(2);
  });

});

describe('Dropdown equivalent controlled values', () => {
  test.each([false, true])('parent rerenders preserve the query (multiSelect: %s)', (multiSelect) => {
    const Example = () => {
      const [, setQuery] = useState('');
      return (
        <Dropdown autocomplete
            multiSelect={multiSelect}
            onInputChange={setQuery}
            options={options}
            value={multiSelect ? [{ ...options[0] }] : { ...options[0] }}
        />
      );
    };
    render(<Example />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Can' } });
    expect(screen.getByRole('textbox')).toHaveValue('Can');
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Cana' } });
    expect(screen.getByRole('textbox')).toHaveValue('Cana');
  });

  test('real identity, label and empty-selection changes still synchronize the input', () => {
    const onSelect = jest.fn();
    const props = { autocomplete: true, options, onSelect };
    const { rerender } = render(<Dropdown {...props}
        value={options[0]}
                                />);
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'query' } });
    rerender(<Dropdown {...props}
        value={{ ...options[0], extraMetadata: true }}
             />);
    expect(input).toHaveValue('query');
    rerender(<Dropdown {...props}
        value={{ ...options[0], id: 'different' }}
             />);
    expect(input).toHaveValue('United States');
    rerender(<Dropdown {...props}
        value={{ ...options[0], id: 'different', label: 'Updated label' }}
             />);
    expect(input).toHaveValue('Updated label');
    rerender(<Dropdown {...props}
        value={null}
             />);
    expect(input).toHaveValue('');
    expect(onSelect).not.toHaveBeenCalled();
  });
});

test('async multi-select identity avoids scanning selections for every option', () => {
  let reads = 0;
  const manyOptions = Array.from({ length: 120 }, (_, id) => {
    const option = { id, label: `Option ${id}` };
    Object.defineProperty(option, 'value', { enumerable: true, get: () => { reads += 1; return id; } });
    return option;
  });
  const { container } = render(
    <Dropdown async
        defaultValue={manyOptions.slice(0, 60)}
        isClosed={false}
        multiSelect
        options={manyOptions}
    />
  );
  expect(container.querySelectorAll('.pb_dropdown_container li')).toHaveLength(60);
  // Allow normal render passes while rejecting the quadratic pairwise scan.
  expect(reads).toBeLessThan(2000);
});

describe('Dropdown Rails input parity', () => {
  test.each([false, true])('empty autocomplete clears selection without a listener only in async mode: %s', (async) => {
    const onSelect = jest.fn();
    const ref = React.createRef();
    render(<Dropdown async={async}
        autocomplete
        defaultValue={options[0]}
        onSelect={onSelect}
        options={options}
        ref={ref}
           />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'query' } });
    expect(onSelect).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '' } });
    if (async) expect(onSelect).toHaveBeenCalledWith(null);
    else expect(onSelect).not.toHaveBeenCalled();
  });

  test('empty async multi-select query preserves selection without an input listener', () => {
    const onSelect = jest.fn();
    render(<Dropdown async
        autocomplete
        defaultValue={[options[0]]}
        multiSelect
        onSelect={onSelect}
        options={options}
           />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'query' } });
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '' } });
    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.getByText('United States', { selector: '.pb_form_pill_tag' })).toBeInTheDocument();
  });

  test('empty async searchbar query preserves selection', () => {
    const onSelect = jest.fn();
    render(<Dropdown async
        defaultValue={options[0]}
        onSelect={onSelect}
        options={options}
           >
      <Dropdown.Trigger />
      <Dropdown.Container searchbar />
    </Dropdown>);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'query' } });
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '' } });
    expect(onSelect).not.toHaveBeenCalled();
  });
});

describe('Dropdown migration-only async contract', () => {
  test('passes short queries to the application loader and keeps full result data', () => {
    jest.useFakeTimers();
    const loadOptions = jest.fn();
    const onSelect = jest.fn();
    const { unmount } = render(<Dropdown async
        autocomplete
        loadOptions={loadOptions}
        onSelect={onSelect}
                               />);
    expect(loadOptions).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'a' } });
    act(() => jest.advanceTimersByTime(0));
    expect(loadOptions).toHaveBeenCalledTimes(1);
    expect(loadOptions.mock.calls[0][0]).toBe('a');
    expect(loadOptions.mock.calls[0]).toHaveLength(2);
    act(() => loadOptions.mock.calls[0][1]([options[0]]));
    fireEvent.click(screen.getByText('United States'));
    expect(onSelect).toHaveBeenCalledWith(options[0]);
    unmount();
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  test('native form reset does not introduce React selection callbacks', () => {
    const onSelect = jest.fn();
    const onInputChange = jest.fn();
    const { container } = render(<form><Dropdown async
        autocomplete
        defaultValue={options[0]}
        onInputChange={onInputChange}
        onSelect={onSelect}
        options={options}
                                       /></form>);
    fireEvent.reset(container.querySelector('form'));
    expect(onSelect).not.toHaveBeenCalled();
    expect(onInputChange).not.toHaveBeenCalled();
  });
});

describe('async Dropdown Typeahead parity', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => { jest.clearAllTimers(); jest.useRealTimers(); });

  const people = [
    { label: 'Ann Lee', value: 1 },
    { label: 'Ann Lee', value: 2 },
    { label: 'Bob Ray', value: 3 },
  ];
  const flush = async () => { await act(async () => { jest.advanceTimersByTime(0); }); };
  const optionTexts = () => Array.from(document.querySelectorAll('.pb_dropdown_container .pb_body_kit'))
    .map((element) => element.textContent);

  test('restores preloaded defaultOptions when the query is emptied', async () => {
    const loadOptions = jest.fn((term) => Promise.resolve(people.filter((person) => person.label.toLowerCase().includes(term))));
    render(<Dropdown async
        autocomplete
        defaultOptions
        loadOptions={loadOptions}
           />);
    const input = screen.getByRole('textbox');
    await flush();
    fireEvent.change(input, { target: { value: 'bob' } });
    await flush();
    expect(optionTexts()).toEqual(['Bob Ray']);
    fireEvent.change(input, { target: { value: '' } });
    await flush();
    expect(optionTexts()).toEqual(['Ann Lee', 'Ann Lee', 'Bob Ray']);
    expect(loadOptions).toHaveBeenCalledTimes(2);
  });

  test('restores a defaultOptions array after clearing and after selecting', async () => {
    const loadOptions = jest.fn(() => Promise.resolve([people[2]]));
    render(<Dropdown async
        autocomplete
        defaultOptions={people.slice(0, 1)}
        loadOptions={loadOptions}
        multiSelect
           />);
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'bob' } });
    await flush();
    expect(optionTexts()).toEqual(['Bob Ray']);
    fireEvent.click(screen.getByText('Bob Ray'));
    fireEvent.click(input);
    expect(optionTexts()).toEqual(['Ann Lee']);
  });

  test('focuses the first loaded result so Enter selects it', async () => {
    const onSelect = jest.fn();
    render(<Dropdown async
        autocomplete
        loadOptions={() => Promise.resolve(people)}
        onSelect={onSelect}
           />);
    const input = screen.getByRole('textbox');
    fireEvent.click(input);
    fireEvent.change(input, { target: { value: 'a' } });
    await flush();
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledWith(people[0]);
  });

  test('focuses externally loaded options when they arrive after the last keystroke', () => {
    const onSelect = jest.fn();
    const { rerender } = render(<Dropdown async
        autocomplete
        onSelect={onSelect}
        options={[]}
                                  />);
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'an' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSelect).not.toHaveBeenCalled();

    rerender(<Dropdown async
        autocomplete
        onSelect={onSelect}
        options={people}
             />);
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledWith(people[0]);
  });

  test('ArrowDown still moves past the first externally loaded result', () => {
    const onSelect = jest.fn();
    const { rerender } = render(<Dropdown async
        autocomplete
        onSelect={onSelect}
        options={[]}
                                  />);
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'an' } });
    rerender(<Dropdown async
        autocomplete
        onSelect={onSelect}
        options={people}
             />);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledWith(people[1]);
  });

  test('keys results without ids by value', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    render(<Dropdown async
        autocomplete
        loadOptions={() => Promise.resolve(people)}
           />);
    const input = screen.getByRole('textbox');
    fireEvent.click(input);
    fireEvent.change(input, { target: { value: 'a' } });
    await flush();
    expect(consoleError.mock.calls.some(([message]) => String(message).includes('unique "key"'))).toBe(false);
    consoleError.mockRestore();
  });

  test('identifies results by value so same-label options stay distinct', async () => {
    const onSelect = jest.fn();
    render(<Dropdown async
        autocomplete
        loadOptions={() => Promise.resolve(people)}
        multiSelect
        onSelect={onSelect}
           />);
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'ann' } });
    await flush();
    fireEvent.click(screen.getAllByText('Ann Lee')[0]);
    expect(onSelect).toHaveBeenLastCalledWith([people[0]]);
    fireEvent.change(input, { target: { value: 'ann lee' } });
    await flush();
    expect(optionTexts()).toEqual(['Ann Lee', 'Bob Ray']);
    fireEvent.click(screen.getByText('Ann Lee', { selector: '.pb_dropdown_container .pb_body_kit' }));
    expect(onSelect).toHaveBeenLastCalledWith([people[0], people[1]]);
  });

  test.each([false, true])('single autocomplete shows the selected label in the input (controlled: %s)', async (controlled) => {
    const Example = () => {
      const [selected, setSelected] = useState(null);
      return (
        <Dropdown async
            autocomplete
            loadOptions={() => Promise.resolve(people)}
            onSelect={setSelected}
            {...(controlled ? { value: selected } : {})}
        />
      );
    };
    render(<Example />);
    const input = screen.getByRole('textbox');
    fireEvent.click(input);
    fireEvent.change(input, { target: { value: 'bob' } });
    await flush();
    fireEvent.click(screen.getByText('Bob Ray'));
    expect(input).toHaveValue('Bob Ray');
    fireEvent.click(input);
    expect(optionTexts()).toEqual(['Bob Ray']);
    expect(screen.queryByText('No results found')).not.toBeInTheDocument();
  });

  test('reopening after selection shows only labels matching the input', async () => {
    render(<Dropdown async
        autocomplete
        loadOptions={() => Promise.resolve([
          { label: 'Ada Lovelace', value: 1 },
          { label: 'Adam Smith', value: 2 },
        ])}
           />);
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'ad' } });
    await flush();
    fireEvent.click(screen.getByText('Ada Lovelace'));
    fireEvent.click(input);
    expect(optionTexts()).toEqual(['Ada Lovelace']);
    expect(screen.queryByText('No results found')).not.toBeInTheDocument();
  });

  test('keeps earlier label matches when a query after a space returns nothing', async () => {
    const people = [
      { label: 'Emily Smith', value: 1 },
      { label: 'Emily Jones', value: 2 },
    ];
    const loadOptions = (term) => Promise.resolve(
      term.trim().includes(' ') && !term.endsWith(' ') ? [] : people
    );
    render(<Dropdown async
        autocomplete
        loadOptions={loadOptions}
           />);
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'Emily' } });
    await flush();
    fireEvent.change(input, { target: { value: 'Emily ' } });
    await flush();
    expect(optionTexts()).toEqual(['Emily Smith', 'Emily Jones']);
    fireEvent.change(input, { target: { value: 'Emily S' } });
    await flush();
    expect(optionTexts()).toEqual(['Emily Smith']);
    expect(screen.queryByText('No results found')).not.toBeInTheDocument();
    fireEvent.change(input, { target: { value: 'Emily Z' } });
    await flush();
    expect(screen.getByText('No results found')).toBeInTheDocument();
  });

  test('cacheOptions stores the empty server response, not locally kept rows', async () => {
    const people = [
      { label: 'Emily Smith', value: 1 },
      { label: 'Emily Jones', value: 2 },
    ];
    const loadOptions = jest.fn((term) => Promise.resolve(
      term.trim().includes(' ') && !term.endsWith(' ') ? [] : people
    ));
    render(<Dropdown async
        autocomplete
        cacheOptions
        loadOptions={loadOptions}
           />);
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'Emily' } });
    await flush();
    fireEvent.change(input, { target: { value: 'Emily S' } });
    await flush();
    expect(optionTexts()).toEqual(['Emily Smith']);
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.change(input, { target: { value: 'Emily S' } });
    await flush();
    expect(screen.getByText('No results found')).toBeInTheDocument();
    expect(loadOptions).toHaveBeenCalledTimes(2);
  });
});

test('async results render through Dropdown.Container with a custom trigger display', async () => {
  jest.useFakeTimers();
  const Example = () => {
    const [selected, setSelected] = useState(null);
    return (
      <Dropdown async
          autocomplete
          loadOptions={() => Promise.resolve([{ label: 'Ada Lovelace', value: 7, title: 'Engineer' }])}
          onSelect={setSelected}
          value={selected}
      >
        <Dropdown.Trigger customDisplay={selected && <span>{selected.title}</span>} />
        <Dropdown.Container />
      </Dropdown>
    );
  };
  render(<Example />);
  const input = screen.getByRole('textbox');
  fireEvent.click(input);
  fireEvent.change(input, { target: { value: 'ada' } });
  await act(async () => { jest.advanceTimersByTime(0); });
  fireEvent.click(screen.getByText('Ada Lovelace'));
  expect(screen.getByText('Engineer')).toBeInTheDocument();
  jest.useRealTimers();
});

describe('Dropdown noOptionsText', () => {
  test('replaces the empty message for filtered options', () => {
    render(<Dropdown autocomplete
        noOptionsText="No countries match"
        options={options}
           />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'zzz' } });
    expect(screen.getByText('No countries match')).toBeInTheDocument();
  });

  test('replaces the empty message for async results', async () => {
    jest.useFakeTimers();
    render(<Dropdown async
        autocomplete
        loadOptions={() => Promise.resolve([])}
        noOptionsText="No agents available"
           />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'zzz' } });
    await act(async () => { jest.advanceTimersByTime(0); });
    expect(screen.getByRole('status')).toHaveTextContent('No agents available');
    jest.useRealTimers();
  });
});

describe('async Dropdown empty menu', () => {
  test.each([
    ['loadOptions', { loadOptions: jest.fn() }],
    ['external options', { options: [] }],
  ])('opens with the no results message before searching (%s)', (_mode, props) => {
    const { container } = render(<Dropdown async
        autocomplete
        {...props}
                                  />);
    fireEvent.click(screen.getByRole('textbox'));
    expect(container.querySelector('.pb_dropdown_container')).toHaveClass('open');
    expect(screen.getByRole('status')).toHaveTextContent('No results found');
  });

  test('uses noOptionsText for the empty menu', () => {
    render(<Dropdown async
        autocomplete
        loadOptions={jest.fn()}
        noOptionsText="Type to search users"
           />);
    fireEvent.click(screen.getByRole('textbox'));
    expect(screen.getByRole('status')).toHaveTextContent('Type to search users');
  });

  test('does not show an empty message when every result is already selected', async () => {
    jest.useFakeTimers();
    const selected = [{ label: 'Ann Lee', value: 1 }];
    render(<Dropdown async
        autocomplete
        defaultValue={selected}
        loadOptions={() => Promise.resolve([selected[0]])}
        multiSelect
           />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'ann' } });
    await act(async () => { jest.advanceTimersByTime(0); });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByText('No results found')).not.toBeInTheDocument();
    jest.useRealTimers();
  });

  test('selecting the last remaining option does not show an empty message', () => {
    const people = [
      { label: 'Ann Lee', value: 1 },
      { label: 'Bob Ray', value: 2 },
    ];
    const { container } = render(<Dropdown async
        autocomplete
        closeOnClick="outside"
        multiSelect
        options={people}
                                  />);
    fireEvent.click(screen.getByRole('textbox'));
    fireEvent.click(screen.getByText('Ann Lee'));
    expect(container.querySelector('.pb_dropdown_container')).toHaveClass('open');
    fireEvent.click(screen.getByText('Bob Ray'));
    expect(container.querySelector('.pb_dropdown_container')).toHaveClass('open');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByText('No results found')).not.toBeInTheDocument();
  });

  test('an empty async search shows the empty message instead of blankSelection', async () => {
    jest.useFakeTimers();
    render(<Dropdown async
        autocomplete
        blankSelection="Select one..."
        loadOptions={() => Promise.resolve([])}
           />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'zzz' } });
    await act(async () => { jest.advanceTimersByTime(0); });
    expect(screen.getByRole('status')).toHaveTextContent('No results found');
    expect(screen.queryByText('Select one...')).not.toBeInTheDocument();
    jest.useRealTimers();
  });

  test('blankSelection stays available when an async search has results', async () => {
    jest.useFakeTimers();
    render(<Dropdown async
        autocomplete
        blankSelection="Select one..."
        loadOptions={() => Promise.resolve([{ label: 'Ann Lee', value: 1 }])}
           />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'ann' } });
    await act(async () => { jest.advanceTimersByTime(0); });
    expect(screen.getByText('Select one...')).toBeInTheDocument();
    expect(screen.getByText('Ann Lee')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    jest.useRealTimers();
  });

  test('shows preloaded defaultOptions instead of the message', async () => {
    jest.useFakeTimers();
    render(<Dropdown async
        autocomplete
        defaultOptions
        loadOptions={() => Promise.resolve([{ label: 'Ada Lovelace', value: 1 }])}
           />);
    await act(async () => { jest.advanceTimersByTime(0); });
    fireEvent.click(screen.getByRole('textbox'));
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    jest.useRealTimers();
  });
});


describe('autocomplete query after selection', () => {
  test.each([undefined, false])('plain uncontrolled autocomplete clears with allowOptionCreation=%s', (allowOptionCreation) => {
    const onSelect = jest.fn();
    render(<Dropdown allowOptionCreation={allowOptionCreation}
        autocomplete
        onSelect={onSelect}
        options={options}
           />);
    const input = screen.getByRole('textbox');
    fireEvent.click(input);
    fireEvent.change(input, { target: { value: 'Can' } });
    fireEvent.click(screen.getByText('Canada'));

    expect(input).toHaveValue('');
    expect(onSelect).toHaveBeenCalledWith(options[1]);
  });

  test.each(['creation', 'async', 'controlled'])('%s autocomplete retains the selected label', (mode) => {
    const Example = () => {
      const [value, setValue] = useState(null);
      return (
        <Dropdown allowOptionCreation={mode === 'creation'}
            async={mode === 'async'}
            autocomplete
            onSelect={setValue}
            options={options}
            {...(mode === 'controlled' ? { value } : {})}
        />
      );
    };
    render(<Example />);
    const input = screen.getByRole('textbox');
    fireEvent.click(input);
    fireEvent.change(input, { target: { value: 'Can' } });
    fireEvent.click(screen.getByText('Canada'));
    expect(input).toHaveValue('Canada');
  });
});

describe('autocomplete selection replacement', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => { jest.clearAllTimers(); jest.useRealTimers(); });

  test.each(['async', 'controlled', 'input callback'])('%s replaces the selected label and searches with the first character', async (mode) => {
    const onInputChange = jest.fn();
    const onSelect = jest.fn();
    const loadOptions = jest.fn(() => Promise.resolve(options));
    const Example = () => {
      const [selected, setSelected] = useState(options[1]);
      return (
        <Dropdown async={mode === 'async'}
            autocomplete
            defaultValue={options[1]}
            loadOptions={loadOptions}
            onInputChange={onInputChange}
            onSelect={(option) => { onSelect(option); setSelected(option) }}
            options={options}
            {...(mode === 'controlled' ? { value: selected } : {})}
        />
      );
    };
    render(<Example />);
    const input = screen.getByRole('textbox');
    expect(input).toHaveValue('Canada');
    expect(fireEvent.keyDown(input, { key: 'P' })).toBe(false);
    expect(input).toHaveValue('P');
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith(null);
    expect(onInputChange).toHaveBeenCalledTimes(1);
    expect(onInputChange).toHaveBeenCalledWith('P', { reason: 'input' });
    await act(async () => { jest.runOnlyPendingTimers(); });
    if (mode === 'async') expect(loadOptions).toHaveBeenCalledWith('P', expect.any(Function));
    fireEvent.change(input, { target: { value: 'Pa' } });
    expect(input).toHaveValue('Pa');
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  test('the first character still replaces an unchanged selected label', () => {
    const onSelect = jest.fn();
    render(<Dropdown autocomplete
        defaultValue={options[1]}
        onSelect={onSelect}
        options={options}
           />);
    const input = screen.getByRole('textbox');
    expect(fireEvent.keyDown(input, { key: 'P' })).toBe(false);
    expect(input).toHaveValue('P');
    expect(onSelect).toHaveBeenCalledWith(null);
  });

  test('a character after backspace edits the query instead of replacing it', () => {
    render(<Dropdown autocomplete
        defaultValue={options[1]}
        options={options}
           />);
    const input = screen.getByRole('textbox');
    expect(input).toHaveValue('Canada');
    expect(fireEvent.keyDown(input, { key: 'Backspace' })).toBe(true);
    fireEvent.change(input, { target: { value: 'Canad' } });
    expect(fireEvent.keyDown(input, { key: 'a' })).toBe(true);
    fireEvent.change(input, { target: { value: 'Canada' } });
    expect(input).toHaveValue('Canada');
  });

  test.each(['Backspace', 'Delete'])('%s removes one character and keeps the selection until the query is empty', (key) => {
    const onSelect = jest.fn();
    const onInputChange = jest.fn();
    const Example = () => {
      const [selected, setSelected] = useState(options[1]);
      return (
        <Dropdown autocomplete
            onInputChange={onInputChange}
            onSelect={(option) => { onSelect(option); setSelected(option) }}
            options={options}
            value={selected}
        />
      );
    };
    render(<Example />);
    const input = screen.getByRole('textbox');
    expect(fireEvent.keyDown(input, { key })).toBe(true);
    fireEvent.change(input, { target: { value: 'Canad' } });
    expect(input).toHaveValue('Canad');
    expect(onSelect).not.toHaveBeenCalled();
    expect(onInputChange).toHaveBeenCalledWith('Canad', { reason: 'input' });
    fireEvent.change(input, { target: { value: '' } });
    expect(onSelect).toHaveBeenCalledWith(null);
    expect(input).toHaveValue('');
  });

  test('async backspace removes one character and searches with the remainder', async () => {
    const loadOptions = jest.fn(() => Promise.resolve(options));
    render(<Dropdown async
        autocomplete
        defaultValue={options[1]}
        loadOptions={loadOptions}
           />);
    const input = screen.getByRole('textbox');
    expect(input).toHaveValue('Canada');
    expect(fireEvent.keyDown(input, { key: 'Backspace' })).toBe(true);
    fireEvent.change(input, { target: { value: 'Canad' } });
    expect(input).toHaveValue('Canad');
    expect(screen.queryByText('Canada', { selector: '.pb_dropdown_trigger .pb_body_kit' })).not.toBeInTheDocument();
    await act(async () => { jest.advanceTimersByTime(0); });
    expect(loadOptions).toHaveBeenCalledWith('Canad', expect.any(Function));
  });

  test('a delayed controlled clear preserves the ongoing query', () => {
    const onSelect = jest.fn();
    const { rerender } = render(<Dropdown autocomplete
        onSelect={onSelect}
        options={options}
        value={options[1]}
                                />);
    const input = screen.getByRole('textbox');
    fireEvent.keyDown(input, { key: 'P' });
    fireEvent.change(input, { target: { value: 'Pa' } });
    expect(onSelect).toHaveBeenCalledWith(null);
    rerender(<Dropdown autocomplete
        onSelect={onSelect}
        options={options}
        value={null}
             />);
    expect(input).toHaveValue('Pa');
  });

  test.each([
    { key: 'a', ctrlKey: true },
    { key: 'a', metaKey: true },
    { key: 'a', altKey: true },
    { key: 'a', isComposing: true },
  ])('does not replace the selection for shortcut/composition events: %j', (event) => {
    const onSelect = jest.fn();
    render(<Dropdown autocomplete
        onSelect={onSelect}
        options={options}
        value={options[1]}
           />);
    fireEvent.keyDown(screen.getByRole('textbox'), event);
    expect(screen.getByRole('textbox')).toHaveValue('Canada');
    expect(onSelect).not.toHaveBeenCalled();
  });

  test.each(['ArrowUp', 'ArrowDown', 'Tab', 'Escape', 'Home', 'End'])('%s preserves the selected label', (key) => {
    const onSelect = jest.fn();
    render(<Dropdown autocomplete
        onSelect={onSelect}
        options={options}
        value={options[1]}
           />);
    fireEvent.keyDown(screen.getByRole('textbox'), { key });
    expect(screen.getByRole('textbox')).toHaveValue('Canada');
    expect(onSelect).not.toHaveBeenCalled();
  });
});

describe("enablePillReorder", () => {
  test("false does not render drag handles or draggable items", () => {
    render(
      <Dropdown
          data={{ testid: testId }}
          defaultValue={[options[0], options[1]]}
          enablePillReorder={false}
          multiSelect
          options={options}
      />
    )

    const kit = screen.getByTestId(testId)
    expect(kit.querySelector(".pb_dropdown_external_drag_handle")).not.toBeInTheDocument()
    expect(kit.querySelector(".pb_draggable_item")).not.toBeInTheDocument()
  })

  test("renders in-pill grip icons and numbered pills", () => {
    render(
      <Dropdown
          data={{ testid: testId }}
          defaultValue={[options[0], options[1], options[2]]}
          enablePillReorder
          multiSelect
          options={options}
          showPillIndex
      />
    )

    const kit = screen.getByTestId(testId)
    const pills = kit.querySelectorAll(".pb_form_pill_kit_icon.pb_form_pill_primary")

    expect(kit.querySelector(".pb_dropdown_external_drag_handle")).not.toBeInTheDocument()
    expect(kit.querySelectorAll(".pb_form_pill_kit_icon .pb_form_pill_icon").length).toBe(3)
    expect(pills.length).toBe(3)
    expect(pills[0]).toHaveTextContent("1. United States")
    expect(pills[1]).toHaveTextContent("2. Canada")
    expect(pills[2]).toHaveTextContent("3. Pakistan")
  })

  test("keyboard reorder moves pill position", () => {
    const handleChange = jest.fn()

    render(
      <Dropdown
          data={{ testid: testId }}
          enablePillReorder
          multiSelect
          onChange={handleChange}
          options={options}
          showPillIndex
          value={[options[0], options[1], options[2]]}
      />
    )

    const kit = screen.getByTestId(testId)
    const pills = kit.querySelectorAll(".pb_form_pill_kit_icon.pb_form_pill_primary")

    act(() => pills[1].focus())
    fireEvent.keyDown(pills[1], { key: "ArrowLeft" })

    expect(handleChange).toHaveBeenCalled()
    const reorderedValue = handleChange.mock.calls[0][0].target.value
    expect(reorderedValue[0].label).toBe("Canada")
    expect(reorderedValue[1].label).toBe("United States")
  })

  test("remove still works when enablePillReorder is true", () => {
    const handleChange = jest.fn()

    render(
      <Dropdown
          data={{ testid: testId }}
          enablePillReorder
          multiSelect
          onChange={handleChange}
          options={options}
          value={[options[0], options[1]]}
      />
    )

    const kit = screen.getByTestId(testId)
    const removeButton = kit.querySelector(".pb_form_pill_close")

    fireEvent.click(removeButton)

    expect(handleChange).toHaveBeenCalled()
    expect(handleChange.mock.calls[0][0].target.value.length).toBe(1)
  })

  test("externalDragHandle true renders external grip handles", () => {
    render(
      <Dropdown
          data={{ testid: testId }}
          enablePillReorder
          externalDragHandle
          multiSelect
          options={options}
          value={[options[0], options[1]]}
      />
    )

    const kit = screen.getByTestId(testId)
    expect(kit.querySelectorAll(".pb_dropdown_external_drag_handle").length).toBe(2)
    expect(kit.querySelectorAll(".pb_form_pill_kit_icon .pb_form_pill_icon").length).toBe(0)
  })

  test("dragging a pill shows a ghost and drop line, then commits on drop", () => {
    const handleChange = jest.fn()
    const originalElementFromPoint = document.elementFromPoint

    render(
      <Dropdown
          data={{ testid: testId }}
          enablePillReorder
          multiSelect
          onChange={handleChange}
          options={options}
          value={[options[0], options[1], options[2]]}
      />
    )

    const kit = screen.getByTestId(testId)
    const draggableItems = kit.querySelectorAll(".pb_draggable_item")
    draggableItems.forEach((item, index) => {
      item.getBoundingClientRect = () => ({
        left: index * 100,
        right: index * 100 + 100,
        width: 100,
        top: 0,
        bottom: 30,
        height: 30,
      })
    })
    document.elementFromPoint = (x) => (
      draggableItems[Math.min(Math.floor(x / 100), draggableItems.length - 1)] || null
    )

    fireEvent.mouseDown(draggableItems[0], { button: 0, clientX: 10, clientY: 10 })
    fireEvent.mouseMove(document, { clientX: 30, clientY: 10 })
    fireEvent.mouseMove(document, { clientX: 280, clientY: 10 })

    expect(document.querySelector(".pb_dropdown_pill_drag_preview")).toBeInTheDocument()
    expect(draggableItems[2]).toHaveClass("pb_dropdown_drop_after")

    fireEvent.mouseUp(document, { clientX: 280, clientY: 10 })

    expect(document.querySelector(".pb_dropdown_pill_drag_preview")).not.toBeInTheDocument()
    expect(handleChange).toHaveBeenCalled()
    expect(handleChange.mock.calls[0][0].target.value.map((item) => item.label)).toEqual([
      "Canada",
      "Pakistan",
      "United States",
    ])

    document.elementFromPoint = originalElementFromPoint
  })

  test("single-select is unaffected by enablePillReorder", () => {
    render(
      <Dropdown
          data={{ testid: testId }}
          defaultValue={options[0]}
          enablePillReorder
          options={options}
          showPillIndex
      />
    )

    const kit = screen.getByTestId(testId)
    expect(kit.querySelector(".pb_draggable_item")).not.toBeInTheDocument()
    expect(kit.querySelector(".pb_form_pill_kit")).not.toBeInTheDocument()
  })

  test("works with multiSelect and autocomplete", () => {
    render(
      <Dropdown
          autocomplete
          data={{ testid: testId }}
          enablePillReorder
          multiSelect
          options={options}
          showPillIndex
          value={[options[0], options[1]]}
      />
    )

    const kit = screen.getByTestId(testId)
    expect(kit.querySelector(".dropdown_input")).toBeInTheDocument()
    expect(kit.querySelectorAll(".pb_draggable_item").length).toBe(2)
    expect(kit.querySelectorAll(".pb_form_pill_kit_icon")[0]).toHaveTextContent("1. United States")
  })
})
