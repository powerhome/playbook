import React, { useState } from 'react'

import DatePicker from '../_date_picker'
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

// The slider works in whole days (UTC) so every step lands on a calendar date
const MS_PER_DAY = 86400000
const dateStringToDay = (dateString) => Date.parse(dateString) / MS_PER_DAY
const dayToDateString = (day) => new Date(day * MS_PER_DAY).toISOString().slice(0, 10)
const getTodayAsDay = () => dateStringToDay(new Date().toLocaleDateString('en-CA'))
const MIN_DAY = dateStringToDay('2011-01-01')

const DatePickerRangeSliderDatePickers = () => {
  const maxDay = getTodayAsDay()
  const [values, setValues] = useState({ minVal: MIN_DAY, maxVal: maxDay })

  // Thumbs can touch but never cross
  const handleSliderChange = (type) => (e) => {
    const day = Number(e.target.value)
    if (type === 'min') {
      setValues({ ...values, minVal: Math.min(day, values.maxVal) })
    } else {
      setValues({ ...values, maxVal: Math.max(day, values.minVal) })
    }
  }

  // The pickers' min/max dates already keep the range valid; ignore a cleared picker
  const handleDateChange = (type) => (dateStr) => {
    if (!dateStr) return
    const key = type === 'min' ? 'minVal' : 'maxVal'
    const day = dateStringToDay(dateStr)
    setValues((current) => (current[key] === day ? current : { ...current, [key]: day }))
  }

  const minPercent = ((values.minVal - MIN_DAY) / (maxDay - MIN_DAY)) * 100
  const maxPercent = ((values.maxVal - MIN_DAY) / (maxDay - MIN_DAY)) * 100

  // When both thumbs overlap in the upper half, the min thumb must sit on top so it can still be dragged back
  const minThumbOnTop = values.minVal > (MIN_DAY + maxDay) / 2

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
            aria-label="Start date"
            max={maxDay}
            min={MIN_DAY}
            onChange={handleSliderChange('min')}
            style={{ zIndex: minThumbOnTop ? 4 : 3 }}
            type="range"
            value={values.minVal}
        />
        <input
            aria-label="End date"
            max={maxDay}
            min={MIN_DAY}
            onChange={handleSliderChange('max')}
            style={{ zIndex: 3 }}
            type="range"
            value={values.maxVal}
        />
      </div>
      <Flex
          gap="sm"
          marginTop="md"
      >
        <DatePicker
            defaultDate={dayToDateString(values.minVal)}
            format="Y-m-d"
            label="Start Date"
            maxDate={dayToDateString(values.maxVal)}
            minDate={dayToDateString(MIN_DAY)}
            onChange={handleDateChange('min')}
            pickerId="date-picker-range-slider-min"
        />
        <DatePicker
            defaultDate={dayToDateString(values.maxVal)}
            format="Y-m-d"
            label="End Date"
            maxDate={dayToDateString(maxDay)}
            minDate={dayToDateString(values.minVal)}
            onChange={handleDateChange('max')}
            pickerId="date-picker-range-slider-max"
        />
      </Flex>
    </div>
  )
}

export default DatePickerRangeSliderDatePickers
