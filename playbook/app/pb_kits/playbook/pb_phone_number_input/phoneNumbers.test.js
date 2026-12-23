import {
  formatNumber,
  formatNumberAsYouType,
  getExampleNumber,
  getMaxCoreNumberLength,
  getValidationError,
  isPossibleMobileNumber,
} from "./phoneNumbers";

// Expected values were recorded from intl-tel-input v24.7.0, which this kit used before
describe("phone numbers", () => {
  test.each([
    ["+15555555555", "us", 0, "+15555555555", "+1 555-555-5555", "(555) 555-5555"],
    ["+1555555555", "us", 2, "+1555555555", "+1555555555", "+1555555555"],
    ["+155555555555", "us", 3, "+155555555555", "+155555555555", "+155555555555"],
    ["+15555555", "us", 4, "+15555555", "+1 5555555", "555-5555"],
    ["555-555-5555 x123", "us", 0, "+15555555555", "+1 555-555-5555 ext. 123", "(555) 555-5555 ext. 123"],
    ["+4402079460018", "gb", 0, "+442079460018", "+44 20 7946 0018", "020 7946 0018"],
    ["+5511961234567", "br", 0, "+5511961234567", "+55 11 96123-4567", "(11) 96123-4567"],
    ["+54 9 11 2345-6789", "ar", 0, "+5491123456789", "+54 9 11 2345-6789", "011 15-2345-6789"],
    ["+390612345678", "it", 0, "+390612345678", "+39 06 1234 5678", "06 1234 5678"],
    ["+999123456", "us", 1, "+999123456", "+999123456", "+999123456"],
    ["call me", "us", -99, "call me", "call me", "call me"],
    ["+80012345678", "", 1, "+80012345678", "+800 1234 5678", "1234 5678"],
    ["+٤٤٢٠٧٩٤٦٠٠١٨", "gb", 0, "+442079460018", "+44 20 7946 0018", "020 7946 0018"],
    ["35813123", "fi", 0, "+35813123", "+358 13123", "13123"],
  ])("checks and formats %s in %s", (number, country, error, e164, international, national) => {
    expect(getValidationError(number, country)).toBe(error)
    expect(formatNumber(number, country, "E164")).toBe(e164)
    expect(formatNumber(number, country, "INTERNATIONAL")).toBe(international)
    expect(formatNumber(number, country, "NATIONAL")).toBe(national)
  })

  test.each([
    ["+1555", "us", "+1 555"],
    ["+1555555", "us", "+1 555-555"],
    ["+15555555555", "us", "+1 555-555-5555"],
    ["+155555555555", "us", "+155555555555"],
    ["+4420794600", "gb", "+44 20 7946 00"],
    ["+54911234", "ar", "+54 9 11 234"],
    ["02079460018", "gb", "020 7946 0018"],
    ["0014155550123", "gb", "00 1 415-555-0123"],
    ["5+5", "us", "5+5"],
  ])("formats %s as it is typed in %s", (number, country, formatted) => {
    expect(formatNumberAsYouType(number, country)).toBe(formatted)
  })

  test("gives an example mobile number for a country", () => {
    expect(getExampleNumber("us", "INTERNATIONAL")).toBe("+1 201-555-0123")
    expect(getExampleNumber("gb", "INTERNATIONAL")).toBe("+44 7400 123456")
    expect(getExampleNumber("zz", "INTERNATIONAL")).toBe("")
  })

  test("only accepts lengths a mobile number can have", () => {
    expect(isPossibleMobileNumber("+15555555555", "us")).toBe(true)
    expect(isPossibleMobileNumber("+1555", "us")).toBe(false)
    expect(getMaxCoreNumberLength("us")).toBe(10)
    expect(getMaxCoreNumberLength("de")).toBe(11)
  })
})
