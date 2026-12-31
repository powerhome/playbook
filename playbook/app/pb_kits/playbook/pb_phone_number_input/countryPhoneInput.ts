// Adds a country picker to a phone input and keeps the country, number and formatting in sync.
// Shared by the React and Rails kits. The iti class names are kept because kit and app CSS use them.
import { COUNTRIES, Country } from './countries'
import type { PhoneNumberFormat } from './phoneNumbers'
import { phoneUtils } from './phoneNumberUtils'
import { ValidationResult } from './validationResult'

export type CountryPhoneInputOptions = {
  allowDropdown?: boolean,
  countryOrder?: string[],
  countrySearch?: boolean,
  excludeCountries?: string[],
  formatAsYouType?: boolean,
  // Names of the hidden inputs filled in when the form is submitted
  hiddenInputNames?: { country: string, phone: string } | null,
  initialCountry?: string,
  onlyCountries?: string[],
  showPlaceholder?: boolean,
  strictMode?: boolean,
}

type SelectedCountry = Partial<Country>

const INPUT_PADDING = 6
const SEARCH_DELAY = 100
const TYPE_TO_FIND_RESET_DELAY = 1000
const FULLSCREEN_MAX_WIDTH = 500
// Longer than any phone number, so a huge paste is cut in one step
const MAX_PASTE_LENGTH = 100
const MOBILE_BROWSER = /Android.+Mobile|webOS|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i
const LETTER = /\p{L}/u
const TYPE_TO_FIND_KEY = /^[a-zA-ZÀ-ÿа-яА-Я ]$/

// +1 area codes that belong to no country: toll-free and similar
const REGIONLESS_AREA_CODES = new Set([
  '800', '822', '833', '844', '855', '866', '877', '880', '881', '882',
  '883', '884', '885', '886', '887', '888', '889',
])

let nextId = 0

const digitsOf = (value: string) => value.replace(/\D/g, '')
const toLowerCase = (codes: string[]) => codes.map((code) => code.toLowerCase())
const toSearchText = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const initialsOf = (name: string) =>
  name.split(/[^a-zA-ZÀ-ÿа-яА-Я]/).map((word) => word.charAt(0)).join('').toLowerCase()

const isRegionless = (number: string) => {
  const digits = digitsOf(number)
  return digits.charAt(0) === '1' && REGIONLESS_AREA_CODES.has(digits.substring(1, 4))
}

const createElement = <Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  attributes: Record<string, string>,
  parent?: HTMLElement
): HTMLElementTagNameMap[Tag] => {
  const element = document.createElement(tag)
  Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, value))
  parent?.appendChild(element)
  return element
}

const listedCountries = (onlyCountries: string[], excludeCountries: string[], countryOrder: string[]) => {
  const only = toLowerCase(onlyCountries)
  const excluded = toLowerCase(excludeCountries)
  const order = toLowerCase(countryOrder)
  const rank = ({ iso2 }: Country) => (order.includes(iso2) ? order.indexOf(iso2) : order.length)

  return COUNTRIES
    .filter(({ iso2 }) => (only.length ? only.includes(iso2) : !excluded.includes(iso2)))
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
}

// Maps every dial code, alone and followed by a full or partial area code, to its countries in
// priority order. Lists can have gaps when a higher-priority country isn't offered.
const mapDialCodes = (countries: Country[]) => {
  const countriesByCode: Record<string, string[]> = {}
  const add = (code: string, iso2: string, priority?: number) => {
    const codes = (countriesByCode[code] ??= [])
    if (!codes.includes(iso2)) codes[priority ?? codes.length] = iso2
  }

  countries.forEach(({ dialCode, iso2, priority }) => add(dialCode, iso2, priority))
  countries.forEach(({ areaCodes, dialCode, iso2 }) => {
    const mainCountry = countriesByCode[dialCode][0]
    areaCodes?.forEach((areaCode) => {
      for (let length = 1; length < areaCode.length; length++) {
        const partialCode = dialCode + areaCode.substring(0, length)
        if (mainCountry) add(partialCode, mainCountry)
        add(partialCode, iso2)
      }
      add(dialCode + areaCode, iso2)
    })
  })
  return countriesByCode
}

