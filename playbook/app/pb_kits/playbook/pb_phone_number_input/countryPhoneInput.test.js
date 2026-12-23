import React from "react";

import { act, fireEvent, render } from "../utilities/test-utils";

import PhoneNumberInput from "./_phone_number_input";
import createCountryPhoneInput from "./countryPhoneInput";
import PbPhoneNumberInput from "./index";
import { loadPhoneNumberUtils, phoneUtils, whenUtilsReady } from "./phoneNumberUtils";

beforeAll(async () => {
  loadPhoneNumberUtils()
  await whenUtilsReady()
})

const mount = (options = {}, value = "") => {
  document.body.innerHTML = `<form><input name="phone" type="tel" value="${value}"></form><p>Outside</p>`
  const input = document.querySelector("input")
  const phoneInput = createCountryPhoneInput(input, { initialCountry: "us", ...options })
  return {
    button: document.querySelector("button"),
    country: () => phoneInput.getSelectedCountryData().iso2,
    dropdown: document.querySelector(".iti__dropdown-content"),
    form: document.querySelector("form"),
    input,
    phoneInput,
  }
}

const press = (element, key) => {
  const event = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key })
  element.dispatchEvent(event)
  return event
}

// A key press doesn't go through the setters React and the Rails kit add to the input
const setNativeValue = (input, value) =>
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value)

const type = (input, text) => {
  Array.from(text).forEach((char) => {
    if (press(input, char).defaultPrevented) return
    const cursor = input.selectionStart
    setNativeValue(input, input.value.slice(0, cursor) + char + input.value.slice(input.selectionEnd))
    input.setSelectionRange(cursor + 1, cursor + 1)
    input.dispatchEvent(new InputEvent("input", { bubbles: true, data: char, inputType: "insertText" }))
  })
}

const paste = (input, text) => {
  input.value = text
  input.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertFromPaste" }))
}

const listedCodes = () =>
  Array.from(document.querySelectorAll(".iti__country"), (item) => item.dataset.countryCode)
const highlightedCode = () => document.querySelector(".iti__highlight")?.dataset.countryCode
const isOpen = (dropdown) => !dropdown.classList.contains("iti__hide")

afterEach(() => {
  document.body.innerHTML = ""
  window.innerWidth = 1024
})

describe("country list", () => {
  test("lists every country by name, with ordered countries first", () => {
    mount({ countryOrder: ["us", "GB"] })

    expect(listedCodes()).toHaveLength(244)
    expect(listedCodes().slice(0, 4)).toEqual(["us", "gb", "af", "ax"])
  })

  test("limits the list with onlyCountries and excludeCountries", () => {
    mount({ onlyCountries: ["us", "br"] })
    expect(listedCodes()).toEqual(["br", "us"])

    mount({ excludeCountries: ["af"] })
    expect(listedCodes()).not.toContain("af")
  })

  test("has no dropdown when it isn't allowed", () => {
    const { button, dropdown } = mount({ allowDropdown: false })

    expect(button).toBeNull()
    expect(dropdown).toBeNull()
    expect(document.querySelector(".iti__selected-dial-code").textContent).toBe("+1")
  })
})

