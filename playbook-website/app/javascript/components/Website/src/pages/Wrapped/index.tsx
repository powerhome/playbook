import React, { useCallback, useEffect, useRef, useState } from "react"
import { Body, CircleIconButton, Flex, ProgressPills } from "playbook-ui"

import { SLIDES } from "./slides"
import "./styles.scss"

const LAST_SLIDE = SLIDES.length - 1
const INTERACTIVE = "a, button, input, label, select, textarea, [contenteditable], [data-stay]"
const BOTTOM_RIGHT = { x: "100%", y: "100%" }
const BOTTOM_LEFT = { x: "0%", y: "100%" }

export default function Wrapped() {
  const [{ current, previous }, setPosition] = useState({ current: 0, previous: 0 })
  // Where the next slide's color starts spreading from.
  const wipeOrigin = useRef(BOTTOM_RIGHT)
  const { Content, dark, name, theme } = SLIDES[current]

  const goTo = useCallback((index: number) => {
    const next = Math.min(Math.max(index, 0), LAST_SLIDE)
    setPosition((position) => (
      next === position.current ? position : { current: next, previous: position.current }
    ))
  }, [])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement).closest("input, select, textarea, [contenteditable]")) return
      if (event.key === "ArrowRight") {
        wipeOrigin.current = BOTTOM_RIGHT
        goTo(current + 1)
      }
      if (event.key === "ArrowLeft") {
        wipeOrigin.current = BOTTOM_LEFT
        goTo(current - 1)
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [current, goTo])

  const handlePointerDown = (event: React.PointerEvent<HTMLElement>) => {
    wipeOrigin.current = { x: `${event.clientX}px`, y: `${event.clientY}px` }
  }

  // Tap the left edge to go back and anywhere else to go on, like a phone story.
  const handleTap = (event: React.MouseEvent<HTMLElement>) => {
    if ((event.target as HTMLElement).closest(INTERACTIVE)) return
    const tappedLeftEdge = event.clientX < window.innerWidth * 0.3
    goTo(current + (tappedLeftEdge ? -1 : 1))
  }

  const wipeStyle = {
    "--wipe-x": wipeOrigin.current.x,
    "--wipe-y": wipeOrigin.current.y,
  } as React.CSSProperties
  const direction = current < previous ? "back" : "forward"

  return (
    <section
        aria-label={`Playbook Wrapped: ${name}`}
        className={`wrapped-page wrapped-theme--${SLIDES[previous].theme} ${dark ? "" : "wrapped-page--light"}`}
        onClick={handleTap}
        onPointerDownCapture={handlePointerDown}
    >
      <div
          className={`wrapped-stage wrapped-stage--${direction} wrapped-theme--${theme}`}
          key={name}
          style={wipeStyle}
      >
        <div className="wrapped-slide">
          <Content goTo={goTo} />
        </div>
      </div>
      <Flex
          align="center"
          className="wrapped-header"
          gap="sm"
      >
        <ProgressPills
            active={current + 1}
            className="wrapped-progress"
            fullWidthPill
            steps={SLIDES.length}
        />
        <CircleIconButton
            aria={{ label: "Exit to Playbook" }}
            icon="times"
            link="/"
            variant="secondary"
        />
      </Flex>
      <Flex
          align="center"
          className="wrapped-nav"
          gap="xs"
      >
        <Body
            dark
            text={`${current + 1} of ${SLIDES.length}`}
        />
        <CircleIconButton
            aria={{ label: "Previous card" }}
            disabled={current === 0}
            icon="chevron-left"
            onClick={() => goTo(current - 1)}
            variant="secondary"
        />
        <CircleIconButton
            aria={{ label: "Next card" }}
            disabled={current === LAST_SLIDE}
            icon="chevron-right"
            onClick={() => goTo(current + 1)}
            variant="secondary"
        />
      </Flex>
    </section>
  )
}