// Where the cursor goes after formatting, so it stays next to the same digit
const cursorAfterFormatting = (formatted: string, digitsBefore: number, cursor: number, isDeletingForward: boolean) => {
  if (cursor === 0 && !isDeletingForward) return 0

  let count = 0
  for (let index = 0; index < formatted.length; index++) {
    if (/[+0-9]/.test(formatted[index])) count++
    if (!isDeletingForward && count === digitsBefore) return index + 1
    if (isDeletingForward && count === digitsBefore + 1) return index
  }
  return formatted.length
}

const instances = new Set<CountryPhoneInput>()

phoneUtils.onLoad = () => instances.forEach((instance) => instance.handleUtils())

export class CountryPhoneInput {
  private readonly id = nextId++
  private readonly options: Required<CountryPhoneInputOptions>
  private readonly countries: Country[]
  private readonly countriesByCode: Record<string, string[]>
  private readonly dialCodes: Set<string>
  private readonly longestCode: number
  private readonly isFullscreen: boolean
  private readonly isRtl: boolean
  private readonly originalPadding: string
  private readonly hadPlaceholder: boolean
  private readonly label: HTMLLabelElement | null
  private readonly form: HTMLFormElement | null

  private selectedCountry: SelectedCountry = {}
  private lastCountry = ''
  private examplePlaceholder = ''
  private maxCoreNumberLength: number | null = null
  // The user typed or pasted their own formatting, so leave it alone
  private keepsUserFormatting = false

  private wrapper: HTMLElement
  private countryContainer: HTMLElement
  private countryButton: HTMLElement
  private flag: HTMLElement
  private flagText: HTMLElement
  private dialCodeLabel: HTMLElement
  private hiddenPhoneInput: HTMLInputElement
  private hiddenCountryInput: HTMLInputElement

  // Only set when the dropdown is allowed
  private arrow: HTMLElement
  private dropdown: HTMLElement
  private fullscreenContainer: HTMLElement
  private countryList: HTMLElement
  private searchInput: HTMLInputElement
  private searchStatus: HTMLElement
  private listItems: Map<string, HTMLElement>

  private isOpen = false
  private highlightedItem: HTMLElement | null = null
  private openingClick: Event | null = null
  private searchTimer: ReturnType<typeof setTimeout> | null = null
  private typeToFindTimer: ReturnType<typeof setTimeout>
  private typeToFindQuery = ''

  constructor(private readonly input: HTMLInputElement, options: CountryPhoneInputOptions = {}) {
    this.options = {
      allowDropdown: true,
      countryOrder: [],
      countrySearch: false,
      excludeCountries: [],
      formatAsYouType: false,
      hiddenInputNames: null,
      initialCountry: '',
      onlyCountries: [],
      showPlaceholder: false,
      strictMode: false,
      ...options,
    }
    const { countryOrder, excludeCountries, onlyCountries } = this.options

    this.countries = listedCountries(onlyCountries, excludeCountries, countryOrder)
    this.countriesByCode = mapDialCodes(this.countries)
    this.dialCodes = new Set(this.countries.map(({ dialCode }) => dialCode))
    this.longestCode = Math.max(0, ...Object.keys(this.countriesByCode).map((code) => code.length))
    this.isFullscreen = MOBILE_BROWSER.test(navigator.userAgent) || window.innerWidth <= FULLSCREEN_MAX_WIDTH
    this.isRtl = Boolean(input.closest('[dir=rtl]'))
    this.originalPadding = input.style[this.paddingSide]
    this.hadPlaceholder = Boolean(input.getAttribute('placeholder'))
    this.label = input.closest('label')
    this.form = input.form

    this.render()
    this.setInitialCountryAndNumber()
    this.addListeners()
    instances.add(this)
  }

  destroy(): void {
    this.closeDropdown()
    instances.delete(this)
    this.label?.removeEventListener('click', this.handleLabelClick)
    this.form?.removeEventListener('submit', this.handleSubmit)
    this.input.removeEventListener('input', this.handleInput)
    this.input.removeEventListener('keydown', this.handleInputKeydown)
    this.input.style[this.paddingSide] = this.originalPadding
    // Otherwise the next picker on this input would take our example for the app's own placeholder
    if (this.examplePlaceholder && this.input.getAttribute('placeholder') === this.examplePlaceholder) {
      this.input.removeAttribute('placeholder')
    }
    this.wrapper.replaceWith(this.input)
  }

  getSelectedCountryData(): SelectedCountry {
    return this.selectedCountry
  }

  getValidationError(): ValidationResult {
    return phoneUtils.current.getValidationError(this.getFullNumber(), this.selectedCountry.iso2)
  }