describe("dropdown", () => {
  test("opens with a click, selects a country and closes", () => {
    const { button, country, dropdown, input } = mount()
    const onCountryChange = jest.fn()
    input.addEventListener("countrychange", onCountryChange)

    button.click()
    expect(isOpen(dropdown)).toBe(true)
    expect(button.getAttribute("aria-expanded")).toBe("true")

    document.querySelector("[data-country-code='fr']").click()
    expect(isOpen(dropdown)).toBe(false)
    expect(country()).toBe("fr")
    expect(button.getAttribute("title")).toBe("France")
    expect(document.activeElement).toBe(input)
    expect(onCountryChange).toHaveBeenCalledTimes(1)
  })

  test("closes with an outside click and with Escape", () => {
    const { button, dropdown } = mount()

    button.click()
    document.querySelector("p").click()
    expect(isOpen(dropdown)).toBe(false)

    press(button, "Enter")
    expect(isOpen(dropdown)).toBe(true)
    press(button, "Escape")
    expect(isOpen(dropdown)).toBe(false)
  })

  test("moves with the arrow keys, wraps around and selects with Enter", () => {
    const { button, country } = mount({ onlyCountries: ["br", "fr", "us"] })

    press(button, "Enter")
    expect(highlightedCode()).toBe("us")
    press(button, "ArrowDown")
    expect(highlightedCode()).toBe("br")
    press(button, "ArrowUp")
    expect(highlightedCode()).toBe("us")
    press(button, "ArrowUp")
    expect(button.getAttribute("aria-activedescendant")).toMatch(/item-fr$/)

    press(button, "Enter")
    expect(country()).toBe("fr")
  })

  test("starts on the selected country each time it opens", () => {
    const { button, country } = mount({ initialCountry: "br" })

    press(button, "Enter")
    expect(button.getAttribute("aria-activedescendant")).toMatch(/item-br$/)
    press(button, "ArrowDown")
    press(button, "Escape")
    press(button, "Enter")
    press(button, "Enter")
    expect(country()).toBe("br")
  })

  test("finds a country by typing its name", () => {
    const { button } = mount()

    button.click()
    Array.from("unit").forEach((key) => press(button, key))
    expect(highlightedCode()).toBe("ae")
  })

  test("a space in a typed name doesn't press the country button", () => {
    const { button } = mount()

    button.click()
    Array.from("united").forEach((key) => press(button, key))
    expect(press(button, " ").defaultPrevented).toBe(true)
    press(button, "k")
    expect(highlightedCode()).toBe("gb")
  })

  test("starts a new name each time the list opens", () => {
    const { button } = mount()

    button.click()
    press(button, "b")
    press(button, "Escape")
    button.click()
    press(button, "r")
    expect(document.querySelector(".iti__highlight").textContent).toMatch(/^R/)
  })

  test("filters by name, initials, code and dial code when search is on", () => {
    jest.useFakeTimers()
    const { button } = mount({ countrySearch: true })
    const search = document.querySelector(".iti__search-input")
    const searchFor = (text) => {
      search.value = text
      search.dispatchEvent(new Event("input", { bubbles: true }))
      jest.advanceTimersByTime(100)
      return listedCodes()
    }

    button.click()
    expect(document.activeElement).toBe(search)
    expect(searchFor("cote")).toEqual(["ci"])
    expect(document.querySelector(".iti__dropdown-content .iti__a11y-text").textContent).toBe("1 result found")
    expect(searchFor("uae")).toEqual(["ae"])
    expect(searchFor("+44")).toEqual(["gg", "im", "je", "gb"])
    expect(searchFor("zzz")).toEqual([])
    expect(searchFor("")).toHaveLength(244)
    jest.useRealTimers()
  })

  test("Enter uses the latest search text before the results are listed", () => {
    const { button, country } = mount({ countrySearch: true })
    const search = document.querySelector(".iti__search-input")

    button.click()
    search.value = "france"
    search.dispatchEvent(new Event("input", { bubbles: true }))
    press(search, "Enter")
    expect(country()).toBe("fr")
  })

  test("shows every country again when the search is reopened", () => {
    const { button } = mount({ countrySearch: true })
    const search = document.querySelector(".iti__search-input")

    button.click()
    search.value = "france"
    search.dispatchEvent(new Event("input", { bubbles: true }))
    press(search, "ArrowDown")
    expect(listedCodes()).toEqual(["fr"])
    press(search, "Escape")

    button.click()
    expect(search.value).toBe("")
    expect(listedCodes()).toHaveLength(244)
  })

  test("opens the country search when + is typed", () => {
    const { dropdown, input } = mount({ countrySearch: true })

    type(input, "+")
    expect(isOpen(dropdown)).toBe(true)
    expect(document.querySelector(".iti__search-input").value).toBe("+")
    expect(input.value).toBe("")
  })

  test.each(["readOnly", "disabled"])("can't be opened when the input is %s", (attribute) => {
    const { button, dropdown, input } = mount({ countrySearch: true })
    input[attribute] = true

    button.click()
    press(button, "Enter")
    press(input, "+")
    expect(isOpen(dropdown)).toBe(false)
  })

  test("points at no option when nothing matches the search", () => {
    const { button } = mount({ countrySearch: true })
    const search = document.querySelector(".iti__search-input")

    button.click()
    expect(search.hasAttribute("aria-activedescendant")).toBe(true)
    search.value = "zzz"
    search.dispatchEvent(new Event("input", { bubbles: true }))
    press(search, "Enter")
    expect(search.hasAttribute("aria-activedescendant")).toBe(false)
    expect(button.hasAttribute("aria-activedescendant")).toBe(false)
  })

  test("Tab closes the full-screen list and returns to the country button", () => {
    window.innerWidth = 400
    const { button } = mount({ countrySearch: true })

    button.click()
    press(document.querySelector(".iti__search-input"), "Tab")
    expect(document.querySelector(".iti--fullscreen-popup")).toBeNull()
    expect(document.activeElement).toBe(button)
  })

  test("fills the screen on small windows", () => {
    window.innerWidth = 400
    const { button, phoneInput } = mount()

    button.click()
    expect(document.querySelector("body > .iti--fullscreen-popup")).not.toBeNull()
    phoneInput.destroy()
    expect(document.querySelector(".iti--fullscreen-popup")).toBeNull()
  })
})

