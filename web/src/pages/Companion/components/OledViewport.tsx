/* SPDX-License-Identifier: GPL-3.0-only */
/**
 * Upper Neo-OLED telemetry viewport powered by whimsical OP-1 Persian vector art
 * (op1PersianArt.ts), smooth 24fps rAF animation honoring prefers-reduced-motion,
 * a TAPE ↗ shortcut pill, and 4 color-coded parameter columns aligned above K1–K4.
 */
import { useEffect, useRef } from 'react'

import type { Fm1PageSpec, Store } from '../lib/fm1Pages'
import { drawOp1Scene, type Op1Scene } from '../lib/op1PersianArt'
import { MAQAM_SCALES, NOTE_LABELS } from '../lib/scales'

export interface OledViewportProps {
  store: Store
  page: Fm1PageSpec
  onExpand: () => void
  onOpenTape: () => void
  compact?: boolean
}

const COL_VARS = [
  'var(--pb-k1)',
  'var(--pb-k2)',
  'var(--pb-k3)',
  'var(--pb-k4)',
] as const

function pickScene(
  page: Fm1PageSpec,
  isDrum: boolean,
  trackName: string,
): Op1Scene {
  const title = page.title.toUpperCase()
  if (title.includes('FILTER') || title.includes('INSERT')) return 'dome'
  if (
    title.includes('FX') ||
    title.includes('DELAY') ||
    title.includes('REVERB')
  ) {
    return 'fx'
  }
  if (title.includes('EDIT')) {
    if (isDrum || /TOMBAK|DAF|DRUM|PERC|DARBUKA|RIQ/i.test(trackName)) {
      return 'steps'
    }
    return 'inst'
  }
  if (
    title.includes('GLOBAL') ||
    title.includes('SYSTEM') ||
    title.includes('SAVE')
  ) {
    return 'sky'
  }
  if (page.viz === 'adsr') return 'adsr'
  if (page.viz === 'lfo') return 'lfo'
  if (page.viz === 'steps') return 'steps'
  if (page.viz === 'tracks') return 'tracks'
  if (page.viz === 'scale') return 'scale'
  return 'dome'
}

export function OledViewport({
  store,
  page,
  onExpand,
  onOpenTape,
  compact = false,
}: OledViewportProps) {
  const cvsRef = useRef<HTMLCanvasElement>(null)
  const storeRef = useRef(store)
  storeRef.current = store
  const t = store.selectedTrack
  const curScale = MAQAM_SCALES[t.scale] || MAQAM_SCALES[0]
  const scene = pickScene(page, t.isDrum, t.name)

  useEffect(() => {
    const cvs = cvsRef.current
    if (!cvs) return
    const ctx = cvs.getContext('2d')
    if (!ctx) return

    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let rafId = 0
    let lastDraw = 0
    let phase = 0

    const paint = (now: number): void => {
      const rect = cvs.getBoundingClientRect()
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const w = Math.max(180, Math.round(rect.width * dpr))
      const h = Math.max(80, Math.round(rect.height * dpr))
      if (cvs.width !== w || cvs.height !== h) {
        cvs.width = w
        cvs.height = h
      }
      if (!reduced && now - lastDraw >= 41) {
        phase += (now - (lastDraw || now)) / 1000
        lastDraw = now
      }
      drawOp1Scene(ctx, w, h, dpr, phase, scene, storeRef.current)
    }

    paint(performance.now())
    if (reduced) return

    const loop = (now: number): void => {
      if (now - lastDraw >= 41) {
        paint(now)
      }
      rafId = requestAnimationFrame(loop)
    }
    rafId = requestAnimationFrame(loop)
    return (): void => cancelAnimationFrame(rafId)
  }, [scene, store.palette])

  return (
    <section className={`neo-oled-screen ${compact ? 'is-compact' : ''}`}>
      <div className="neo-oled-head neo-mono">
        <span className="neo-oled-title">{page.title}</span>
        <span className="neo-oled-sub">
          {NOTE_LABELS[t.root]} {curScale.name}
        </span>
        <div className="neo-oled-actions">
          <button
            type="button"
            className="neo-pill is-tape"
            onClick={onOpenTape}
            aria-label="Open OP-1 4-track tape deck"
          >
            TAPE ↗
          </button>
          <button
            type="button"
            className="neo-pill"
            onClick={onExpand}
            aria-label="Expand all parameters and presets"
          >
            ALL ↗
          </button>
        </div>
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
