// Parses, checks and formats phone numbers with Google's libphonenumber metadata. The rules follow
// libphonenumber (Apache-2.0) so results match what the kit showed when it used intl-tel-input.
// Loaded as a lazy chunk (see phoneNumberUtils.ts) because of the size of the metadata.
import metadata from './phoneNumberMetadata.json'
import { ValidationResult } from './validationResult'

type NumberFormat = [
  pattern: string,
  format: string,
  leadingDigits?: string[] | 0,
  nationalPrefixRule?: string | 0,
  nationalPrefixOptional?: 0 | 1,
  hasCarrierRule?: 0 | 1,
]

// Written by scripts/generate-phone-number-metadata.js; 0 or missing means empty
type RegionMetadata = [
  callingCode: number,
  pattern: string,
  lengths: number[],
  localOnlyLengths?: number[] | 0,
  mobileLengths?: number[] | 0,
  mobileLocalOnlyLengths?: number[] | 0,
  mobileExample?: string | 0,
  internationalPrefix?: string | 0,
  nationalPrefixForParsing?: string | 0,
  nationalPrefixTransformRule?: string | 0,
  preferredExtensionPrefix?: string | 0,
  formats?: NumberFormat[] | 0,
  internationalFormats?: NumberFormat[] | 0,
]

type Region = {
  callingCode: number,
  formats: NumberFormat[],
  internationalFormats: NumberFormat[],
  internationalPrefix: string,
  lengths: number[],
  localOnlyLengths: number[],
  mobileExample: string,
  mobileLengths: number[],
  mobileLocalOnlyLengths: number[],
  nationalPrefixForParsing: string,
  nationalPrefixTransformRule: string,
  pattern: string,
  preferredExtensionPrefix: string,
}

type ParsedNumber = {
  callingCode: number,
  extension: string,
  // Digits after the calling code, including any leading zeros
  national: string,
}

export type PhoneNumberFormat = 'E164' | 'INTERNATIONAL' | 'NATIONAL'

const REGIONS = metadata.regions as unknown as Record<string, RegionMetadata>
const CALLING_CODES = metadata.callingCodes as Record<string, string[]>
const NON_GEOGRAPHIC_REGION = '001'

const MIN_NATIONAL_LENGTH = 2
const MAX_NATIONAL_LENGTH = 17
const MAX_CALLING_CODE_LENGTH = 3
const MAX_INPUT_LENGTH = 250

const DIGITS = '0-9\uff10-\uff19\u0660-\u0669\u06f0-\u06f9'
const PLUS_SIGNS = '+\uff0b'
const PUNCTUATION = '-x\u2010-\u2015\u2212\u30fc\uff0d-\uff0f \u00a0\u00ad\u200b\u2060\u3000()\uff08\uff09\uff3b\uff3d.\\[\\]/~\u2053\u223c\uff5e'

const extensionDigits = (maxLength: number) => `([${DIGITS}]{1,${maxLength}})`
const EXTENSION = [
  `;ext=${extensionDigits(20)}`,
  `[ \u00a0\\t,]*(?:e?xt(?:ensi(?:o\u0301?|\u00f3))?n?|\uff45?\uff58\uff54\uff4e?|\u0434\u043e\u0431|anexo)[:\\.\uff0e]?[ \u00a0\\t,-]*${extensionDigits(20)}#?`,
  `[ \u00a0\\t,]*(?:[x\uff58#\uff03~\uff5e]|int|\uff49\uff4e\uff54)[:\\.\uff0e]?[ \u00a0\\t,-]*${extensionDigits(9)}#?`,
  `[- ]+${extensionDigits(6)}#`,
  `[ \u00a0\\t]*(?:,{2}|;)[:\\.\uff0e]?[ \u00a0\\t,-]*${extensionDigits(15)}#?`,
  `[ \u00a0\\t]*(?:,)+[:\\.\uff0e]?[ \u00a0\\t,-]*${extensionDigits(9)}#?`,
].join('|')

const EXTENSION_AT_END = new RegExp(`(?:${EXTENSION})$`, 'i')
const VIABLE_NUMBER = new RegExp(
  `^(?:[${DIGITS}]{2}|[${PLUS_SIGNS}]*(?:[${PUNCTUATION}*]*[${DIGITS}]){3,}[${PUNCTUATION}*A-Za-z${DIGITS}]*(?:${EXTENSION})?)$`,
  'i'
)
const NUMBER_START = new RegExp(`[${PLUS_SIGNS}${DIGITS}]`)
const UNWANTED_END = new RegExp(`[^${DIGITS}A-Za-z#]+$`)
const SECOND_NUMBER_START = /[\\/] *x/
const LEADING_PLUS_SIGNS = new RegExp(`^[${PLUS_SIGNS}]+`)
const VANITY_NUMBER = /(?:.*?[A-Za-z]){3}/
const FIRST_GROUP_ONLY_RULE = /^\(?\$1\)?$/