  // Checks the number's length only, so any 10 digits are valid in the US
  isValidNumber(): boolean | null {
    if (!this.selectedCountry.iso2) return false
    if (!phoneUtils.current) return null

    const number = this.getFullNumber()
    const isPossible = (value: string) => phoneUtils.current.isPossibleMobileNumber(value, this.selectedCountry.iso2)
    const letterPosition = number.search(LETTER)
    if (letterPosition >= 0 && !isPossible(number.substring(0, letterPosition))) return false
    return isPossible(number)
  }

  setNumber(value: string): void {
    const number = value.trim()
    const hasChanged = this.updateCountryFromNumber(number)
    if (this.writeNumber(number) || hasChanged) this.dispatch('countrychange')
    this.dispatch('input')
  }

  // Runs when the phone utils finish loading
  handleUtils(): void {
    if (this.input.value && this.writeNumber(this.input.value.trim())) this.dispatch('countrychange')
    if (!this.selectedCountry.iso2) return

    this.updatePlaceholder()
    this.updateMaxLength()
  }

  private get paddingSide(): 'paddingLeft' | 'paddingRight' {
    return this.isRtl ? 'paddingRight' : 'paddingLeft'
  }

  private dispatch(type: string) {
    this.input.dispatchEvent(new CustomEvent(type, { bubbles: true, cancelable: true, detail: {} }))
  }

  private render() {
    const { allowDropdown, hiddenInputNames } = this.options
    const { input } = this

    input.classList.add('iti__tel-input')
    if (!input.hasAttribute('autocomplete') && !input.form?.hasAttribute('autocomplete')) {
      input.setAttribute('autocomplete', 'off')
    }

    this.wrapper = createElement('div', {
      class: [
        'iti',
        allowDropdown && 'iti--allow-dropdown',
        'iti--show-flags',
        !this.isFullscreen && 'iti--inline-dropdown',
      ].filter(Boolean).join(' '),
    })
    input.parentNode?.insertBefore(this.wrapper, input)

    this.countryContainer = createElement('div', { class: 'iti__country-container' }, this.wrapper)
    this.countryContainer.style[this.isRtl ? 'right' : 'left'] = '0px'
    this.countryButton = this.renderCountryButton()

    const primary = createElement('div', { class: 'iti__selected-country-primary' }, this.countryButton)
    this.flag = createElement('div', { class: 'iti__flag' }, primary)
    this.flagText = createElement('span', { class: 'iti__a11y-text' }, this.flag)
    if (allowDropdown) this.arrow = createElement('div', { 'aria-hidden': 'true', class: 'iti__arrow' }, primary)
    this.dialCodeLabel = createElement('div', { class: 'iti__selected-dial-code' }, this.countryButton)
    if (allowDropdown) this.renderDropdown()

    this.wrapper.appendChild(input)
    this.updateInputPadding()

    if (hiddenInputNames) {
      this.hiddenPhoneInput = createElement('input', { name: hiddenInputNames.phone, type: 'hidden' }, this.wrapper)
      this.hiddenCountryInput = createElement('input', { name: hiddenInputNames.country, type: 'hidden' }, this.wrapper)
    }
  }

  private renderCountryButton() {
    if (!this.options.allowDropdown) {
      return createElement('div', { class: 'iti__selected-country' }, this.countryContainer)
    }

    const button = createElement('button', {
      'aria-controls': `iti-${this.id}__dropdown-content`,
      'aria-expanded': 'false',
      'aria-haspopup': 'true',
      'aria-label': 'Selected country',
      class: 'iti__selected-country',
      role: 'combobox',
      type: 'button',
    }, this.countryContainer)
    button.disabled = this.input.disabled
    return button
  }