describe("number and country", () => {
  test.each([
    ["+44 20 7946 0018", "gb", "20 7946 0018"],
    ["+1 204 555 1234", "ca", "204-555-1234"],
    ["+1 242 555 1234", "bs", "242-555-1234"],
    ["+1 800 555 1234", "us", "800-555-1234"],
    ["+7 701 555 1234", "kz", "701 555 1234"],
  ])("detects the country of %s", (value, iso2, displayed) => {
    const { country, input } = mount({}, value)

    expect(country()).toBe(iso2)
    expect(input.value).toBe(displayed)
  })

  test.each([
    [{ initialCountry: "fi" }, "us"],
    [{ initialCountry: "ca" }, "ca"],
    [{ initialCountry: "gb", onlyCountries: ["ca", "gb"] }, "ca"],
    [{ initialCountry: "" }, "us"],
  ])("keeps every digit of a saved toll-free number with %j", (options, iso2) => {
    const { country, input } = mount(options, "+18005551234")

    expect(country()).toBe(iso2)
    expect(input.value).toBe("800-555-1234")
  })

  test.each([
    [" +442079460018", "us", "gb", "20 7946 0018"],
    ["011442079460018", "us", "gb", "20 7946 0018"],
    ["0015555555555", "gb", "us", "555-555-5555"],
  ])("finds the country of %j with %s as the initial country", (value, initialCountry, iso2, shown) => {
    const saved = mount({ initialCountry }, value)
    expect([saved.country(), saved.input.value]).toEqual([iso2, shown])

    const set = mount({ initialCountry })
    const onCountryChange = jest.fn()
    set.input.addEventListener("countrychange", onCountryChange)
    set.phoneInput.setNumber(value)
    expect([set.country(), set.input.value]).toEqual([iso2, shown])
    expect(onCountryChange).toHaveBeenCalledTimes(1)
  })

  test("finds the country of a number with an international prefix once the utils load", () => {
    const utils = phoneUtils.current
    phoneUtils.current = null
    const { country, input, phoneInput } = mount({}, "011442079460018")
    const onCountryChange = jest.fn()
    input.addEventListener("countrychange", onCountryChange)
    expect([country(), input.value]).toEqual(["us", "011442079460018"])

    phoneUtils.current = utils
    phoneInput.handleUtils()
    expect([country(), input.value]).toEqual(["gb", "20 7946 0018"])
    expect(onCountryChange).toHaveBeenCalledTimes(1)
  })

  test.each(["20 7946 0018", "20 7946 0099", ""])("keeps %j when created again on a saved number", (value) => {
    const { input, phoneInput } = mount({}, "+442079460018")
    phoneInput.destroy()
    input.value = value

    const recreated = createCountryPhoneInput(input, { initialCountry: "us" })
    expect(input.value).toBe(value)
    expect(recreated.getSelectedCountryData().iso2).toBe("gb")
  })

  test("switches between countries that share a dial code by area code", () => {
    const { country, input } = mount()

    type(input, "204")
    expect(country()).toBe("ca")
  })

  test.each(["+1209", "+1 (209", "+1 (209) 5"])("leaves Canada once %s has a US area code", (number) => {
    const { country, phoneInput } = mount({ initialCountry: "ca" })

    phoneInput.setNumber("+1 (20")
    expect(country()).toBe("ca")
    phoneInput.setNumber(number)
    expect(country()).toBe("us")
  })

  test("shows a globe for an unknown dial code", () => {
    const { country, phoneInput } = mount()

    phoneInput.setNumber("+999123")
    expect(country()).toBeUndefined()
    expect(document.querySelector(".iti__globe")).not.toBeNull()
  })

  test("keeps the cursor next to the same digit while formatting", () => {
    const { input } = mount({ formatAsYouType: true })

    type(input, "555555555")
    expect(input.value).toBe("555-555-555")

    input.setSelectionRange(2, 2)
    type(input, "1")
    expect(input.value).toBe("551-555-5555")
    expect(input.selectionStart).toBe(3)
  })

  test("leaves formatting the user types alone", () => {
    const { input } = mount({ formatAsYouType: true })

    type(input, "555.5555")
    expect(input.value).toBe("555.5555")
  })

  test("strict mode ignores letters and extra digits", () => {
    const { input } = mount({ strictMode: true })

    type(input, "55a5-555555599")
    expect(input.value).toBe("5555555555")
  })

  test.each([
    ["555-555-5555", "555-555-5555", "us"],
    ["call 555-555-5555 ext", "555-555-5555", "us"],
    ["555-555-5555 x12345", "555-555-5555", "us"],
    ["+44 20 7946 0018", "+44 20 7946 0018", "gb"],
    ["call me", "", "us"],
    ["555-555-5555-12", "555-555-5555", "us"],
    ["5".repeat(30), "5555555555", "us"],
    ["5".repeat(300), "5555555555", "us"],
  ])("strict mode cleans up pasted %s", (pasted, value, iso2) => {
    const { country, input } = mount({ strictMode: true })

    paste(input, pasted)
    expect(input.value).toBe(value)
    expect(country()).toBe(iso2)
  })

  test.each([
    ["us", "011 44 20 7946 0018", "gb", "+44 20 7946 0018"],
    ["gb", "0015555555555", "us", "+1 555-555-5555"],
  ])("strict mode finds the country of a pasted number with an international prefix (%s)", (initialCountry, text, iso2, value) => {
    const { country, input } = mount({ initialCountry, strictMode: true })

    paste(input, text)
    expect([country(), input.value]).toEqual([iso2, value])
  })

  // Firefox and Safari put the pasted text in the event's data
  test("strict mode keeps formatting as you type after a paste", () => {
    const { input } = mount({ formatAsYouType: true, strictMode: true })

    setNativeValue(input, "(555) 555")
    input.dispatchEvent(new InputEvent("input", { bubbles: true, data: "(555) 555", inputType: "insertFromPaste" }))
    expect(input.value).toBe("555-555")
    type(input, "5555")
    expect(input.value).toBe("555-555-5555")
  })

  test("leaves pasted text alone without strict mode", () => {
    const { input } = mount()

    paste(input, "call me")
    expect(input.value).toBe("call me")
  })

  test("strict mode limits toll-free numbers that start with +", () => {
    const { input } = mount({ strictMode: true })

    paste(input, "+18005551234")
    type(input, "9")
    expect(input.value).toBe("+18005551234")
  })

  test("fills the hidden inputs on submit", () => {
    const { form } = mount({ hiddenInputNames: { country: "country", phone: "full" } }, "(555) 555-5555")

    form.dispatchEvent(new Event("submit"))
    expect(form.querySelector("[name='full']").value).toBe("+15555555555")
    expect(form.querySelector("[name='country']").value).toBe("us")
  })

  test("destroy puts the input back as it was", () => {
    const { form, input, phoneInput } = mount()

    phoneInput.destroy()
    expect(input.parentElement).toBe(form)
    expect(input.style.paddingLeft).toBe("")
    expect(document.querySelector(".iti")).toBeNull()
  })

  test("destroy removes the example number but keeps the app's placeholder", () => {
    const { input, phoneInput } = mount({ showPlaceholder: true })
    expect(input.placeholder).toBe("201-555-0123")

    phoneInput.destroy()
    expect(input.hasAttribute("placeholder")).toBe(false)

    const remounted = createCountryPhoneInput(input, { initialCountry: "us", showPlaceholder: true })
    remounted.setNumber("+44")
    expect(input.placeholder).toBe("7400 123456")

    input.placeholder = "Mobile"
    remounted.destroy()
    expect(input.placeholder).toBe("Mobile")
  })
})

