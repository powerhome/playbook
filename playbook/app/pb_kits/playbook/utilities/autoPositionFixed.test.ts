import { autoPositionFixed } from './autoPositionFixed'

const VIEWPORT = { width: 1000, height: 800 }

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

const define = (target: object, props: Record<string, unknown>) => {
  Object.entries(props).forEach(([key, value]) =>
    Object.defineProperty(target, key, { value, configurable: true }))
}

// jsdom has no layout, so give elements a size and place for floating-ui to read
const place = (element: HTMLElement, x: number, y: number, width: number, height: number) => {
  Object.assign(element.style, { width: `${width}px`, height: `${height}px` })
  define(element, { offsetWidth: width, offsetHeight: height })
  element.getBoundingClientRect = () => ({
    x, y, width, height, top: y, left: x, right: x + width, bottom: y + height, toJSON: () => ({}),
  })
}

describe('autoPositionFixed', () => {
  let reference: HTMLElement
  let floating: HTMLElement
  let viewport: EventTarget
  let cleanup: () => void
  const original = { dpr: window.devicePixelRatio, viewport: window.visualViewport }

  const open = async (options: Parameters<typeof autoPositionFixed>[2]) => {
    cleanup = autoPositionFixed(reference, floating, options)
    await flush()
  }

  beforeEach(() => {
    reference = document.createElement('button')
    floating = document.createElement('div')
    document.body.append(reference, floating)
    place(reference, 400, 300, 100, 40)
    place(floating, 0, 0, 200, 100)

    viewport = new EventTarget()
    define(window, { devicePixelRatio: 1, visualViewport: viewport })
    define(document.documentElement, { clientWidth: VIEWPORT.width, clientHeight: VIEWPORT.height })
    define(viewport, { ...VIEWPORT, offsetLeft: 0, offsetTop: 0 })
  })

  afterEach(() => {
    cleanup()
    document.body.innerHTML = ''
    define(window, { devicePixelRatio: original.dpr, visualViewport: original.viewport })
    Reflect.deleteProperty(document.documentElement, 'clientWidth')
    Reflect.deleteProperty(document.documentElement, 'clientHeight')
  })

  test('writes fixed positioning, no margin and the resolved placement', async () => {
    await open({ placement: 'bottom-start' })

    expect(floating.style.position).toBe('fixed')
    expect(floating.style.margin).toBe('0px')
    expect(floating.style.top).toBe('0px')
    expect(floating.style.left).toBe('0px')
    expect(floating.style.transform).toBe('translate3d(400px, 340px, 0px)')
    expect(floating.getAttribute('data-popper-placement')).toBe('bottom-start')
  })

  test('resets left before measuring, so the static position cannot narrow the element', () => {
    cleanup = autoPositionFixed(reference, floating, { placement: 'bottom' })

    expect(floating.style.left).toBe('0px')
  })

  test('adds the distance', async () => {
    await open({ placement: 'bottom-start', distance: 20 })

    expect(floating.style.transform).toBe('translate3d(400px, 360px, 0px)')
  })

  test('flips when the requested side has no room', async () => {
    place(reference, 400, 750, 100, 40)
    await open({ placement: 'bottom-start', distance: 20 })

    expect(floating.style.transform).toBe('translate3d(400px, calc(-100% + 730px), 0px)')
    expect(floating.getAttribute('data-popper-placement')).toBe('top-start')
  })

  // Percentages follow the element's own size, so growing pushes it away from the reference
  test.each([
    ['top', 'translate3d(350px, calc(-100% + 300px), 0px)'],
    ['left', 'translate3d(calc(-100% + 400px), 270px, 0px)'],
    ['bottom-end', 'translate3d(calc(-100% + 500px), 340px, 0px)'],
    ['right-end', 'translate3d(500px, calc(-100% + 340px), 0px)'],
  ] as const)('pins the edge nearest the reference for %s', async (placement, transform) => {
    await open({ placement })

    expect(floating.style.transform).toBe(transform)
  })

  test('keeps the requested side when neither fits', async () => {
    place(floating, 0, 0, 200, 700)
    await open({ placement: 'bottom-start' })

    expect(floating.getAttribute('data-popper-placement')).toBe('bottom-start')
  })

  test('shifts along the reference to stay in view', async () => {
    place(reference, 400, 10, 100, 40)
    await open({ placement: 'right' })

    expect(floating.style.transform).toBe('translate3d(500px, 0px, 0px)')
  })

  test('leaves the screen with its reference instead of sticking to the edge', async () => {
    place(reference, 400, -300, 100, 40)
    await open({ placement: 'right' })

    expect(floating.style.transform).toBe('translate3d(500px, -260px, 0px)')
  })

  test.each([
    [1, 'translate3d(400px, 341px, 0px)'],
    [2, 'translate3d(400.5px, 340.5px, 0px)'],
  ])('rounds to device pixels at a pixel ratio of %s', async (devicePixelRatio, transform) => {
    define(window, { devicePixelRatio })
    place(reference, 400.3, 300.6, 100, 40)
    await open({ placement: 'bottom-start' })

    expect(floating.style.transform).toBe(transform)
  })

  test.each(['scroll', 'resize'])('repositions on visual viewport %s until cleaned up', async (type) => {
    await open({ placement: 'bottom-start' })

    place(reference, 400, 200, 100, 40)
    viewport.dispatchEvent(new Event(type))
    await flush()
    expect(floating.style.transform).toBe('translate3d(400px, 240px, 0px)')

    cleanup()
    place(reference, 400, 100, 100, 40)
    viewport.dispatchEvent(new Event(type))
    window.dispatchEvent(new Event(type))
    await flush()
    expect(floating.style.transform).toBe('translate3d(400px, 240px, 0px)')
  })

  test('restores inline styles stripped while open, as a Turbo morph does', async () => {
    await open({ placement: 'bottom-start' })
    const styles = floating.style.cssText

    floating.style.cssText = 'width: 200px; height: 100px;'
    viewport.dispatchEvent(new Event('scroll'))
    await flush()

    expect(floating.style.cssText).toBe(styles)
  })

  test('ignores a position that resolves after cleanup', async () => {
    cleanup = autoPositionFixed(reference, floating, { placement: 'bottom-start' })
    cleanup()
    await flush()

    expect(floating.style.transform).toBe('')
  })
})
