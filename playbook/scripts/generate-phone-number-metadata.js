#!/usr/bin/env node

/**
 * Regenerates pb_phone_number_input/phoneNumberMetadata.json from Google's libphonenumber
 * metadata (Apache-2.0), keeping only the fields the Phone Number Input kit reads.
 *
 * 1. Save javascript/i18n/phonenumbers/metadata.js from a tagged release of
 *    https://github.com/google/libphonenumber
 * 2. node scripts/generate-phone-number-metadata.js path/to/metadata.js
 */

const fs = require('fs')
const path = require('path')
const vm = require('vm')

const OUTPUT_PATH = path.resolve(
  __dirname,
  '../app/pb_kits/playbook/pb_phone_number_input/phoneNumberMetadata.json'
)

// Field numbers from libphonenumber's phonemetadata.proto
const REGION = {
  generalDesc: 1,
  mobile: 3,
  callingCode: 10,
  internationalPrefix: 11,
  preferredExtensionPrefix: 13,
  nationalPrefixForParsing: 15,
  nationalPrefixTransformRule: 16,
  formats: 19,
  internationalFormats: 20,
}
const DESC = { pattern: 2, example: 6, lengths: 9, localOnlyLengths: 10 }
const FORMAT = {
  pattern: 1,
  format: 2,
  leadingDigits: 3,
  nationalPrefixRule: 4,
  carrierRule: 5,
  nationalPrefixOptional: 6,
}

// Drop empty trailing values; readers treat a missing value as empty
const trimEnd = (values) => {
  const trimmed = [...values]
  while (trimmed.length && !trimmed[trimmed.length - 1]) trimmed.pop()
  return trimmed
}

const compactFormat = (format) => {
  const leadingDigits = format[FORMAT.leadingDigits] || []
  return trimEnd([
    format[FORMAT.pattern],
    format[FORMAT.format],
    leadingDigits.length ? leadingDigits : 0,
    format[FORMAT.nationalPrefixRule] || 0,
    format[FORMAT.nationalPrefixOptional] ? 1 : 0,
    format[FORMAT.carrierRule] ? 1 : 0,
  ])
}

const compactRegion = (region) => {
  const general = region[REGION.generalDesc]
  const mobile = region[REGION.mobile] || []
  const formats = region[REGION.formats] || []
  const internationalFormats = region[REGION.internationalFormats] || []

  // Same order as RegionMetadata in phoneNumbers.ts
  return trimEnd([
    region[REGION.callingCode],
    general[DESC.pattern],
    general[DESC.lengths],
    general[DESC.localOnlyLengths] || 0,
    mobile[DESC.lengths] || 0,
    mobile[DESC.localOnlyLengths] || 0,
    mobile[DESC.example] || 0,
    region[REGION.internationalPrefix] || 0,
    region[REGION.nationalPrefixForParsing] || 0,
    region[REGION.nationalPrefixTransformRule] || 0,
    region[REGION.preferredExtensionPrefix] || 0,
    formats.length ? formats.map(compactFormat) : 0,
    internationalFormats.length ? internationalFormats.map(compactFormat) : 0,
  ])
}

const readGoogleMetadata = (sourcePath) => {
  const context = { goog: { provide: () => undefined }, i18n: { phonenumbers: { metadata: {} } } }
  vm.runInNewContext(fs.readFileSync(sourcePath, 'utf8'), context)
  return context.i18n.phonenumbers.metadata
}

const main = () => {
  const sourcePath = process.argv[2]
  if (!sourcePath) {
    console.error('Usage: node scripts/generate-phone-number-metadata.js path/to/metadata.js')
    process.exit(1)
  }

  const { countryCodeToRegionCodeMap, countryToMetadata } = readGoogleMetadata(sourcePath)
  const regions = Object.fromEntries(
    Object.entries(countryToMetadata).map(([code, region]) => [code, compactRegion(region)])
  )

  fs.writeFileSync(
    OUTPUT_PATH,
    `${JSON.stringify({ callingCodes: countryCodeToRegionCodeMap, regions })}\n`
  )
  console.log(`Wrote ${Object.keys(regions).length} regions to ${path.relative(process.cwd(), OUTPUT_PATH)}`)
}

main()