  private renderDropdown() {
    const listId = `iti-${this.id}__country-listbox`
    this.dropdown = createElement('div', {
      class: 'iti__dropdown-content iti__hide iti--flexible-dropdown-width',
      id: `iti-${this.id}__dropdown-content`,
    })

    if (this.options.countrySearch) {
      this.searchInput = createElement('input', {
        'aria-autocomplete': 'list',
        'aria-controls': listId,
        'aria-expanded': 'true',
        'aria-label': 'Search',
        autocomplete: 'off',
        class: 'iti__search-input',
        placeholder: 'Search',
        role: 'combobox',
        type: 'text',
      }, this.dropdown)
      this.searchStatus = createElement('span', { class: 'iti__a11y-text' }, this.dropdown)
    }

    this.countryList = createElement('ul', {
      'aria-label': 'List of countries',
      class: 'iti__country-list',
      id: listId,
      role: 'listbox',
    }, this.dropdown)
    this.listItems = new Map(this.countries.map((country) => [country.iso2, this.renderListItem(country)]))
    this.countryList.firstElementChild?.classList.add('iti__highlight')
    this.updateSearchStatus()

    if (this.isFullscreen) {
      this.fullscreenContainer = createElement('div', { class: 'iti iti--container iti--fullscreen-popup' })
      this.fullscreenContainer.appendChild(this.dropdown)
      this.fullscreenContainer.addEventListener('keydown', this.handleFullscreenKeydown)
    } else {
      this.countryContainer.appendChild(this.dropdown)
    }
  }

  private renderListItem({ dialCode, iso2, name }: Country) {
    const item = createElement('li', {
      'aria-selected': 'false',
      class: 'iti__country',
      'data-country-code': iso2,
      'data-dial-code': dialCode,
      id: `iti-${this.id}__item-${iso2}`,
      role: 'option',
      tabindex: '-1',
    }, this.countryList)
    createElement('div', { class: `iti__flag iti__${iso2}` }, item)
    createElement('span', { class: 'iti__country-name' }, item).textContent = name
    createElement('span', { class: 'iti__dial-code' }, item).textContent = `+${dialCode}`
    return item
  }

  private setInitialCountryAndNumber() {
    const { onlyCountries } = this.options
    const initialIso2 = onlyCountries.length === 1 ? onlyCountries[0] : this.options.initialCountry
    const initialCountry = this.findCountry(initialIso2.toLowerCase())
    const attribute = (this.input.getAttribute('value') || '').trim()
    const value = this.input.value.trim()
    // The dial code is taken out of the input, so when created again only the attribute still has it
    const number = attribute.startsWith('+') && !value.startsWith('+') ? attribute : value
    // A toll-free +1 number fits any +1 country, so keep the initial country if it is one
    const fitsInitialCountry = isRegionless(number) && initialCountry?.dialCode === '1'

    if (this.findDialCode(number) && !fitsInitialCountry) this.updateCountryFromNumber(number)
    else this.selectCountry(initialCountry?.iso2 || '')

    if (value) this.writeNumber(value)
  }

  private addListeners() {
    this.keepsUserFormatting = LETTER.test(this.input.value)
    this.input.addEventListener('input', this.handleInput)
    this.input.addEventListener('keydown', this.handleInputKeydown)
    if (this.options.hiddenInputNames) this.form?.addEventListener('submit', this.handleSubmit)
    if (!this.options.allowDropdown) return

    this.label?.addEventListener('click', this.handleLabelClick)
    this.countryButton.addEventListener('click', this.handleButtonClick)
    this.countryContainer.addEventListener('keydown', this.handleContainerKeydown)
    this.countryList.addEventListener('mouseover', this.handleListMouseover)
    this.countryList.addEventListener('click', this.handleListClick)
    this.searchInput?.addEventListener('input', this.handleSearchInput)
    // Keep a click in the search field from closing the dropdown
    this.searchInput?.addEventListener('click', (event) => event.stopPropagation())
  }

  // --- Country ---

  private findCountry(iso2: string) {
    return this.countries.find((country) => country.iso2 === iso2)
  }

  // Returns whether the country changed. An empty iso2 clears it and shows a globe.
  private selectCountry(iso2: string) {
    const previousIso2 = this.selectedCountry.iso2 || ''
    const country = this.findCountry(iso2)
    this.selectedCountry = country || {}
    if (country) this.lastCountry = country.iso2

    this.flag.className = `iti__flag iti__${country ? country.iso2 : 'globe'}`
    this.flagText.textContent = country ? `${country.name} +${country.dialCode}` : 'No country selected'
    this.countryButton.setAttribute('title', country ? country.name : 'Unknown')
    this.dialCodeLabel.textContent = country ? `+${country.dialCode}` : ''
    this.updateInputPadding()
    this.updatePlaceholder()
    this.updateMaxLength()

    return previousIso2 !== (country ? country.iso2 : '')
  }

  private updateCountryFromNumber(number: string) {
    const iso2 = this.findCountryForNumber(number)
    return iso2 === null ? false : this.selectCountry(iso2)
  }

