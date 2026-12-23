import createCountryPhoneInput from "./countryPhoneInput";
import { loadPhoneNumberUtils, whenUtilsReady } from "./phoneNumberUtils";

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

const type = (input, text) => {
  Array.from(text).forEach((char) => {
    if (press(input, char).defaultPrevented) return
    const cursor = input.selectionStart
    input.value = input.value.slice(0, cursor) + char + input.value.slice(input.selectionEnd)
    input.setSelectionRange(cursor + 1, cursor + 1)
    input.dispatchEvent(new InputEvent("input", { bubbles: true, data: char, inputType: "insertText" }))
  })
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

    press(button, "ArrowDown")
    press(button, "ArrowDown")
    expect(highlightedCode()).toBe("br")
    press(button, "ArrowUp")
    expect(highlightedCode()).toBe("us")
    press(button, "ArrowUp")
    expect(button.getAttribute("aria-activedescendant")).toMatch(/item-fr$/)

    press(button, "Enter")
    expect(country()).toBe("fr")
  })

  test("finds a country by typing its name", () => {
    const { button } = mount()

    button.click()
    Array.from("unit").forEach((key) => press(button, key))
    expect(highlightedCode()).toBe("ae")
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

  test("opens the country search when + is typed", () => {
    const { dropdown, input } = mount({ countrySearch: true })

    type(input, "+")
    expect(isOpen(dropdown)).toBe(true)
    expect(document.querySelector(".iti__search-input").value).toBe("+")
    expect(input.value).toBe("")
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

  test("switches between countries that share a dial code by area code", () => {
    const { country, input } = mount()

    type(input, "204")
    expect(country()).toBe("ca")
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
})
