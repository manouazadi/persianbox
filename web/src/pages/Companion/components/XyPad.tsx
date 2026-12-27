/* SPDX-License-Identifier: GPL-3.0-only */
/**
 * Landscape Performance Mode vector XY Expression Pad:
 * X axis → Track Filter (P.TFLT, -64..+63)
 * Y axis → Microtonal Koron/Sori Inflection (ED_INFLECT, -64..+63¢)
 */
import { useRef } from 'react'

import { triggerHaptic, type Store } from '../lib/fm1Pages'
import { P } from '../lib/types'

export function XyPad({ store }: { store: Store }) {
  const t = store.selectedTrack
  const padRef = useRef<HTMLDivElement>(null)
  const downRef = useRef(false)

  const xPct = ((t.tflt + 64) / 127) * 100
  const yPct = (1 - (t.inflect + 64) / 127) * 100

  const applyPointer = (e: React.PointerEvent<HTMLDivElement>): void => {
    const el = padRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const fx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))
    const fy = Math.max(0, Math.min(1, 1 - (e.clientY - r.top) / r.height))
    const flt = Math.round(-64 + fx * 127)
    const cents = Math.round(-64 + fy * 127)
    store.updateTrack(t.id, (x) => ({ ...x, tflt: flt }), [P.TFLT, flt])
    store.setInflect(t.id, cents)
  }

  return (
    <div className="neo-xy-wrap">
      <div className="neo-xy-head neo-mono">
        <span>X: FLT {t.tflt}</span>
        <span style={{ color: 'var(--pb-k3)' }}>
          Y: {t.inflect > 0 ? `+${t.inflect}` : t.inflect}¢
        </span>
      </div>

      <div
        ref={padRef}
        className="neo-xy-pad"
        onPointerDown={(e) => {
          downRef.current = true
          triggerHaptic(4)
          e.currentTarget.setPointerCapture(e.pointerId)
          applyPointer(e)
        }}
        onPointerMove={(e) => {
          if (downRef.current) applyPointer(e)
        }}
        onPointerUp={() => {
          downRef.current = false
        }}
        onPointerCancel={() => {
          downRef.current = false
        }}
      >
        <div
          className="neo-xy-cross-x"
          style={{ top: `${yPct}%` }}
          aria-hidden="true"
        />
        <div
          className="neo-xy-cross-y"
          style={{ left: `${xPct}%` }}
          aria-hidden="true"
        />
        <div
          className="neo-xy-dot"
          style={{ left: `${xPct}%`, top: `${yPct}%` }}
          aria-hidden="true"
        />
      </div>

      <div className="neo-inflect-row neo-mono">
        <button
          type="button"
          className={`neo-inf-btn is-sm ${t.inflect <= -40 ? 'is-on' : ''}`}
          onPointerDown={() => store.setInflect(t.id, -50)}
          onPointerUp={() => store.setInflect(t.id, 0)}
        >
          −50¢
        </button>
        <button
          type="button"
          className={`neo-inf-btn is-sm ${t.inflect >= 40 ? 'is-on' : ''}`}
          onPointerDown={() => store.setInflect(t.id, 50)}
          onPointerUp={() => store.setInflect(t.id, 0)}
        >
          +50¢
        </button>
        <button
          type="button"
          className={`neo-inf-btn is-sm is-dem ${t.dem ? 'is-on' : ''}`}
          onClick={() => store.setInflect(t.id, t.inflect, !t.dem)}
        >
          {t.dem ? 'DEM ●' : 'DEM ○'}
        </button>
      </div>
    </div>
  )
}
