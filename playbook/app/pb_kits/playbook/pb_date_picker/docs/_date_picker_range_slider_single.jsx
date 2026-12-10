import React, { useState } from 'react'

import Body from '../../pb_body/_body'
import Caption from '../../pb_caption/_caption'
import colors from '../../tokens/exports/_colors.module.scss'

const singleSliderStyles = `
  .single_slider_example {
    padding: 0 8px;
    position: relative;
    width: 100%;
  }
  .single_slider_example .single_slider_inner {
    position: relative;
  }
  .single_slider_example .single_slider_value {
    background-color: ${colors.primary};
    border-radius: 4px;
    color: ${colors.white};
    font-size: 12px;
    font-weight: 600;
    padding: 2px 8px;
    position: absolute;
    top: -32px;
    transform: translateX(-50%);
    white-space: nowrap;
  }
  .single_slider_example .single_slider_track {
    background-color: ${colors.slate};
    border-radius: 3px;
    height: 5px;
    left: 0;
    margin-top: -2.5px;
    position: absolute;
    right: 0;
    top: 50%;
  }
  .single_slider_example .single_slider_fill {
    background-color: ${colors.primary};
    border-radius: 3px;
    height: 100%;
  }
  .single_slider_example .single_slider_tick {
    background-color: ${colors.slate};
    border-radius: 50%;
    height: 9px;
    margin: -2px 0 0 -4.5px;
    position: absolute;
    top: 0;
    width: 9px;
  }
  .single_slider_example .single_slider_tick.passed {
    background-color: ${colors.primary};
  }
  .single_slider_example input[type="range"] {
    -webkit-appearance: none;
    appearance: none;
    background: none;
    display: block;
    height: 16px;
    margin: 0 -8px;
    outline: none;
    position: relative;
    width: calc(100% + 16px);
  }
  .single_slider_example input[type="range"]::-webkit-slider-runnable-track {
    background: none;
  }
  .single_slider_example input[type="range"]::-moz-range-track {
    background: none;
  }
  .single_slider_example input[type="range"]::-webkit-slider-thumb {
    -webkit-appearance: none;
    background-color: ${colors.white};
    border: none;
    border-radius: 50%;
    box-shadow: 0 0 1px 1px ${colors.slate};
    cursor: pointer;
    height: 16px;
    width: 16px;
  }
  .single_slider_example input[type="range"]::-moz-range-thumb {
    background-color: ${colors.white};
    border: none;
    border-radius: 50%;
    box-shadow: 0 0 1px 1px ${colors.slate};
    cursor: pointer;
    height: 16px;
    width: 16px;
  }
  .single_slider_example input[type="range"]:focus-visible::-webkit-slider-thumb {
    box-shadow: 0 0 0 3px ${colors.primary};
  }
  .single_slider_example input[type="range"]:focus-visible::-moz-range-thumb {
    box-shadow: 0 0 0 3px ${colors.primary};
  }
  .single_slider_example .single_slider_labels {
    height: 20px;
    margin-top: 12px;
    position: relative;
  }
  .single_slider_example .single_slider_label {
    position: absolute;
    transform: translateX(-50%);
  }
`

const MIN = 10
const MAX = 30
const STEP = 5
const POINTS = Array.from({ length: (MAX - MIN) / STEP + 1 }, (_, i) => MIN + i * STEP)

const getPercent = (value) => ((value - MIN) / (MAX - MIN)) * 100

const DatePickerRangeSliderSingle = () => {
  const [years, setYears] = useState(30)

  return (
    <div>
      <style>{singleSliderStyles}</style>
      <Caption
          color="lighter"
          marginBottom="xl"
          text="Loan Term"
      />
      <div className="single_slider_example">
        <div className="single_slider_inner">
          <div
              className="single_slider_value"
              style={{ left: `${getPercent(years)}%` }}
          >
            {`${years} years`}
          </div>
          <div className="single_slider_track">
            <div
                className="single_slider_fill"
                style={{ width: `${getPercent(years)}%` }}
            />
            {POINTS.map((point) => (
              <span
                  className={`single_slider_tick${point <= years ? ' passed' : ''}`}
                  key={point}
                  style={{ left: `${getPercent(point)}%` }}
              />
            ))}
          </div>
          <input
              aria-label="Loan term in years"
              aria-valuetext={`${years} years`}
              max={MAX}
              min={MIN}
              onChange={(e) => setYears(Number(e.target.value))}
              step={STEP}
              type="range"
              value={years}
          />
        </div>
        <div className="single_slider_labels">
          {POINTS.map((point) => (
            <span
                className="single_slider_label"
                key={point}
                style={{ left: `${getPercent(point)}%` }}
            >
              <Body
                  color={point === years ? 'default' : 'light'}
                  text={String(point)}
              />
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

export default DatePickerRangeSliderSingle
