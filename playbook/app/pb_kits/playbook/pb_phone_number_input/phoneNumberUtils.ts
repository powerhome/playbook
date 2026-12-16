import intlTelInput from 'intl-tel-input'

type ItiWithPromise = { promise?: Promise<unknown> } | null | undefined

// The latest utils download, whether we started it or intl-tel-input did
let latestLoad: Promise<unknown> | null = null

// Every download goes through the loader (ours, or intl-tel-input's own retry at window "load"):
// - intl-tel-input never clears its "started" flag after a failed load, which would leave inputs
//   created later waiting forever. Clear it so the next input retries.
// - Remember the download, so validation waits for a retry instead of a promise that already failed.
export const trackUtilsLoad = <T>(loader: () => Promise<T>) => (): Promise<T> => {
  const load = loader().catch((error: unknown) => {
    intlTelInput.startedLoadingUtilsScript = false
    throw error
  })
  latestLoad = load
  return load
}

// Google's phone-number library (~70 kB gzipped). Vite emits it as a lazy chunk,
// so only pages that render a Phone Number Input download it.
export const loadUtilsModule = trackUtilsLoad(() => import('intl-tel-input/utils'))

export const utilsLoaded = (): boolean => Boolean(intlTelInput.utils)

// Set as the input's custom validity while a blurred or submitted value waits for the utils,
// so a native form submit can't go through before the number has been checked.
export const UTILS_PENDING_MESSAGE = 'Validating phone number. Please try again.'

// intl-tel-input waits for window "load" before fetching the utils passed in
// loadUtilsOnInit. Start the request as soon as an input initializes instead.
export const loadPhoneNumberUtils = (): Promise<unknown> | null =>
  intlTelInput.loadUtils(loadUtilsModule)?.catch((): false => false) ?? null

// intl-tel-input rejects every instance's promise if the utils fail to load. Handle it so
// inputs nobody has validated yet don't raise unhandled rejections.
export const ignoreUtilsLoadFailure = (iti: ItiWithPromise): void => {
  iti?.promise?.catch((): undefined => undefined)
}

// With hiddenInputs, intl-tel-input fills {name}_full on submit from getNumber(), which can only
// format the number correctly once the utils load. Until then, stop a submit that has a number in
// the field instead of sending a wrong or empty value: show the pending message and retry the load
// in case it failed. Returns a function that removes the block.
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

  // Capture runs before intl-tel-input's own submit listener and the app's handlers
  form.addEventListener('submit', handleSubmit, true)
  return () => form.removeEventListener('submit', handleSubmit, true)
}

// Resolves true once the utils are available, false if the latest download failed.
// intl-tel-input sets the utils in its own handler for the download, which runs before this one.
export const whenUtilsReady = (iti: ItiWithPromise): Promise<boolean> => {
  if (utilsLoaded()) return Promise.resolve(true)
  const load = latestLoad ?? iti?.promise
  if (!load) return Promise.resolve(false)
  return load.then(utilsLoaded, (): false => false)
}

// intl-tel-input's strictMode keydown handler calls utils.getCoreNumber without
// checking that the utils loaded, so it throws for keys typed before they arrive.
// Until then, allow digits only and keep the library handler from running.
// Must be added before intlTelInput() so it runs first. Returns a cleanup function.
export const guardStrictModeUntilUtilsLoad = (
  input: HTMLInputElement,
  { plusOpensCountrySearch }: { plusOpensCountrySearch: boolean }
): (() => void) => {
  const handleKeydown = (event: KeyboardEvent) => {
    if (utilsLoaded()) {
      input.removeEventListener('keydown', handleKeydown)
      return
    }

    const { key } = event
    if (!key || key.length !== 1 || event.altKey || event.ctrlKey || event.metaKey) return
    // The library opens country search on "+" before touching the utils.
    if (key === '+' && plusOpensCountrySearch) return

    if (!/^[0-9]$/.test(key)) event.preventDefault()
    event.stopImmediatePropagation()
  }

  input.addEventListener('keydown', handleKeydown)
  return () => input.removeEventListener('keydown', handleKeydown)
}