// Letters on a phone keypad, A to Z
const KEYPAD_DIGITS = '22233344455566677778889999'

class PhoneNumberError extends Error {
  result: ValidationResult

  constructor(result: ValidationResult) {
    super('Not a phone number')
    this.result = result
    // Needed for instanceof when classes are compiled to ES5
    Object.setPrototypeOf(this, PhoneNumberError.prototype)
  }
}

// Every pattern comes from the metadata, so the cache can't grow past it
const patternCache: Record<string, RegExp> = {}
const toPattern = (source: string) => (patternCache[source] ??= new RegExp(source))
const matchesAll = (pattern: string, value: string) => toPattern(`^(?:${pattern})$`).test(value)
const matchesStart = (pattern: string, value: string) => toPattern(`^(?:${pattern})`).exec(value)
// libphonenumber's JavaScript build tests national patterns unanchored: only the first alternative
// that matches counts, even if a later one covers the whole number. Kept so results stay the same.
const matchesNationalPattern = (region: Region, national: string) =>
  toPattern(region.pattern).exec(national)?.[0].length === national.length

const regionCache: Record<string, Region> = {}
const getRegion = (code: string | undefined): Region | null => {
  const key = (code || '').toUpperCase()
  const row = Object.prototype.hasOwnProperty.call(REGIONS, key) ? REGIONS[key] : null
  if (!row) return null

  return (regionCache[key] ??= {
    callingCode: row[0],
    pattern: row[1],
    lengths: row[2],
    localOnlyLengths: row[3] || [],
    mobileLengths: row[4] || row[2],
    mobileLocalOnlyLengths: row[5] || [],
    mobileExample: row[6] || '',
    internationalPrefix: row[7] || '',
    nationalPrefixForParsing: row[8] || '',
    nationalPrefixTransformRule: row[9] || '',
    preferredExtensionPrefix: row[10] || '',
    formats: row[11] || [],
    internationalFormats: row[12] || [],
  })
}

// Countries that share a calling code (US and Canada) format numbers with the first one's rules
const getMainRegion = (callingCode: number): Region | null => {
  const code = CALLING_CODES[callingCode]?.[0]
  return getRegion(code === NON_GEOGRAPHIC_REGION ? String(callingCode) : code)
}

const isCountry = (iso2: string | undefined) => /^[a-z]{2}$/i.test(iso2 || '') && getRegion(iso2) !== null

const toAsciiDigit = (char: string) => {
  const code = char.charCodeAt(0)
  const zero = [0x30, 0xff10, 0x0660, 0x06f0].find((start) => code >= start && code <= start + 9)
  return zero === undefined ? '' : String(code - zero)
}

const toDigits = (value: string) => {
  const isVanityNumber = VANITY_NUMBER.test(value)

  return Array.from(value, (char) => {
    if (isVanityNumber && /[a-z]/i.test(char)) return KEYPAD_DIGITS[char.toUpperCase().charCodeAt(0) - 65]
    return toAsciiDigit(char)
  }).join('')
}

const checkLength = (length: number, lengths: number[], localOnlyLengths: number[]) => {
  if (lengths[0] === -1) return ValidationResult.InvalidLength
  if (localOnlyLengths.includes(length)) return ValidationResult.PossibleLocalOnly
  if (length < lengths[0]) return ValidationResult.TooShort
  if (length > lengths[lengths.length - 1]) return ValidationResult.TooLong
  return lengths.includes(length) ? ValidationResult.Possible : ValidationResult.InvalidLength
}

const checkNationalLength = (national: string, region: Region) =>
  checkLength(national.length, region.lengths, region.localOnlyLengths)

const extractPossibleNumber = (value: string) => {
  const start = value.search(NUMBER_START)
  if (start < 0) return ''

  const number = value.substring(start).replace(UNWANTED_END, '')
  const secondNumber = number.search(SECOND_NUMBER_START)
  return secondNumber < 0 ? number : number.substring(0, secondNumber)
}

