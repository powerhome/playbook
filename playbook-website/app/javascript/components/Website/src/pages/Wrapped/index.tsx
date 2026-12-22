import React, { useCallback, useEffect, useRef, useState } from "react"
import { Body, CircleIconButton, Flex, ProgressPills } from "playbook-ui"

import { SLIDES } from "./slides"
import "./styles.scss"

const LAST_SLIDE = SLIDES.length - 1
const INTERACTIVE = "a, button, input, label, select, textarea, [contenteditable], [data-stay]"

export default function Wrapped() {
  const [current, setCurrent] = useState(0)
  const pageRef = useRef<HTMLElement>(null)
  const { Content, dark, name, theme } = SLIDES[current]

  const goTo = useCallback((index: number) => {
    setCurrent(Math.min(Math.max(index, 0), LAST_SLIDE))
    pageRef.current?.scrollIntoView({ block: "start" })
  }, [])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement).closest("input, select, textarea, [contenteditable]")) return
      if (event.key === "ArrowRight") goTo(current + 1)
      if (event.key === "ArrowLeft") goTo(current - 1)
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [current, goTo])

  // Tap the left edge to go back and anywhere else to go on, like a phone story.
  const handleTap = (event: React.MouseEvent<HTMLElement>) => {
    if ((event.target as HTMLElement).closest(INTERACTIVE)) return
    const { left, width } = event.currentTarget.getBoundingClientRect()
    const tappedLeftEdge = event.clientX - left < width * 0.3
    goTo(current + (tappedLeftEdge ? -1 : 1))
  }

  return (
    <section
        aria-label={`Playbook Wrapped: ${name}`}
        className={`wrapped-page wrapped-page--${theme}`}
        onClick={handleTap}
        ref={pageRef}
    >
      <ProgressPills
          active={current + 1}
          className="wrapped-progress"
          fullWidthPill
          steps={SLIDES.length}
      />
      <div
          className="wrapped-slide"
          key={name}
      >
        <Content goTo={goTo} />
      </div>
      <Flex
          align="center"
          className="wrapped-nav"
          gap="xs"
          justify="end"
      >
        <Body
            dark={dark}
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