  // Returns null to keep the selected country, or '' when no country has the number's dial code
  private findCountryForNumber(value: string): string | null {
    const { dialCode: selectedDialCode, iso2: selectedIso2 } = this.selectedCountry
    const plusIndex = value.indexOf('+')
    let number = plusIndex > 0 ? value.substring(plusIndex) : value

    if (selectedDialCode && !number.startsWith('+')) {
      const hasDialCode = selectedDialCode === '1' && number.startsWith('1')
      number = hasDialCode ? `+${number}` : `+${selectedDialCode}${number}`
    }

    const code = this.findDialCode(number, true)
    const digits = digitsOf(number)
    if (!code) {
      if (number.startsWith('+') && digits) return ''
      return (!number || number === '+') && !selectedIso2 ? this.lastCountry : null
    }

    const codeDigits = digitsOf(code)
    const matches = this.countriesByCode[codeDigits]
    // Don't switch while the number could still belong to the selected country
    const mayStillMatch = selectedIso2 && matches.includes(selectedIso2) && digits.length <= codeDigits.length
    if (mayStillMatch || (selectedDialCode === '1' && isRegionless(digits))) return null
    return matches.find(Boolean) ?? null
  }

  // The start of the number up to its dial code, with any punctuation: "+44" or "+1 (242"
  private findDialCode(number: string, includeAreaCode = false) {
    if (!number.startsWith('+')) return ''

    let digits = ''
    let dialCode = ''
    for (let index = 0; index < number.length && digits.length < this.longestCode; index++) {
      if (!/[0-9]/.test(number[index])) continue

      digits += number[index]
      if (includeAreaCode ? this.countriesByCode[digits] : this.dialCodes.has(digits)) {
        dialCode = number.substring(0, index + 1)
        if (!includeAreaCode) break
      }
    }
    return dialCode
  }

  // --- Number ---

  private getFullNumber(value = this.input.value.trim()) {
    const { dialCode } = this.selectedCountry
    return dialCode && !value.startsWith('+') && digitsOf(value) ? `+${dialCode}${value}` : value
  }

  private formatNumber(number: string, format: PhoneNumberFormat) {
    return phoneUtils.current ? phoneUtils.current.formatNumber(number, this.selectedCountry.iso2, format) : number
  }

  // Returns whether the country changed: a number with an international prefix, such as 011 or 00,
  // only shows its dial code once it's formatted
  private writeNumber(number: string) {
    const formatted = this.formatNumber(number, 'INTERNATIONAL')
    const hasChanged = this.hasOtherDialCode(formatted) && this.updateCountryFromNumber(formatted)
    this.input.value = this.withoutDialCode(formatted)
    return hasChanged
  }

  private hasOtherDialCode(number: string) {
    const dialCode = this.findDialCode(number)
    return Boolean(dialCode) && dialCode !== `+${this.selectedCountry.dialCode}`
  }

  // The dial code shows next to the flag, so leave it out of the input
  private withoutDialCode(number: string) {
    let result = number
    if (this.findDialCode(number)) {
      const start = `+${this.selectedCountry.dialCode}`.length
      result = number.substring(/[ -]/.test(number.charAt(start)) ? start + 1 : start)
    }

    const maxLength = parseInt(this.input.getAttribute('maxlength') || '', 10)
    return maxLength ? result.substring(0, maxLength) : result
  }

  private updatePlaceholder() {
    if (!phoneUtils.current || !this.options.showPlaceholder || this.hadPlaceholder) return

    const { iso2 } = this.selectedCountry
    const example = iso2 ? phoneUtils.current.getExampleNumber(iso2, 'INTERNATIONAL') : ''
    this.examplePlaceholder = this.withoutDialCode(example)
    this.input.setAttribute('placeholder', this.examplePlaceholder)
  }

  private updateMaxLength() {
    if (!phoneUtils.current || !this.options.strictMode) return

    const { iso2 } = this.selectedCountry
    this.maxCoreNumberLength = iso2 ? phoneUtils.current.getMaxCoreNumberLength(iso2) : null
  }

  private updateInputPadding() {
    const width = this.countryButton.offsetWidth || this.measureHiddenButton()
    this.input.style[this.paddingSide] = `${width + INPUT_PADDING}px`
  }

  // An input rendered inside a hidden element has no width, so measure a copy on the page
  private measureHiddenButton() {
    const wrapper = this.wrapper.cloneNode(false) as HTMLElement
    const container = this.countryContainer.cloneNode(false) as HTMLElement
    const button = this.countryButton.cloneNode(true) as HTMLElement
    wrapper.style.visibility = 'hidden'
    container.appendChild(button)
    wrapper.appendChild(container)
    document.body.appendChild(wrapper)
    const { offsetWidth } = button
    wrapper.remove()
    return offsetWidth
  }

