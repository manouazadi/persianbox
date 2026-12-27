/* SPDX-License-Identifier: GPL-3.0-only */
/** Accessible native range slider with progressive fill CSS variable. */
import type { CSSProperties } from 'react'

export interface SliderProps {
  label: string
  value: number
  min: number
  max: number
  step?: number
  display?: string
  onChange: (value: number) => void
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  display,
  onChange,
}: SliderProps) {
  const pct =
    max > min
      ? Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100))
      : 0
  return (
    <label className="pb-slider-wrap">
      <div className="pb-slider-head">
        <span>{label}</span>
        <span className="pb-slider-val">{display ?? String(value)}</span>
      </div>
      <input
        className="pb-range"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ '--slider-progress': `${pct}%` } as CSSProperties}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  )
}
