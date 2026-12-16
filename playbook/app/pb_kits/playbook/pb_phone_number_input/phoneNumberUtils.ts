import intlTelInput from 'intl-tel-input'

type ItiWithPromise = { promise?: Promise<unknown> } | null | undefined

type ItiWithNumber = {
  getNumber?: (format?: number) => string,
  getSelectedCountryData: () => { dialCode?: string },
}

// intl-tel-input never clears its "started" flag after a failed load, which would leave inputs
// created later waiting forever. Every load goes through the loader (ours, or intl-tel-input's
// own retry at window "load"), so clear the flag there and let the next input retry.
export const resetFlagOnLoadFailure = <T>(loader: () => Promise<T>) => (): Promise<T> =>
  loader().catch((error: unknown) => {
    intlTelInput.startedLoadingUtilsScript = false
    throw error
  })

// Google's phone-number library (~70 kB gzipped). Vite emits it as a lazy chunk,
// so only pages that render a Phone Number Input download it.
export const loadUtilsModule = resetFlagOnLoadFailure(() => import('intl-tel-input/utils'))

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

// With hiddenInputs, intl-tel-input fills {name}_full from getNumber() on submit, which returns ""
// without the utils. Until they load, return "+", the dial code and the digits instead. This isn't
// normalized like the utils' version (a national trunk prefix such as UK's leading 0 is kept), but
// it doesn't lose the number.
export const fillNumberUntilUtilsLoad = (iti: ItiWithNumber, input: HTMLInputElement): void => {
  const getNumber = iti.getNumber?.bind(iti)
  if (!getNumber) return

  iti.getNumber = (format?: number) => {
    if (utilsLoaded()) return getNumber(format)

    const value = input.value.trim()
    const digits = value.replace(/\D/g, '')
    if (!digits) return ''
    const { dialCode } = iti.getSelectedCountryData()
    if (value.startsWith('+') || !dialCode) return `+${digits}`
    return `+${dialCode}${digits}`
  }
}

// Resolves true once the utils are available to this instance, false if they failed to load.
export const whenUtilsReady = (iti: ItiWithPromise): Promise<boolean> => {
  if (utilsLoaded() || !iti?.promise) return Promise.resolve(utilsLoaded())
  return iti.promise.then(utilsLoaded, (): false => false)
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
