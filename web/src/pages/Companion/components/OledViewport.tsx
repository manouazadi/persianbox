/* SPDX-License-Identifier: GPL-3.0-only */
/**
 * Upper Neo-OLED telemetry viewport with Persian Girih vector hairline grid,
 * live firmware-style graphs (scale/adsr/lfo/tracks/steps/spectrum), and
 * 4 color-coded parameter columns aligned directly above K1–K4.
 */
import { useEffect, useRef } from 'react'

import type { Fm1PageSpec, Store } from '../lib/fm1Pages'
import { MAQAM_SCALES, NOTE_LABELS, scaleDegrees } from '../lib/scales'

export interface OledViewportProps {
  store: Store
  page: Fm1PageSpec
  onExpand: () => void
  compact?: boolean
}

const COL_VARS = [
  'var(--pb-k1)',
  'var(--pb-k2)',
  'var(--pb-k3)',
  'var(--pb-k4)',
] as const

export function OledViewport({
  store,
  page,
  onExpand,
  compact = false,
}: OledViewportProps) {
  const cvsRef = useRef<HTMLCanvasElement>(null)
  const t = store.selectedTrack
  const curScale = MAQAM_SCALES[t.scale] || MAQAM_SCALES[0]

  useEffect(() => {
    const cvs = cvsRef.current
    if (!cvs) return
    const rect = cvs.getBoundingClientRect()
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const w = Math.max(180, Math.round(rect.width * dpr))
    const h = Math.max(80, Math.round(rect.height * dpr))
    if (cvs.width !== w || cvs.height !== h) {
      cvs.width = w
      cvs.height = h
    }
    const ctx = cvs.getContext('2d')
    if (!ctx) return

    const cs = getComputedStyle(document.documentElement)
    const k1 = cs.getPropertyValue('--pb-k1').trim() || '#14c8c8'
    const k2 = cs.getPropertyValue('--pb-k2').trim() || '#e84c6f'
    const k3 = cs.getPropertyValue('--pb-k3').trim() || '#f2b830'
    const k4 = cs.getPropertyValue('--pb-k4').trim() || '#22c984'

    ctx.clearRect(0, 0, w, h)

    /* Subtle geometric Persian lattice hairline grid */
    ctx.strokeStyle = 'rgba(255,255,255,0.055)'
    ctx.lineWidth = 1
    const step = 32 * dpr
    for (let x = 0; x < w; x += step) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, h)
      ctx.stroke()
    }
    for (let y = 0; y < h; y += step) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(w, y)
      ctx.stroke()
    }

    if (page.viz === 'scale') {
      const degs = scaleDegrees(t.scale, t.root, t.tmode)
      const padX = 24 * dpr
      const midY = h * 0.56
      /* Zero-cent baseline */
      ctx.strokeStyle = 'rgba(255,255,255,0.16)'
      ctx.beginPath()
      ctx.moveTo(padX, midY)
      ctx.lineTo(w - padX, midY)
      ctx.stroke()

      ctx.strokeStyle = k1
      ctx.lineWidth = 2.5 * dpr
      ctx.beginPath()
      degs.forEach((d, idx) => {
        const x = padX + (idx / Math.max(1, degs.length - 1)) * (w - padX * 2)
        const y = midY - (d.cents / 75) * (h * 0.3)
        if (idx === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      })
      ctx.stroke()

      ctx.font = `700 ${Math.round(10.5 * dpr)}px ui-monospace, monospace`
      ctx.textAlign = 'center'
      degs.forEach((d, idx) => {
        const x = padX + (idx / Math.max(1, degs.length - 1)) * (w - padX * 2)
        const y = midY - (d.cents / 75) * (h * 0.3)
        if (d.isShahid) {
          ctx.strokeStyle = k3
          ctx.lineWidth = 1.2 * dpr
          ctx.beginPath()
          ctx.moveTo(x, 12 * dpr)
          ctx.lineTo(x, h - 10 * dpr)
          ctx.stroke()
          ctx.fillStyle = k3
          ctx.fillText('SHĀHID', x, 19 * dpr)
        }
        ctx.fillStyle = d.isShahid ? k3 : d.cents < 0 ? k2 : k1
        ctx.beginPath()
        ctx.arc(x, y, (d.isShahid ? 5.5 : 4) * dpr, 0, Math.PI * 2)
        ctx.fill()

        ctx.fillStyle = '#e8f1ff'
        ctx.fillText(d.noteName, x, h - 12 * dpr)
        if (d.cents !== 0) {
          ctx.fillStyle = d.cents < 0 ? k2 : k4
          ctx.fillText(
            `${d.cents > 0 ? '+' : ''}${d.cents}¢`,
            x,
            y + (d.cents < 0 ? 15 * dpr : -9 * dpr),
          )
        }
      })
    } else if (page.viz === 'adsr') {
      const a = t.atk / 127
      const d = t.dec / 127
      const s = t.sus / 127
      const r = t.rel / 127
      const x0 = 18 * dpr
      const x1 = x0 + 18 * dpr + a * (w * 0.24)
      const x2 = x1 + 18 * dpr + d * (w * 0.24)
      const x3 = x2 + w * 0.16
      const x4 = Math.min(w - 18 * dpr, x3 + 18 * dpr + r * (w * 0.26))
      const yTop = 18 * dpr
      const yBot = h - 16 * dpr
      const ySus = yBot - s * (yBot - yTop)

      ctx.strokeStyle = k1
      ctx.lineWidth = 2.6 * dpr
      ctx.beginPath()
      ctx.moveTo(x0, yBot)
      ctx.lineTo(x1, yTop)
      ctx.lineTo(x2, ySus)
      ctx.lineTo(x3, ySus)
      ctx.lineTo(x4, yBot)
      ctx.stroke()
      ;[
        [x1, yTop, k1],
        [x2, ySus, k2],
        [x3, ySus, k3],
        [x4, yBot, k4],
      ].forEach(([px, py, c]) => {
        ctx.fillStyle = String(c)
        ctx.beginPath()
        ctx.arc(Number(px), Number(py), 4.5 * dpr, 0, Math.PI * 2)
        ctx.fill()
      })
    } else if (page.viz === 'lfo') {
      const cycles = 1 + (t.lrate / 127) * 5
      ctx.strokeStyle = k1
      ctx.lineWidth = 2.4 * dpr
      ctx.beginPath()
      for (let x = 14 * dpr; x < w - 14 * dpr; x += 2 * dpr) {
        const ph = ((x - 14 * dpr) / (w - 28 * dpr)) * Math.PI * 2 * cycles
        const y = h / 2 + Math.sin(ph) * (h * 0.34)
        if (x === 14 * dpr) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.stroke()
    } else if (page.viz === 'tracks') {
      const gap = 8 * dpr
      const bw = (w - 32 * dpr - gap * 7) / 8
      store.project.tracks.forEach((tr, idx) => {
        const x = 16 * dpr + idx * (bw + gap)
        const bh = Math.max(4 * dpr, (tr.level / 127) * (h - 38 * dpr))
        ctx.fillStyle = tr.mute
          ? '#1e2738'
          : idx === store.project.selectedTrack
            ? k1
            : k4
        ctx.fillRect(x, h - 22 * dpr - bh, bw, bh)
        ctx.fillStyle = idx === store.project.selectedTrack ? k3 : '#9bb0d0'
        ctx.font = `700 ${Math.round(9.5 * dpr)}px ui-monospace, monospace`
        ctx.textAlign = 'center'
        ctx.fillText(`T${idx + 1}`, x + bw / 2, h - 8 * dpr)
      })
    } else if (page.viz === 'steps') {
      const gap = 4 * dpr
      const bw = (w - 24 * dpr - gap * 15) / 16
      const playCur = store.playing ? store.playStep % Math.max(1, t.slen) : -1
      for (let i = 0; i < 16; i++) {
        const x = 12 * dpr + i * (bw + gap)
        const on = t.isDrum
          ? (t.dsteps[i]?.on ?? 0) !== 0
          : t.steps[i]?.time === 1
        ctx.fillStyle =
          playCur % 16 === i && playCur >= 0 ? k3 : on ? k1 : '#141d2e'
        ctx.fillRect(x, 22 * dpr, bw, h - 42 * dpr)
      }
    } else {
      /* Harmonic & filter curve */
      const tilt = t.tflt / 64 /* -1 LP .. +1 HP */
      ctx.strokeStyle = k1
      ctx.lineWidth = 2.4 * dpr
      ctx.beginPath()
      for (let i = 0; i <= 48; i++) {
        const f = i / 48
        const x = 14 * dpr + f * (w - 28 * dpr)
        const filtGain =
          tilt < 0
            ? Math.max(0.08, 1 - Math.max(0, f - (1 + tilt * 0.72)) * 2.2)
            : tilt > 0
              ? Math.max(0.08, 1 - Math.max(0, tilt * 0.68 - f) * 2.2)
              : 0.9
        const env =
          (0.35 + 0.65 * Math.abs(Math.sin(i * 0.52))) *
          (1 - f * 0.45) *
          filtGain
        const y = h - 14 * dpr - env * (h - 28 * dpr)
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.stroke()
    }
  }, [
    page.viz,
    store.palette,
    store.playing,
    store.playStep,
    store.project.selectedTrack,
    store.project.tracks,
    t,
  ])

  return (
    <section className={`neo-oled-screen ${compact ? 'is-compact' : ''}`}>
      <div className="neo-oled-head neo-mono">
        <span className="neo-oled-title">{page.title}</span>
        <span className="neo-oled-sub">
          {NOTE_LABELS[t.root]} {curScale.name}
        </span>
        <button
          type="button"
          className="neo-pill"
          onClick={onExpand}
          aria-label="Expand all parameters and presets"
        >
          ALL ↗
        </button>
      </div>

      <div className="neo-oled-canvas-wrap">
        <canvas ref={cvsRef} className="neo-oled-canvas" />
      </div>

      {!compact && (
        <div className="neo-oled-cols neo-mono">
          {page.knobs.map((k, idx) => (
            <div
              key={k.key}
              className="neo-oled-col"
              style={{ borderTopColor: COL_VARS[idx] }}
            >
              <span
                className="neo-oled-col-lbl"
                style={{ color: COL_VARS[idx] }}
              >
                K{idx + 1} {k.label(store)}
              </span>
              <strong className="neo-oled-col-val">
                {k.fmt(k.get(store), store)}
              </strong>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