const splitExtension = (number: string) => {
  const match = EXTENSION_AT_END.exec(number)
  const rest = match ? number.substring(0, match.index) : number
  const extension = match?.slice(1).find(Boolean)

  return extension && rest.length >= 2 && VIABLE_NUMBER.test(rest)
    ? { extension, number: rest }
    : { extension: '', number }
}

const stripNationalPrefix = (national: string, region: Region) => {
  if (!national || !region.nationalPrefixForParsing) return national

  const match = matchesStart(region.nationalPrefixForParsing, national)
  if (!match) return national

  const lastGroup = match[match.length - 1]
  const canTransform = region.nationalPrefixTransformRule && match.length > 1 && lastGroup
  const stripped = canTransform
    ? national.replace(toPattern(`^(?:${region.nationalPrefixForParsing})`), region.nationalPrefixTransformRule)
    : national.substring(match[0].length)

  // Keep the prefix when removing it would turn a valid number into an invalid one
  const breaksNumber = matchesNationalPattern(region, national) && !matchesNationalPattern(region, stripped)
  return breaksNumber ? national : stripped
}

const splitCallingCode = (digits: string) => {
  if (digits.charAt(0) === '0') return null

  for (let length = 1; length <= MAX_CALLING_CODE_LENGTH && length <= digits.length; length++) {
    const callingCode = Number(digits.substring(0, length))
    if (CALLING_CODES[callingCode]) return { callingCode, national: digits.substring(length) }
  }
  return null
}

// Removes a dialing prefix such as 011 (from the US) or 00
const stripInternationalPrefix = (digits: string, region: Region | null) => {
  const match = region?.internationalPrefix ? matchesStart(region.internationalPrefix, digits) : null
  if (!match) return null

  const rest = digits.substring(match[0].length)
  // Calling codes never start with 0
  return rest.charAt(0) === '0' ? null : rest
}

// Returns null when the number has no calling code
const extractCallingCode = (number: string, region: Region | null) => {
  const hasPlus = LEADING_PLUS_SIGNS.test(number)
  const digits = toDigits(number.replace(LEADING_PLUS_SIGNS, ''))
  const international = hasPlus ? digits : stripInternationalPrefix(digits, region)

  if (international !== null) {
    if (international.length <= MIN_NATIONAL_LENGTH) throw new PhoneNumberError(ValidationResult.TooShort)

    const split = splitCallingCode(international)
    if (!split) throw new PhoneNumberError(ValidationResult.InvalidCountryCode)
    return split
  }

  if (!region || !digits.startsWith(String(region.callingCode))) return null

  // The calling code may have been typed without a plus
  const national = stripNationalPrefix(digits.substring(String(region.callingCode).length), region)
  const isBetterWithoutCode = !matchesNationalPattern(region, digits) && matchesNationalPattern(region, national)
  return isBetterWithoutCode || checkNationalLength(digits, region) === ValidationResult.TooLong
    ? { callingCode: region.callingCode, national }
    : null
}

const extractCallingCodeWithFallback = (number: string, region: Region | null) => {
  try {
    return extractCallingCode(number, region)
  } catch (error) {
    const isUnknownCode = error instanceof PhoneNumberError && error.result === ValidationResult.InvalidCountryCode
    if (!isUnknownCode || !LEADING_PLUS_SIGNS.test(number)) throw error

    // The plus may be a mistake in front of a national or 00-prefixed number
    const extracted = extractCallingCode(number.replace(LEADING_PLUS_SIGNS, ''), region)
    if (!extracted) throw error
    return extracted
  }
}

const parse = (value: string, iso2: string | undefined): ParsedNumber => {
  const country = isCountry(iso2) ? getRegion(iso2) : null
  if (!country && value && value.charAt(0) !== '+') throw new PhoneNumberError(ValidationResult.InvalidCountryCode)
  if (value.length > MAX_INPUT_LENGTH) throw new PhoneNumberError(ValidationResult.TooLong)

  const possibleNumber = extractPossibleNumber(value)
  if (possibleNumber.length < 2 || !VIABLE_NUMBER.test(possibleNumber)) {
    throw new PhoneNumberError(ValidationResult.NotANumber)
  }

  const { extension, number } = splitExtension(possibleNumber)
  const extracted = extractCallingCodeWithFallback(number, country)
  const callingCode = extracted ? extracted.callingCode : country.callingCode
  const national = extracted ? extracted.national : toDigits(number)
  if (national.length < MIN_NATIONAL_LENGTH) throw new PhoneNumberError(ValidationResult.TooShort)

  const region = extracted ? getMainRegion(callingCode) : country
  const stripped = stripNationalPrefix(national, region)
  const strippedResult = checkNationalLength(stripped, region)
  const keepsPrefix = [
    ValidationResult.TooShort,
    ValidationResult.PossibleLocalOnly,
    ValidationResult.InvalidLength,
  ].includes(strippedResult)
  const result = keepsPrefix ? national : stripped

  if (result.length < MIN_NATIONAL_LENGTH) throw new PhoneNumberError(ValidationResult.TooShort)
  if (result.length > MAX_NATIONAL_LENGTH) throw new PhoneNumberError(ValidationResult.TooLong)
  return { callingCode, extension, national: result }
}

