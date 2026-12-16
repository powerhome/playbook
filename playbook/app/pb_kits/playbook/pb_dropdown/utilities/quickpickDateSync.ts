// QuickPick → DatePicker sync helpers.
// End-of-day uses 23:59:00 to match DatePicker enableTime minute precision
// (default timeFormat has no seconds).
//
// Contract when the target Flatpickr has enableTime:
// - Date-only strings (e.g. m/d/Y) → start of day / end of day by bound
// - Timed strings → parse to Date and pass through unchanged
// - Date objects → pass through unchanged (presets already SOD/EOD via toQuickPickRange;
//   custom values may intentionally use midnight or 23:59:00)

import flatpickr from "flatpickr"
import { datePickerFormatFor } from "../../pb_date_picker/date_picker_format"

type FlatpickrLike = {
  setDate: (date: Date | string, triggerChange?: boolean, format?: string) => void
  config?: { enableTime?: boolean }
}

export type QuickPickDateBound = "start" | "end"

const DATE_ONLY_MDY = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/
// Mirrors Rails QuickpickHelper#parse_datetime_string for US m/d/Y + optional AM/PM.
const MDY_WITH_TIME =
  /^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?$/i
// Offset-less wall-clock from Rails format_date / format_value (no Z / ±HH:MM).
const WALL_CLOCK_ISO =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?$/

export const startOfDay = (date: Date): Date => {
  const next = new Date(date.getTime())
  next.setHours(0, 0, 0, 0)
  return next
}

export const endOfDay = (date: Date): Date => {
  const next = new Date(date.getTime())
  next.setHours(23, 59, 0, 0)
  return next
}

export const stringHasExplicitTime = (value: string): boolean => {
  return /[T\s]\d{1,2}:\d{2}/.test(value) || /\d{1,2}:\d{2}\s*(AM|PM)/i.test(value)
}

export const parseQuickPickDateOnly = (value: string): Date | null => {
  const match = value.trim().match(DATE_ONLY_MDY)
  if (!match) return null
  const month = Number(match[1])
  const day = Number(match[2])
  const year = Number(match[3])
  return new Date(year, month - 1, day)
}

/**
 * Parse timed QuickPick custom strings to a local Date.
 * - m/d/Y + time (optional seconds / AM|PM) → wall-clock components (Safari-safe)
 * - Offset-less YYYY-MM-DDTHH:MM:SS → wall-clock components
 * - ISO with Z / offset → absolute instant via Date constructor
 */
export const parseQuickPickDateTime = (value: string): Date | null => {
  const trimmed = value.trim()

  const mdy = trimmed.match(MDY_WITH_TIME)
  if (mdy) {
    const month = Number(mdy[1])
    const day = Number(mdy[2])
    const year = Number(mdy[3])
    let hour = Number(mdy[4])
    const minute = Number(mdy[5])
    const second = mdy[6] != null ? Number(mdy[6]) : 0
    const meridiem = mdy[7]?.toUpperCase()
    if (meridiem === "AM" && hour === 12) hour = 0
    if (meridiem === "PM" && hour !== 12) hour += 12
    return new Date(year, month - 1, day, hour, minute, second)
  }

  const wallClock = trimmed.match(WALL_CLOCK_ISO)
  if (wallClock) {
    const year = Number(wallClock[1])
    const month = Number(wallClock[2])
    const day = Number(wallClock[3])
    const hour = Number(wallClock[4])
    const minute = Number(wallClock[5])
    const second = wallClock[6] != null ? Number(wallClock[6]) : 0
    return new Date(year, month - 1, day, hour, minute, second)
  }

  const parsed = new Date(trimmed)
  if (Number.isNaN(parsed.getTime())) return null
  return parsed
}

/**
 * Apply a QuickPick date to a Flatpickr instance.
 * With enableTime and a date-only string: start → 00:00:00, end → 23:59:00.
 * Timed strings and Date values are passed through unchanged.
 * Date-only pickers keep the existing m/d/Y string path for date-only values.
 */