const mountRailsKit = (config = {}) => {
  document.body.innerHTML = `
    <div data-pb-phone-number-input data-pb-phone-number-input-config='${JSON.stringify({ initialCountry: "us", strictMode: true, ...config })}'>
      <div class="pb_text_input_kit"><div data-pb-validation-container="true"><input type="tel"></div></div>
    </div>`
  const kit = new PbPhoneNumberInput(document.querySelector("[data-pb-phone-number-input]"))
  kit.connect()
  return { input: document.querySelector("input[type=tel]"), kit }
}

describe("strict mode paste in the kits", () => {
  const pasteEvent = { inputType: "insertFromPaste", target: { value: "call 555-555-5555 ext" } }

  test.each([false, true])("React reports the cleaned number (formatAsYouType: %s)", (formatAsYouType) => {
    const onChange = jest.fn()
    const { container } = render(
      <PhoneNumberInput
          formatAsYouType={formatAsYouType}
          id="paste"
          initialCountry="us"
          onChange={onChange}
          strictMode
      />
    )
    const input = container.querySelector("input[type=tel]")

    fireEvent.input(input, pasteEvent)
    expect(input.value).toBe("555-555-5555")
    expect(onChange.mock.lastCall[0].number).toBe(formatAsYouType ? "5555555555" : "555-555-5555")
  })

  test("Rails keeps the cleaned number", () => {
    const { input, kit } = mountRailsKit()

    fireEvent.input(input, pasteEvent)
    expect(input.value).toBe("555-555-5555")
    expect(JSON.parse(input.dataset.phoneNumber).number).toBe("555-555-5555")
    kit.disconnect()
  })
})