const checkParsedNumber = ({ callingCode, national }: ParsedNumber) =>
  checkNationalLength(national, getMainRegion(callingCode))

const formatNational = (national: string, region: Region, format: PhoneNumberFormat) => {
  const useInternational = format === 'INTERNATIONAL' && region.internationalFormats.length > 0
  const formats = useInternational ? region.internationalFormats : region.formats
  const numberFormat = formats.find(([pattern, , leadingDigits]) => (
    (!leadingDigits || matchesStart(leadingDigits[leadingDigits.length - 1], national)) &&
    matchesAll(pattern, national)
  ))
  if (!numberFormat) return national

  const [pattern, template, , nationalPrefixRule] = numberFormat
  const replacement = format === 'NATIONAL' && nationalPrefixRule
    ? template.replace(/(\$\d)/, nationalPrefixRule)
    : template
  return national.replace(toPattern(pattern), replacement)
}

const formatParsedNumber = ({ callingCode, extension, national }: ParsedNumber, format: PhoneNumberFormat) => {
  if (format === 'E164') return `+${callingCode}${national}`

  const region = getMainRegion(callingCode)
  const suffix = extension ? `${region.preferredExtensionPrefix || ' ext. '}${extension}` : ''
  const formatted = `${formatNational(national, region, format)}${suffix}`
  return format === 'INTERNATIONAL' ? `+${callingCode} ${formatted}` : formatted
}

// Returns the value unchanged when it isn't a possible number
export const formatNumber = (value: string, iso2: string | undefined, format: PhoneNumberFormat): string => {
  try {
    const number = parse(value, iso2)
    const result = checkParsedNumber(number)
    const isPossible = result === ValidationResult.Possible || result === ValidationResult.PossibleLocalOnly
    const isAllZeros = /^0+$/.test(number.national)
    return isPossible && !isAllZeros ? formatParsedNumber(number, format) : value
  } catch {
    return value
  }
}

export const getValidationError = (value: string, iso2: string | undefined): ValidationResult => {
  if (!iso2) return ValidationResult.InvalidCountryCode

  try {
    return checkParsedNumber(parse(value, iso2))
  } catch (error) {
    const result = error instanceof PhoneNumberError ? error.result : ValidationResult.NotANumber
    if (result === ValidationResult.InvalidCountryCode) return result
    return value.length <= 3 ? ValidationResult.TooShort : result
  }
}

export const isPossibleMobileNumber = (value: string, iso2: string | undefined): boolean => {
  try {
    const { callingCode, national } = parse(value, iso2)
    const { mobileLengths, mobileLocalOnlyLengths } = getMainRegion(callingCode)
    return checkLength(national.length, mobileLengths, mobileLocalOnlyLengths) === ValidationResult.Possible
  } catch {
    return false
  }
}

// The national number without leading zeros
export const getCoreNumber = (value: string, iso2: string | undefined): string => {
  try {
    return parse(value, iso2).national.replace(/^0+(?=\d)/, '')
  } catch {
    return ''
  }
}

export const getExampleNumber = (iso2: string, format: PhoneNumberFormat): string => {
  try {
    return formatParsedNumber(parse(getRegion(iso2).mobileExample, iso2), format)
  } catch {
    return ''
  }
}

// Longest mobile number strict mode accepts, counted without leading zeros
export const getMaxCoreNumberLength = (iso2: string): number => {
  let longest = getExampleNumber(iso2, 'E164')
  for (let next = longest; isPossibleMobileNumber(next, iso2); next += '0') longest = next

  const { length } = getCoreNumber(longest, iso2)
  // Belarus numbers can be typed with an extra leading 8
  return iso2 === 'by' ? length + 1 : length
}

