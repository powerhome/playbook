import intlTelInput from 'intl-tel-input'

type ItiWithPromise = { promise?: Promise<unknown> } | null | undefined

// Google's phone-number library (~70 kB gzipped). Vite emits it as a lazy chunk,
// so only pages that render a Phone Number Input download it.
export const loadUtilsModule = () => import('intl-tel-input/utils')

export const utilsLoaded = (): boolean => Boolean(intlTelInput.utils)

// intl-tel-input waits for window "load" before fetching the utils passed in
// loadUtilsOnInit. Start the request as soon as an input initializes instead.
export const loadPhoneNumberUtils = (): Promise<unknown> | null =>
  intlTelInput.loadUtils(loadUtilsModule)?.catch((): false => false) ?? null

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