test("Rails checks a strict mode paste after extra digits are cut off", () => {
  const { input, kit } = mountRailsKit()
  fireEvent.blur(input)

  fireEvent.input(input, { inputType: "insertFromPaste", target: { value: "+442079460018999" } })
  expect(input.value).toBe("+442079460018")
  expect(document.querySelector(".pb_body_kit_negative")?.textContent).not.toMatch("too long")
  kit.disconnect()
})

test.each([
  ["ca", "+15555555555"],
  ["fr", "+335555555555"],
])("Rails keeps the country chosen for a number that starts with + (%s)", (iso2, value) => {
  const { input, kit } = mountRailsKit()
  fireEvent.input(input, { target: { value: "+15555555555" } })

  document.querySelector(".iti__selected-country").click()
  document.querySelector(`[data-country-code='${iso2}']`).click()
  expect(JSON.parse(input.dataset.phoneNumber)).toMatchObject({ iso2, number: value })
  expect(input.value).toBe(value)
  kit.disconnect()
})

test("Rails doesn't take formatting while typing for the app setting the value", () => {
  const { input, kit } = mountRailsKit({ formatAsYouType: true })
  const setNumber = jest.spyOn(kit.phoneInput, "setNumber")
  // Browsers run microtasks between listeners, which resets this flag before the picker formats
  Object.defineProperty(kit, "skipProgrammaticSync", { get: () => false, set: () => {} })

  type(input, "5555555")
  expect(input.value).toBe("555-555-5")
  expect(setNumber).not.toHaveBeenCalled()
  kit.disconnect()
})

