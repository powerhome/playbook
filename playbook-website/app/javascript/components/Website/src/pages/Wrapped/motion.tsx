import React, { useEffect, useState } from "react"

const COUNT_DURATION = 1100
const CONFETTI_COLORS = ["#f9bb00", "#0cd2e5", "#ffffff", "#ea599f", "#14d595", "#ff7034"]
const CONFETTI_PIECES = Array.from({ length: 70 }, (_, index) => index)

const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches

const easeOut = (progress: number) => 1 - Math.pow(1 - progress, 4)

// Counts up once when it appears; later changes to `value` show immediately.
export const useCountUp = (value: number) => {
  const [progress, setProgress] = useState(() => (prefersReducedMotion() ? 1 : 0))

  useEffect(() => {
    if (prefersReducedMotion()) return

    const startedAt = performance.now()
    let frame = requestAnimationFrame(function tick(now) {
      const elapsed = Math.min(Math.max(now - startedAt, 0) / COUNT_DURATION, 1)
      setProgress(elapsed)
      if (elapsed < 1) frame = requestAnimationFrame(tick)
    })

    return () => cancelAnimationFrame(frame)
  }, [])

  return Math.round(value * easeOut(progress))
}

export const Confetti = () => (
  <div
      aria-hidden="true"
      className="wrapped-confetti"
  >
    {CONFETTI_PIECES.map((piece) => (
      <i
          key={piece}
          style={{
            "--delay": `${(piece * 37) % 900}ms`,
            "--drift": `${((piece * 53) % 240) - 120}px`,
            "--fall": `${2200 + ((piece * 71) % 1800)}ms`,
            background: CONFETTI_COLORS[piece % CONFETTI_COLORS.length],
            left: `${(piece * 61) % 100}%`,
          } as React.CSSProperties}
      />
    ))}
  </div>
)