const DIGIT_PLACEHOLDER = '\u2008'
const LONGEST_NUMBER = '9'.repeat(15)
const SEPARATOR = /[- ]/
// Only templates made of $1, $2... and punctuation can be filled in digit by digit
const FILLABLE_TEMPLATE = new RegExp(`^[${PUNCTUATION}]*\\$1[${PUNCTUATION}]*(\\$\\d[${PUNCTUATION}]*)*$`)
const NO_REGION: Region = {
  callingCode: 0,
  formats: [],
  internationalFormats: [],
  internationalPrefix: 'NA',
  lengths: [],
  localOnlyLengths: [],
  mobileExample: '',
  mobileLengths: [],
  mobileLocalOnlyLengths: [],
  nationalPrefixForParsing: '',
  nationalPrefixTransformRule: '',
  pattern: '',
  preferredExtensionPrefix: '',
}

// Formats a number one digit at a time, as libphonenumber's AsYouTypeFormatter does
class AsYouTypeFormatter {
  private region: Region
  // Everything typed so far
  private typed = ''
  // Digits still to format, after any calling code and national prefix
  private national = ''
  private nationalPrefix = ''
  // Formatted calling code and national prefix, shown before the national digits
  private prefix = ''
  private canFormat = true
  private hasUnexpectedInput = false
  private hasInternationalOrNationalPrefix = false
  private expectsCallingCode = false
  private candidates: NumberFormat[] = []
  private currentPattern = ''
  private template = ''
  private lastDigitPosition = 0
  private addSpaceAfterPrefix = false

  constructor(iso2: string | undefined) {
    this.region = this.findRegion(isCountry(iso2) ? getRegion(iso2).callingCode : 0)
  }

  addDigit(char: string): string {
    this.typed += char

    if (char !== '+') {
      this.national += char
    } else if (this.typed.length > 1) {
      this.canFormat = false
      this.hasUnexpectedInput = true
    }

    if (!this.canFormat) return this.recoverFormatting()
    if (this.typed.length < 3) return this.typed

    if (this.typed.length === 3) {
      if (!this.extractInternationalPrefix()) {
        this.nationalPrefix = this.extractNationalPrefix()
        return this.chooseFormat()
      }
      this.expectsCallingCode = true
    }

    if (this.expectsCallingCode) {
      if (this.extractCallingCode()) this.expectsCallingCode = false
      return this.prefix + this.national
    }

    if (!this.candidates.length) return this.chooseFormat()

    const filled = this.fillTemplate(char)
    const complete = this.formatCompleteNumber()
    if (complete) return complete

    this.narrowCandidates()
    if (this.pickTemplate()) return this.fillTemplateWithNational()
    return this.canFormat ? this.withPrefix(filled) : this.typed
  }

  private findRegion(callingCode: number) {
    return getMainRegion(callingCode) || NO_REGION
  }

  // The digits stopped fitting a format: check whether they start with a prefix not handled yet
  private recoverFormatting() {
    if (this.hasUnexpectedInput) return this.typed

    if (this.extractInternationalPrefix()) {
      return this.extractCallingCode() ? this.restart() : this.typed
    }

    const previousPrefix = this.nationalPrefix
    if (previousPrefix) {
      this.national = previousPrefix + this.national
      this.prefix = this.prefix.substring(0, this.prefix.lastIndexOf(previousPrefix))
    }
    // libphonenumber doesn't store the new prefix here, which decides the formats chosen next
    if (this.extractNationalPrefix() === previousPrefix) return this.typed

    this.prefix += ' '
    return this.restart()
  }

  private restart() {
    this.canFormat = true
    this.expectsCallingCode = false
    this.candidates = []
    this.lastDigitPosition = 0
    this.template = ''
    this.currentPattern = ''
    return this.chooseFormat()
  }

  private chooseFormat() {
    if (this.national.length < 3) return this.withPrefix(this.national)

    const { formats, internationalFormats } = this.region
    const useInternational = this.hasInternationalOrNationalPrefix && !this.nationalPrefix && internationalFormats.length > 0

    for (const format of useInternational ? internationalFormats : formats) {
      const [, template, , rule, isPrefixOptional, hasCarrierRule] = format
      const ruleHasNoPrefix = !rule || FIRST_GROUP_ONLY_RULE.test(rule)
      const needsNoPrefix = ruleHasNoPrefix && !isPrefixOptional && !hasCarrierRule
      if (this.nationalPrefix && needsNoPrefix) continue

      const fitsWithoutPrefix = this.hasInternationalOrNationalPrefix || ruleHasNoPrefix || isPrefixOptional
      if ((this.nationalPrefix || fitsWithoutPrefix) && FILLABLE_TEMPLATE.test(template)) this.candidates.push(format)
    }

    this.narrowCandidates()
    const complete = this.formatCompleteNumber()
    if (complete) return complete
    return this.pickTemplate() ? this.fillTemplateWithNational() : this.typed
  }

