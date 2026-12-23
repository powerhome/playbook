// Kept apart from phoneNumbers.ts so the kits can use it without loading the metadata
export enum ValidationResult {
  Possible = 0,
  InvalidCountryCode = 1,
  TooShort = 2,
  TooLong = 3,
  // Too short, except when dialed locally without an area code
  PossibleLocalOnly = 4,
  InvalidLength = 5,
  NotANumber = -99
}