export const setQuickPickDateOnPicker = (
  picker: FlatpickrLike | null | undefined,
  value: Date | string | null | undefined,
  bound: QuickPickDateBound,
): void => {
  if (!picker || value == null || value === "") return

  const enableTime = Boolean(picker.config?.enableTime)

  if (!enableTime) {
    if (typeof value === "string") {
      // Timed payloads (ISO / datetime) are not valid for Flatpickr's m/d/Y format.
      if (stringHasExplicitTime(value)) {
        const parsed = parseQuickPickDateTime(value)
        if (!parsed) return
        picker.setDate(parsed, true)
        return
      }
      picker.setDate(value, true, "m/d/Y")
    } else {
      picker.setDate(value, true)
    }
    return
  }

  if (typeof value === "string") {
    if (stringHasExplicitTime(value)) {
      const parsed = parseQuickPickDateTime(value)
      if (!parsed) return
      picker.setDate(parsed, true)
      return
    }

    let date = parseQuickPickDateOnly(value) ?? new Date(value)
    if (Number.isNaN(date.getTime())) return
    date = bound === "start" ? startOfDay(date) : endOfDay(date)
    picker.setDate(date, true)
    return
  }

  picker.setDate(value, true)
}

type QuickPickDateInput = HTMLInputElement & {
  _flatpickr?: FlatpickrLike & { clear: () => void },
  // value: what was written to the input; quickPickValue: the quickpick's own string, applied on init
  _pbPendingQuickPickDate?: { value: string, quickPickValue: string, bound: QuickPickDateBound },
}

// A quickpick string as the input's uninitialized Date Picker would display it, matching
// setQuickPickDateOnPicker (start/end of day with enableTime). Unknown formats keep the string.
const formatForPendingPicker = (input: HTMLElement, value: string, bound: QuickPickDateBound): string => {
  const pickerFormat = datePickerFormatFor(input)
  if (!pickerFormat) return value

  let date = stringHasExplicitTime(value) ? parseQuickPickDateTime(value) : parseQuickPickDateOnly(value)
  if (!date) return value
  if (pickerFormat.enableTime && !stringHasExplicitTime(value)) {
    date = bound === "start" ? startOfDay(date) : endOfDay(date)
  }
  return flatpickr.formatDate(date, pickerFormat.format)
}

/**
 * Sync a QuickPick date to a linked DatePicker input by id. An empty value clears it.
 * If the DatePicker hasn't initialized yet (e.g. deferred inside a closed popover),
 * the value is written to the input so it submits, and kept as pending so
 * applyPendingQuickPickDate can apply it once the DatePicker initializes.
 */
export const syncQuickPickDateTarget = (
  targetId: string | undefined,
  value: string | null | undefined,
  bound: QuickPickDateBound,
): void => {
  if (!targetId) return
  const input = document.getElementById(targetId) as QuickPickDateInput | null
  if (!input) return

  const picker = input._flatpickr
  if (picker) {
    if (value) setQuickPickDateOnPicker(picker, value, bound)
    else picker.clear()
    return
  }

  input.value = value ? formatForPendingPicker(input, value, bound) : ""
  input._pbPendingQuickPickDate = { value: input.value, quickPickValue: value || "", bound }
  // Initialized pickers fire change via flatpickr; do the same so listeners (e.g. filter chips) stay in sync
  input.dispatchEvent(new Event("change", { bubbles: true }))
}

// Whether a value stored by syncQuickPickDateTarget is still current (nothing else changed the input since).
export const hasPendingQuickPickDate = (input: HTMLElement | null, preInitValue: string): boolean => {
  const pending = (input as QuickPickDateInput | null)?._pbPendingQuickPickDate
  return Boolean(pending) && pending.value === preInitValue
}

// Apply a value stored by syncQuickPickDateTarget, unless something else changed the input since.
export const applyPendingQuickPickDate = (input: HTMLElement | null, preInitValue: string): void => {
  const target = input as QuickPickDateInput | null
  const pending = target?._pbPendingQuickPickDate
  if (!target || !pending) return
  delete target._pbPendingQuickPickDate

  const picker = target._flatpickr
  if (!picker || pending.value !== preInitValue) return
  if (pending.quickPickValue) setQuickPickDateOnPicker(picker, pending.quickPickValue, pending.bound)
  else picker.clear()
}
