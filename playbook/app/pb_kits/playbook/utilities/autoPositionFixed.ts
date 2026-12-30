import {
  autoUpdate,
  computePosition,
  flip,
  limitShift,
  offset,
  Placement,
  shift,
} from '@floating-ui/dom'

type AutoPositionFixedOptions = {
  placement: Placement,
  /** Gap in px between the reference and the floating element. */
  distance?: number,
}

// Popper rounded to device pixels, so do the same to keep text crisp and positions unchanged.
const roundByDPR = (value: number): number => {
  const dpr = window.devicePixelRatio || 1
  return Math.round(value * dpr) / dpr
}

// Pins the far edge when `fromEnd`, so an element that grows while open extends away from its reference right away.
// Otherwise it would move a frame later, after menus open inside it had already measured their position.
const translate = (start: number, size: number, fromEnd: boolean): string =>
  fromEnd ? `calc(-100% + ${roundByDPR(start + size)}px)` : `${roundByDPR(start)}px`

/**
 * Keeps a `position: fixed` element attached to its reference until the returned cleanup runs.
 * Used by the Rails Popover and Filter; matches the placement behavior and DOM output they had with Popper.
 */
export const autoPositionFixed = (
  reference: HTMLElement,
  floating: HTMLElement,
  { placement, distance = 0 }: AutoPositionFixedOptions,
): (() => void) => {
  let active = true

  const update = async () => {
    // Set before measuring: `left: auto` would limit the width to the space right of the element's static position.
    // `right`/`bottom` stop stylesheet rules from stretching or moving it.
    // Repeated on every update because a Turbo morph can strip inline styles while the element is open.
    Object.assign(floating.style, {
      position: 'fixed',
      top: '0px',
      right: 'auto',
      bottom: 'auto',
      left: '0px',
      margin: '0px',
    })

    const { x, y, placement: resolved, middlewareData } = await computePosition(reference, floating, {
      placement,
      strategy: 'fixed',
      middleware: [
        offset(distance),
        // When no side fits, keep the requested placement
        flip({ fallbackStrategy: 'initialPlacement' }),
        // Stay in view, but leave the screen with the reference instead of sticking to the edge
        shift({ limiter: limitShift() }),
        { name: 'size', fn: ({ rects }) => ({ data: rects.floating }) },
      ],
    })
    // computePosition is async, so the element may have closed in the meantime
    if (!active) return

    const { width, height } = middlewareData.size
    const [side, alignment] = resolved.split('-')
    const vertical = side === 'top' || side === 'bottom'
    const translateX = translate(x, width, side === 'left' || (vertical && alignment === 'end'))
    const translateY = translate(y, height, side === 'top' || (!vertical && alignment === 'end'))

    floating.style.transform = `translate3d(${translateX}, ${translateY}, 0px)`
    floating.setAttribute('data-popper-placement', resolved)
  }

  const stopAutoUpdate = autoUpdate(reference, floating, update)

  // autoUpdate doesn't cover the visual viewport (pinch-zoom, mobile keyboard)
  const viewport = window.visualViewport
  viewport?.addEventListener('scroll', update)
  viewport?.addEventListener('resize', update)

  return () => {
    active = false
    stopAutoUpdate()
    viewport?.removeEventListener('scroll', update)
    viewport?.removeEventListener('resize', update)
  }
}