test("Rails doesn't take removing an Android + for the app setting the value", () => {
  const userAgent = jest.spyOn(window.navigator, "userAgent", "get").mockReturnValue("Android 14")
  const { input, kit } = mountRailsKit({ countrySearch: true })
  const setNumber = jest.spyOn(kit.phoneInput, "setNumber")
  Object.defineProperty(kit, "skipProgrammaticSync", { get: () => false, set: () => {} })

  setNativeValue(input, "555+")
  input.setSelectionRange(4, 4)
  input.dispatchEvent(new InputEvent("input", { bubbles: true, data: "+", inputType: "insertText" }))
  expect(input.value).toBe("555")
  expect(document.querySelector(".iti__search-input").value).toBe("+")
  expect(setNumber).not.toHaveBeenCalled()
  kit.disconnect()
  userAgent.mockRestore()
})

test.each([
  [{ excludeCountries: ["us", "br"] }, "af"],
  [{ excludeCountries: ["AF", "br"] }, "ax"],
  [{ onlyCountries: ["us", "br"] }, "br"],
  [{ preferredCountries: ["us", "br"] }, "us"],
])("both kits start on a listed country with %j", (props, iso2) => {
  const { kit } = mountRailsKit({ initialCountry: "", ...props })
  expect(kit.phoneInput.getSelectedCountryData().iso2).toBe(iso2)
  kit.disconnect()

  document.body.innerHTML = ""
  render(
    <PhoneNumberInput
        id="fallback"
        {...props}
    />
  )
  expect(document.querySelector(".iti__flag").classList.contains(`iti__${iso2}`)).toBe(true)
})

test("Rails doesn't bring back the example number after the kit disconnects", () => {
  jest.useFakeTimers()
  const { input, kit } = mountRailsKit({ showPlaceholder: true })
  document.querySelector(".iti__selected-country").click()
  document.querySelector("[data-country-code='fr']").click()
  input.blur()
  expect(input.placeholder).not.toBe("")

  kit.disconnect()
  jest.runAllTimers()
  expect(input.placeholder).toBe("")
  jest.useRealTimers()
})