  private handleInput = (event: Event) => {
    const { data, inputType } = event as InputEvent
    const { countrySearch, allowDropdown, formatAsYouType, strictMode } = this.options

    // Android doesn't send a usable keydown for "+", so take it back out here
    if (/Android/i.test(navigator.userAgent) && data === '+' && allowDropdown && countrySearch) {
      const cursor = this.input.selectionStart || 0
      const { value } = this.input
      this.replaceValue(value.substring(0, cursor - 1) + value.substring(cursor))
      this.openDropdownWithPlus()
      return
    }

    const isPaste = inputType === 'insertFromPaste'
    if (isPaste && strictMode) this.replaceValue(this.cleanPasted(this.input.value))
    const hasChanged = this.updateCountryFromNumber(this.input.value)
    if (isPaste && strictMode) this.replaceValue(this.capLength(this.input.value))
    if (hasChanged) this.dispatch('countrychange')

    const hasTypedFormatting = !isPaste && Boolean(data && /[^+0-9]/.test(data))
    const hasPasted = isPaste && Boolean(this.input.value)
    if (hasTypedFormatting || (hasPasted && !strictMode)) {
      this.keepsUserFormatting = true
    } else if (!/[^+0-9]/.test(this.input.value)) {
      this.keepsUserFormatting = false
    }

    if (formatAsYouType && !this.keepsUserFormatting) this.formatTypedNumber(inputType === 'deleteContentForward')
  }

  // Uses the browser's own setter: React ignores the input event when the value was set through
  // the setter it adds to the input, and the Rails kit takes that for the app setting the value
  private replaceValue(value: string) {
    // Setting the value moves the cursor, so only do it when something changed
    if (value === this.input.value) return
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(this.input, value)
  }

  private cleanPasted(value: string) {
    // Keep pasted punctuation, so a valid number stays as it was pasted
    const number = value.replace(/[^()+\-. \d]/g, '').trim()
    const formatted = this.formatNumber(number, 'INTERNATIONAL')
    // Swap an international prefix, such as 011 or 00, for "+" so its digits aren't cut off as extra
    return !number.startsWith('+') && this.hasOtherDialCode(formatted) ? formatted : number
  }

  private capLength(value: string) {
    if (!this.isTooLong(value)) return value

    let result = value.substring(0, MAX_PASTE_LENGTH)
    while (this.isTooLong(result)) result = result.slice(0, -1).replace(/\D+$/, '')
    return result
  }

  private formatTypedNumber(isDeletingForward: boolean) {
    const { value } = this.input
    const cursor = this.input.selectionStart || 0
    const digitsBefore = value.substring(0, cursor).replace(/[^+0-9]/g, '').length
    const formatted = this.formatAsTyped(value)

    this.replaceValue(formatted)
    const newCursor = cursorAfterFormatting(formatted, digitsBefore, cursor, isDeletingForward)
    this.input.setSelectionRange(newCursor, newCursor)
  }

  private formatAsTyped(value: string) {
    const { dialCode, iso2 } = this.selectedCountry
    const number = this.getFullNumber()
    const formatted = phoneUtils.current ? phoneUtils.current.formatNumberAsYouType(number, iso2) : number
    if (value.startsWith('+') || !formatted.includes(`+${dialCode}`)) return formatted
    return formatted.split(`+${dialCode}`)[1].trim()
  }

  private handleInputKeydown = (event: KeyboardEvent) => {
    const { altKey, ctrlKey, key, metaKey } = event
    if (key?.length !== 1 || altKey || ctrlKey || metaKey) return

    if (key === '+' && this.options.allowDropdown && this.options.countrySearch) {
      event.preventDefault()
      this.openDropdownWithPlus()
      return
    }

    if (this.options.strictMode && (!/[0-9]/.test(key) || this.wouldExceedMaxLength(key))) event.preventDefault()
  }

  private isTooLong(value: string) {
    if (!phoneUtils.current || !this.maxCoreNumberLength) return false

    const number = this.getFullNumber(value)
    const { iso2 } = this.selectedCountry
    const { length } = phoneUtils.current.getCoreNumber(number, iso2)
    // A number too long to read has no core number
    return length ? length > this.maxCoreNumberLength
      : phoneUtils.current.getValidationError(number, iso2) === ValidationResult.TooLong
  }

