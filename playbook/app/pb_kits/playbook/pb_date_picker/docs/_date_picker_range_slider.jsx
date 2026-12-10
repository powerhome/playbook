import React, { useState } from 'react'

import Body from '../../pb_body/_body'
import Flex from '../../pb_flex/_flex'
import colors from '../../tokens/exports/_colors.module.scss'

const rangeSliderStyles = `
  .range_slider_example {
    height: 16px;
    position: relative;
    width: 100%;
  }
  .range_slider_example .range_slider_track {
    background-color: ${colors.slate};
    border-radius: 3px;
    height: 5px;
    left: 8px;
    margin-top: -2.5px;
    position: absolute;
    right: 8px;
    top: 50%;
  }
  .range_slider_example .range_slider_range {
    background-color: ${colors.primary};
    height: 100%;
    position: absolute;
  }
  .range_slider_example input[type="range"] {
    -webkit-appearance: none;
    appearance: none;
    background: none;
    height: 100%;
    left: 0;
    margin: 0;
    outline: none;
    pointer-events: none;
    position: absolute;
    top: 0;
    width: 100%;
  }
  .range_slider_example input[type="range"]::-webkit-slider-runnable-track {
    background: none;
  }
  .range_slider_example input[type="range"]::-moz-range-track {
    background: none;
  }
  .range_slider_example input[type="range"]::-webkit-slider-thumb {
    -webkit-appearance: none;
    background-color: ${colors.white};
    border: none;
    border-radius: 50%;
    box-shadow: 0 0 1px 1px ${colors.slate};
    cursor: pointer;
    height: 16px;
    pointer-events: all;
    width: 16px;
  }
  .range_slider_example input[type="range"]::-moz-range-thumb {
    background-color: ${colors.white};
    border: none;
    border-radius: 50%;
    box-shadow: 0 0 1px 1px ${colors.slate};
    cursor: pointer;
    height: 16px;
    pointer-events: all;
    width: 16px;
  }
  .range_slider_example input[type="range"]:focus-visible::-webkit-slider-thumb {
    box-shadow: 0 0 0 3px ${colors.primary};
  }
  .range_slider_example input[type="range"]:focus-visible::-moz-range-thumb {
    box-shadow: 0 0 0 3px ${colors.primary};
  }
`

const MIN = 0
const MAX = 1000

const DatePickerRangeSlider = () => {
  const [values, setValues] = useState({ minVal: MIN, maxVal: MAX })

  // Thumbs can touch but never cross
  const handleChange = (type) => (e) => {
    const value = Number(e.target.value)
    if (type === 'min') {
      setValues({ ...values, minVal: Math.min(value, values.maxVal) })
    } else {
      setValues({ ...values, maxVal: Math.max(value, values.minVal) })
    }
  }

  const minPercent = ((values.minVal - MIN) / (MAX - MIN)) * 100
  const maxPercent = ((values.maxVal - MIN) / (MAX - MIN)) * 100

  // When both thumbs overlap in the upper half, the min thumb must sit on top so it can still be dragged back
  const minThumbOnTop = values.minVal > (MIN + MAX) / 2

  return (
    <div>
      <style>{rangeSliderStyles}</style>
      <div className="range_slider_example">
        <div className="range_slider_track">
          <div
              className="range_slider_range"
              style={{ left: `${minPercent}%`, width: `${maxPercent - minPercent}%` }}
          />
        </div>
        <input
            aria-label="Minimum value"
            max={MAX}
            min={MIN}
            onChange={handleChange('min')}
            style={{ zIndex: minThumbOnTop ? 4 : 3 }}
            type="range"
            value={values.minVal}
        />
        <input
            aria-label="Maximum value"
            max={MAX}
            min={MIN}
            onChange={handleChange('max')}
            style={{ zIndex: 3 }}
            type="range"
            value={values.maxVal}
        />
      </div>
      <Flex
          justify="between"
          marginTop="sm"
      >
        <Body text={String(values.minVal)} />
        <Body text={String(values.maxVal)} />
      </Flex>
    </div>
  )
}

export default DatePickerRangeSlider