describe("React state", () => {
  const renderKit = (props) => {
    const { container } = render(
      <PhoneNumberInput
          id="state"
          initialCountry="us"
          {...props}
      />
    )
    return container.querySelector("input[type=tel]")
  }

  test.each([
    ["+442079460018", "20 7946 0018"],
    ["5555555555", "555-555-5555"],
  ])("keeps the formatted value of %s when the kit renders again", (value, formatted) => {
    const input = renderKit({ value })
    expect(input.value).toBe(formatted)

    fireEvent.click(document.querySelector(".iti__selected-country"))
    expect(input.value).toBe(formatted)
    fireEvent.blur(input)
    expect(input.value).toBe(formatted)
  })

  const chooseCountry = (iso2) => {
    fireEvent.click(document.querySelector(".iti__selected-country"))
    fireEvent.click(document.querySelector(`[data-country-code='${iso2}']`))
  }

  test("keeps a saved dial code with no number out of the input", () => {
    const { rerender } = render(
      <PhoneNumberInput
          id="code"
          value="+44"
      />
    )
    rerender(
      <PhoneNumberInput
          id="code"
          label="Phone"
          value="+44"
      />
    )
    expect(document.querySelector("input[type=tel]").value).toBe("")
  })

  test("checks the current value when the country changes", () => {
    const input = renderKit({ required: true })
    const error = () => document.querySelector(".pb_body_kit_negative")?.textContent

    fireEvent.input(input, { target: { value: "20794600" } })
    fireEvent.blur(input)
    expect(error()).toBe("Invalid United States phone number (too short)")

    chooseCountry("gb")
    expect(error()).toBe("Invalid United Kingdom phone number (missing area code)")
    chooseCountry("dk")
    expect(error()).toBeUndefined()
  })

  test("reports only digits with formatAsYouType when the country changes", () => {
    const onChange = jest.fn()
    renderKit({ formatAsYouType: true, onChange, value: "5555555555" })

    chooseCountry("ca")
    expect(onChange.mock.lastCall[0]).toMatchObject({ iso2: "ca", number: "5555555555" })
  })

  test("keeps the value formatted after the utils load", async () => {
    const utils = phoneUtils.current
    phoneUtils.current = null
    phoneUtils.load = () => Promise.resolve(utils)
    const input = renderKit({ value: "+442079460018" })
    expect(input.value).toBe("2079460018")

    await act(async () => { await whenUtilsReady() })
    fireEvent.click(document.querySelector(".iti__selected-country"))
    expect(input.value).toBe("20 7946 0018")
  })

  test("keeps the value formatted after a failed utils download is retried", async () => {
    const utils = phoneUtils.current
    phoneUtils.current = null
    phoneUtils.load = jest.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(utils)
    const input = renderKit({ value: "+442079460018" })
    await act(async () => { await whenUtilsReady() })
    if (!phoneUtils.current) await act(async () => { await whenUtilsReady() })

    fireEvent.click(document.querySelector(".iti__selected-country"))
    expect(input.value).toBe("20 7946 0018")
  })

  // Dispatched outside act, as in a browser, so React 17 renders on every state update
  test.each([
    [false, "204555"],
    [true, "204-555"],
  ])("keeps every digit when the country changes (formatAsYouType: %s)", (formatAsYouType, expected) => {
    jest.spyOn(console, "error").mockImplementation(() => undefined)
    const onChange = jest.fn()
    const input = renderKit({ formatAsYouType, onChange })

    Array.from("204555").forEach((digit) => {
      setNativeValue(input, input.value + digit)
      input.dispatchEvent(new InputEvent("input", { bubbles: true, data: digit, inputType: "insertText" }))
    })
    expect(input.value).toBe(expected)
    expect(onChange.mock.lastCall[0]).toMatchObject({ iso2: "ca", number: "204555" })
    console.error.mockRestore()
  })
})

test("both kits leave the country out of the error when no country matches", () => {
  const { input, kit } = mountRailsKit({ strictMode: false })
  type(input, "+999123a")
  fireEvent.blur(input)
  expect(document.querySelector(".pb_body_kit_negative").textContent).toBe("Invalid phone number (enter numbers only)")
  kit.disconnect()

  document.body.innerHTML = ""
  render(
    <PhoneNumberInput
        id="unknown"
        initialCountry="us"
    />
  )
  const reactInput = document.querySelector("input[type=tel]")
  fireEvent.input(reactInput, { target: { value: "+999123a" } })
  fireEvent.blur(reactInput)
  expect(document.querySelector(".pb_body_kit_negative").textContent).toBe("Invalid phone number (enter numbers only)")
})

test("a failed utils download is retried by the next check", async () => {
  const utils = phoneUtils.current
  phoneUtils.current = null
  phoneUtils.load = jest.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(utils)

  expect(await whenUtilsReady()).toBe(false)
  expect(await whenUtilsReady()).toBe(true)
  expect(phoneUtils.load).toHaveBeenCalledTimes(2)
})