  private wouldExceedMaxLength(key: string) {
    const { selectionEnd, selectionStart, value } = this.input
    const newValue = value.slice(0, selectionStart) + key + value.slice(selectionEnd)
    if (!this.isTooLong(newValue)) return false
    if (!value.startsWith('+')) return true

    // Allow the key when it changes the country of a number that starts with "+"
    const newCountry = this.findCountryForNumber(this.getFullNumber(newValue))
    return newCountry === null || newCountry === this.selectedCountry.iso2
  }

  private handleSubmit = () => {
    this.hiddenPhoneInput.value = phoneUtils.current ? this.formatNumber(this.getFullNumber(), 'E164') : ''
    this.hiddenCountryInput.value = this.selectedCountry.iso2 || ''
  }

  // --- Dropdown ---

  private handleLabelClick = (event: Event) => {
    if (this.isOpen) event.preventDefault()
    else this.input.focus()
  }

  private handleButtonClick = (event: Event) => {
    if (this.isOpen) return
    this.openingClick = event
    this.openDropdown()
  }

  private handleContainerKeydown = (event: KeyboardEvent) => {
    if (!this.isOpen && ['ArrowUp', 'ArrowDown', ' ', 'Enter'].includes(event.key)) {
      event.preventDefault()
      event.stopPropagation()
      this.openDropdown()
    }
    if (event.key === 'Tab') this.closeDropdown()
  }

  // The popup sits at the end of the page, so go back to the button first and let Tab continue from there
  private handleFullscreenKeydown = (event: KeyboardEvent) => {
    if (event.key !== 'Tab') return
    this.closeDropdown()
    this.countryButton.focus()
  }

  private openDropdownWithPlus() {
    this.openDropdown()
    if (!this.isOpen) return
    this.searchInput.value = '+'
    this.filterCountries('')
  }

  private openDropdown() {
    if (this.isOpen || this.input.disabled || this.input.readOnly) return

    this.isOpen = true
    this.dropdown.classList.remove('iti__hide')
    this.countryButton.setAttribute('aria-expanded', 'true')
    this.arrow.classList.add('iti__arrow--up')
    if (this.isFullscreen) document.body.appendChild(this.fullscreenContainer)

    if (this.options.countrySearch) {
      // Start again with every country listed
      this.searchInput.value = ''
      this.filterCountries('')
      this.searchInput.focus()
    } else {
      const item = this.listItems.get(this.selectedCountry.iso2) || this.countryList.firstElementChild as HTMLElement
      this.highlight(item)
      if (item) this.scrollToItem(item)
    }

    document.addEventListener('keydown', this.handleOpenKeydown)
    document.documentElement.addEventListener('click', this.handleDocumentClick)
    this.dispatch('open:countrydropdown')
  }

  private closeDropdown() {
    if (!this.isOpen) return

    this.isOpen = false
    this.cancelSearch()
    this.typeToFindQuery = ''
    this.dropdown.classList.add('iti__hide')
    this.countryButton.setAttribute('aria-expanded', 'false')
    this.countryButton.removeAttribute('aria-activedescendant')
    this.searchInput?.removeAttribute('aria-activedescendant')
    this.highlightedItem?.setAttribute('aria-selected', 'false')
    this.arrow.classList.remove('iti__arrow--up')
    this.fullscreenContainer?.remove()

    document.removeEventListener('keydown', this.handleOpenKeydown)
    document.documentElement.removeEventListener('click', this.handleDocumentClick)
    this.dispatch('close:countrydropdown')
  }

  private handleDocumentClick = (event: Event) => {
    if (event !== this.openingClick) this.closeDropdown()
  }

  private handleOpenKeydown = (event: KeyboardEvent) => {
    const { key } = event

    if (['ArrowUp', 'ArrowDown', 'Enter', 'Escape'].includes(key)) {
      event.preventDefault()
      event.stopPropagation()
      // Use the latest search text, even if its results aren't listed yet
      if (key !== 'Escape' && this.searchTimer) this.runSearch()
      if (key === 'Escape') this.closeDropdown()
      else if (key === 'Enter') this.chooseItem(this.highlightedItem)
      else this.moveHighlight(key === 'ArrowUp')
    } else if (!this.options.countrySearch && TYPE_TO_FIND_KEY.test(key)) {
      event.stopPropagation()
      // A space would press the button and close the list
      if (key === ' ' && event.target === this.countryButton) event.preventDefault()
      this.typeToFind(key)
    }
  }

