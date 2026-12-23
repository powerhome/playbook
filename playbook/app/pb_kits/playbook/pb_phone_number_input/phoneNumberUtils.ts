type PhoneUtils = typeof import('./phoneNumbers')

type PhoneUtilsState = {
  // The loaded module, or null until it arrives
  current: PhoneUtils | null,
  load: () => Promise<PhoneUtils>,
  // Runs as soon as the module arrives, before anything waiting on whenUtilsReady
  onLoad: () => void,
  pending: Promise<void> | null,
}

// The phone-number rules and metadata (~25 kB gzipped). Vite emits them as a lazy chunk,
// so only pages that render a Phone Number Input download them.
export const phoneUtils: PhoneUtilsState = {
  current: null,
  load: () => import('./phoneNumbers'),
  onLoad: () => undefined,
  pending: null,
}

export const utilsLoaded = (): boolean => Boolean(phoneUtils.current)

// Set as the input's custom validity while a blurred or submitted value waits for the utils,
// so a native form submit can't go through before the number has been checked.
export const UTILS_PENDING_MESSAGE = 'Validating phone number. Please try again.'

// Starts the download unless it's done or under way. A failed one is forgotten, so the next call retries.
export const loadPhoneNumberUtils = (): void => {
  if (phoneUtils.current || phoneUtils.pending) return

  phoneUtils.pending = phoneUtils.load()
    .then((utils) => {
      phoneUtils.current = utils
      phoneUtils.onLoad()
    })
    .catch(() => undefined)
    .then(() => { phoneUtils.pending = null })
}

// With hiddenInputs, {name}_full is filled in on submit, which can only format the number correctly
// once the utils load. Until then, stop a submit that has a number in the field instead of sending
// a wrong or empty value: show the pending message and retry the load in case it failed.
// Returns a function that removes the block.
export const blockSubmitUntilUtilsLoad = (input: HTMLInputElement): (() => void) => {
  const form = input.form
  if (!form) return () => undefined

  const handleSubmit = (event: Event) => {
    if (utilsLoaded() || input.value.trim() === '') return

    event.preventDefault()
    event.stopImmediatePropagation()
    loadPhoneNumberUtils()
    // Keep an error the field already shows; the kit's validation replaces the pending message
    if (input.validity.valid) input.setCustomValidity(UTILS_PENDING_MESSAGE)
    input.reportValidity()
  }

  // Capture runs before the listener that fills the hidden inputs and the app's handlers
  form.addEventListener('submit', handleSubmit, true)
  return () => form.removeEventListener('submit', handleSubmit, true)
}

// Resolves true once the utils are available, false if the download failed. Retries an earlier failure.
export const whenUtilsReady = (): Promise<boolean> => {
  loadPhoneNumberUtils()
  return (phoneUtils.pending || Promise.resolve()).then(utilsLoaded)
}