  private narrowCandidates() {
    const patternIndex = this.national.length - 3
    this.candidates = this.candidates.filter(([, , leadingDigits]) => (
      !leadingDigits || matchesStart(leadingDigits[Math.min(patternIndex, leadingDigits.length - 1)], this.national)
    ))
  }

  // Starts a new template when the first candidate that fits differs from the current one
  private pickTemplate() {
    for (const [pattern, format, , rule] of this.candidates) {
      if (this.currentPattern === pattern) return false

      const longestMatch = LONGEST_NUMBER.match(toPattern(pattern))?.[0] || ''
      this.template = longestMatch.length < this.national.length
        ? ''
        : longestMatch.replace(toPattern(pattern), format).replace(/9/g, DIGIT_PLACEHOLDER)

      if (this.template) {
        this.currentPattern = pattern
        this.addSpaceAfterPrefix = SEPARATOR.test(rule || '')
        this.lastDigitPosition = 0
        return true
      }
    }

    this.canFormat = false
    return false
  }

  private fillTemplate(digit: string) {
    const position = this.template.indexOf(DIGIT_PLACEHOLDER, this.lastDigitPosition)
    if (position >= 0) {
      this.template = this.template.replace(DIGIT_PLACEHOLDER, digit)
      this.lastDigitPosition = position
      return this.template.substring(0, position + 1)
    }

    // More digits than the template holds
    if (this.candidates.length === 1) this.canFormat = false
    this.currentPattern = ''
    return this.typed
  }

  private fillTemplateWithNational() {
    if (!this.national) return this.prefix

    let filled = ''
    for (const digit of this.national) filled = this.fillTemplate(digit)
    return this.canFormat ? this.withPrefix(filled) : this.typed
  }

  private formatCompleteNumber() {
    for (const [pattern, format, , rule] of this.candidates) {
      if (!matchesAll(pattern, this.national)) continue

      this.addSpaceAfterPrefix = SEPARATOR.test(rule || '')
      const formatted = this.withPrefix(this.national.replace(toPattern(pattern), format))
      // Skip formats that add or drop digits
      if (formatted.replace(/[^+\d]/g, '') === this.typed) return formatted
    }
    return ''
  }

  private withPrefix(national: string) {
    const needsSpace = this.addSpaceAfterPrefix && this.prefix && !this.prefix.endsWith(' ')
    return `${this.prefix}${needsSpace ? ' ' : ''}${national}`
  }

  private extractNationalPrefix() {
    const { callingCode, nationalPrefixForParsing } = this.region
    let length = 0

    if (callingCode === 1 && /^1[^01]/.test(this.national)) {
      length = 1
      this.prefix += '1 '
      this.hasInternationalOrNationalPrefix = true
    } else if (callingCode !== 1 && nationalPrefixForParsing) {
      length = matchesStart(nationalPrefixForParsing, this.national)?.[0].length || 0
      if (length) {
        this.prefix += this.national.substring(0, length)
        this.hasInternationalOrNationalPrefix = true
      }
    }

    const nationalPrefix = this.national.substring(0, length)
    this.national = this.national.substring(length)
    return nationalPrefix
  }

  private extractInternationalPrefix() {
    const match = matchesStart(`\\+|${this.region.internationalPrefix}`, this.typed)
    if (!match?.[0]) return false

    this.hasInternationalOrNationalPrefix = true
    this.national = this.typed.substring(match[0].length)
    this.prefix = match[0] === '+' ? '+' : `${match[0]} `
    return true
  }

  private extractCallingCode() {
    const split = this.national ? splitCallingCode(this.national) : null
    if (!split) return false

    this.region = this.findRegion(split.callingCode)
    this.national = split.national
    this.prefix += `${split.callingCode} `
    this.nationalPrefix = ''
    return true
  }
}

export const formatNumberAsYouType = (value: string, iso2: string | undefined): string => {
  const formatter = new AsYouTypeFormatter(iso2)
  let formatted = ''
  for (const char of value.replace(/[^+\d]/g, '')) formatted = formatter.addDigit(char)
  return formatted
}