  private typeToFind(key: string) {
    clearTimeout(this.typeToFindTimer)
    this.typeToFindTimer = setTimeout(() => { this.typeToFindQuery = '' }, TYPE_TO_FIND_RESET_DELAY)
    this.typeToFindQuery += key.toLowerCase()

    const match = this.countries.find(({ name }) => name.toLowerCase().startsWith(this.typeToFindQuery))
    if (!match) return

    const item = this.listItems.get(match.iso2)
    this.highlight(item)
    this.scrollToItem(item)
  }

  private handleSearchInput = () => {
    this.cancelSearch()
    this.searchTimer = setTimeout(() => this.runSearch(), SEARCH_DELAY)
  }

  private cancelSearch() {
    clearTimeout(this.searchTimer)
    this.searchTimer = null
  }

  private runSearch() {
    this.cancelSearch()
    this.filterCountries(this.searchInput.value.trim())
  }

  private filterCountries(query: string) {
    const text = toSearchText(query)
    const items = this.countries
      .filter(({ dialCode, iso2, name }) => (
        [toSearchText(name), `+${dialCode}`, iso2, initialsOf(name)].some((value) => value.includes(text))
      ))
      .map(({ iso2 }) => this.listItems.get(iso2))

    this.countryList.replaceChildren(...items)
    this.countryList.scrollTop = 0
    this.highlight(items[0] || null)
    this.updateSearchStatus()
  }

  // Tells screen readers how many countries match
  private updateSearchStatus() {
    if (!this.searchStatus) return

    const count = this.countryList.childElementCount
    const results = count === 1 ? '1 result found' : `${count} results found`
    this.searchStatus.textContent = count === 0 ? 'No results found' : results
  }

  private handleListMouseover = (event: Event) => {
    const item = (event.target as Element).closest<HTMLElement>('.iti__country')
    if (item) this.highlight(item)
  }

  private handleListClick = (event: Event) => {
    this.chooseItem((event.target as Element).closest<HTMLElement>('.iti__country'))
  }

  private highlight(item: HTMLElement | null) {
    this.listItems.forEach((listItem) => listItem.classList.remove('iti__highlight'))
    this.highlightedItem?.setAttribute('aria-selected', 'false')
    this.highlightedItem = item
    if (!item) {
      this.countryButton.removeAttribute('aria-activedescendant')
      this.searchInput?.removeAttribute('aria-activedescendant')
      return
    }

    item.classList.add('iti__highlight')
    item.setAttribute('aria-selected', 'true')
    this.countryButton.setAttribute('aria-activedescendant', item.id)
    this.searchInput?.setAttribute('aria-activedescendant', item.id)
  }

  private moveHighlight(isUp: boolean) {
    const sibling = isUp ? this.highlightedItem?.previousElementSibling : this.highlightedItem?.nextElementSibling
    // Wrap around at the ends of the list
    const next = sibling || (isUp ? this.countryList.lastElementChild : this.countryList.firstElementChild)
    if (!next) return

    this.scrollToItem(next as HTMLElement)
    this.highlight(next as HTMLElement)
  }

  // scrollIntoView would also scroll the page
  private scrollToItem(item: HTMLElement) {
    const list = this.countryList.getBoundingClientRect()
    const { bottom, top } = item.getBoundingClientRect()
    if (top < list.top) this.countryList.scrollTop += top - list.top
    else if (bottom > list.bottom) this.countryList.scrollTop += bottom - list.bottom
  }

  private chooseItem(item: HTMLElement | null) {
    if (!item) return

    const hasChanged = this.selectCountry(item.dataset.countryCode)
    this.closeDropdown()
    this.replaceDialCode(item.dataset.dialCode)
    this.input.focus()
    if (hasChanged) this.dispatch('countrychange')
  }

  private replaceDialCode(dialCode: string) {
    const { value } = this.input
    if (!value.startsWith('+')) return

    const previousCode = this.findDialCode(value)
    this.replaceValue(previousCode ? value.replace(previousCode, `+${dialCode}`) : `+${dialCode}`)
  }
}

const createCountryPhoneInput = (
  input: HTMLInputElement,
  options?: CountryPhoneInputOptions
): CountryPhoneInput => new CountryPhoneInput(input, options)

export default createCountryPhoneInput
