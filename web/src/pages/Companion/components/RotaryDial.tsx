/* SPDX-License-Identifier: GPL-3.0-only */
/**
 * Flat pure-SVG 270° Neo-OLED rotary arc encoder (K1–K4).
 * Vertical drag adjusts value; S-Pen or horizontal drag offset > 24px enables
 * Fine Precision Mode (3.5× finer steps). Double-tap resets to default.
 */
import { useRef, useState } from 'react'

import { triggerHaptic } from '../lib/fm1Pages'

export interface RotaryDialProps {
  index: number /* 0..3 -> K1..K4 */
  label: string
  value: number
  min: number
  max: number
  defaultVal: number
  display: string
  compact?: boolean
  onChange: (value: number) => void
}

function arcPath(
  cx: number,
  cy: number,
  r: number,
  a0: number,
  a1: number,
): string {
  const rad = (d: number): number => (d * Math.PI) / 180
  const x0 = cx + r * Math.cos(rad(a0))
  const y0 = cy + r * Math.sin(rad(a0))
  const x1 = cx + r * Math.cos(rad(a1))
  const y1 = cy + r * Math.sin(rad(a1))
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`
}

const COLORS = [
  'var(--pb-k1)',
  'var(--pb-k2)',
  'var(--pb-k3)',
  'var(--pb-k4)',
] as const

export function RotaryDial({
  index,
  label,
  value,
  min,
  max,
  defaultVal,
  display,
  compact = false,
  onChange,
}: RotaryDialProps) {
  const [fine, setFine] = useState(false)
  const dragRef = useRef<{
    active: boolean
    y0: number
    x0: number
    v0: number
    lastSent: number
  }>({ active: false, y0: 0, x0: 0, v0: value, lastSent: value })

  const color = COLORS[index % 4]
  const span = Math.max(1, max - min)
  const norm = Math.max(0, Math.min(1, (value - min) / span))
  const a0 = 135
  const aEnd = a0 + 270 * norm
  const sz = compact ? 62 : 76
  const r = compact ? 24 : 29
  const cx = sz / 2
  const cy = sz / 2
  const rad = (aEnd * Math.PI) / 180
  const dotX = cx + r * Math.cos(rad)
  const dotY = cy + r * Math.sin(rad)

  const commitValue = (next: number): void => {
    const clamped = Math.max(min, Math.min(max, Math.round(next)))
    if (clamped !== dragRef.current.lastSent) {
      dragRef.current.lastSent = clamped
      triggerHaptic(4)
      onChange(clamped)
    }
  }

  return (
    <div
      className={`neo-dial ${fine ? 'is-fine' : ''}`}
      role="slider"
      tabIndex={0}
      aria-label={`K${index + 1} ${label}`}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={display}
      title="Drag up/down (sideways or S-Pen for Fine ±1), double-tap reset"
      onPointerDown={(e) => {
        dragRef.current = {
          active: true,
          y0: e.clientY,
          x0: e.clientX,
          v0: value,
          lastSent: value,
        }
        setFine(e.pointerType === 'pen')
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        if (!dragRef.current.active) return
        const isFine =
          e.pointerType === 'pen' ||
          Math.abs(e.clientX - dragRef.current.x0) > 24
        if (isFine !== fine) setFine(isFine)
        const sens = isFine ? 420 : 120
        const delta = ((dragRef.current.y0 - e.clientY) / sens) * span
        commitValue(dragRef.current.v0 + delta)
      }}
      onPointerUp={() => {
        dragRef.current.active = false
        setFine(false)
      }}
      onPointerCancel={() => {
        dragRef.current.active = false
        setFine(false)
      }}
      onDoubleClick={() => {
        triggerHaptic(6)
        onChange(Math.max(min, Math.min(max, defaultVal)))
      }}
      onKeyDown={(e) => {
        const step = e.shiftKey ? 1 : Math.max(1, Math.round(span / 32))
        if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
          e.preventDefault()
          onChange(Math.min(max, value + step))
        } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
          e.preventDefault()
          onChange(Math.max(min, value - step))
        }
      }}
    >
      <svg
        width={sz}
        height={sz}
        viewBox={`0 0 ${sz} ${sz}`}
        className="neo-dial-svg"
        aria-hidden="true"
      >
        <path
          d={arcPath(cx, cy, r, 135, 405)}
          fill="none"
          stroke="var(--pb-border)"
          strokeWidth={compact ? 3.5 : 4}
          strokeLinecap="round"
        />
        {norm > 0.004 && (
          <path
            d={arcPath(cx, cy, r, a0, aEnd)}
            fill="none"
            stroke={color}
            strokeWidth={compact ? 4 : 4.5}
            strokeLinecap="round"
          />
        )}
        <circle cx={dotX} cy={dotY} r={compact ? 3.5 : 4} fill={color} />
        <text
          x={cx}
          y={cy + 4}
          textAnchor="middle"
          fill="#ffffff"
          className="neo-mono"
          fontSize={compact ? 11 : 12}
          fontWeight={700}
        >
          {display}
        </text>
      </svg>
      <div className="neo-dial-label neo-mono">
        <span style={{ color }}>K{index + 1}</span> {label}
      </div>
    </div>
  )
}
