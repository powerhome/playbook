import React from "react"

import happyHolidaysHtml from "./happyholidays.html?raw"
import "./styles.scss"

// The page is a standalone document (global styles, window-level input and sizing),
// so it runs in an iframe to keep it isolated from the site's nav.
export default function HappyHolidays() {
  return (
    <iframe
        allowFullScreen
        className="happy-holidays-page"
        onLoad={(event) => event.currentTarget.contentWindow?.focus()}
        srcDoc={happyHolidaysHtml}
        title="Happy Holidays"
    />
  )
}
