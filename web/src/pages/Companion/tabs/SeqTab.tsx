/* SPDX-License-Identifier: GPL-3.0-only */
/**
 * Seq Tab:
 * - Notes / Drums: scale-aware 1–64 step piano roll or 16-lane drum grid
 * - Automate: touch-draw smooth LOCK_SLIDE curve canvas, N/32 budget, presets, micro-timing & fill
 * - Tools: transpose, shift, reverse, double/halve, copy bar, humanize, Usul grooves, Euclidean generator
 */
import { useEffect, useMemo, useRef, useState } from 'react'

import { Slider } from '../components/Slider'
import { audioPreview } from '../lib/audioPreview'
import { DRUM_LANE_NAMES, USUL_GROOVES } from '../lib/presetsLibrary'
import { MAQAM_SCALES, midiNoteLabel } from '../lib/scales'
import {
  applyUsulGroove,
  copyBar,
  generateAutomationPreset,
  generateEuclidean,
  humanizeTrack,
  quantizeAutomationCurve,
  resizeSteps,
  reverseSteps,
  shiftSteps,
  transposeTrack,
} from '../lib/seqTools'
import type { useCompanionStore } from '../lib/store'
import { MAX_LOCKS, NSTEP, P } from '../lib/types'

type Store = ReturnType<typeof useCompanionStore>
type SeqMode = 'notes' | 'auto' | 'tools'

const LOCK_PARAMS: { id: number; name: string; min: number; max: number }[] = [
  { id: P.TFLT, name: 'Filter', min: -64, max: 63 },
  { id: P.LEVEL, name: 'Level', min: 0, max: 127 },
  { id: P.PAN, name: 'Pan', min: -64, max: 63 },
  { id: P.REV, name: 'Reverb', min: 0, max: 127 },
  { id: P.DLY, name: 'Delay', min: 0, max: 127 },
  { id: P.DIST, name: 'Drive', min: 0, max: 127 },
]

export function SeqTab({ store }: { store: Store }) {
  const t = store.selectedTrack
  const [mode, setMode] = useState<SeqMode>('notes')
  const [bar, setBar] = useState(0)
  const [autoParam, setAutoParam] = useState<number>(P.TFLT)
  const [slideOn, setSlideOn] = useState(true)
  const [eucPulses, setEucPulses] = useState(5)
  const [eucSteps, setEucSteps] = useState(16)
  const [eucRot, setEucRot] = useState(0)
  const [eucLane, setEucLane] = useState(0)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawingRef = useRef(false)
  const curveDraftRef = useRef<(number | null)[]>(
    new Array<number | null>(NSTEP).fill(null),
  )

  const curParamMeta =
    LOCK_PARAMS.find((p) => p.id === autoParam) || LOCK_PARAMS[0]

  const scaleRows = useMemo(() => {
    const sc = MAQAM_SCALES[t.scale] || MAQAM_SCALES[0]
    const rows: number[] = []
    for (let m = 79; m >= 48; m--) {
      const pc = (m + 120 - t.root) % 12
      if ((sc.mask >> pc) & 1) rows.push(m)
    }
    return rows.slice(0, 14)
  }, [t.scale, t.root])

  const barStart = bar * 16
  const barSteps = Math.min(16, Math.max(0, t.slen - barStart))
  const curPlayBarStep = store.playing
    ? store.playStep % Math.max(1, t.slen)
    : -1

  /* Draw automation curve canvas */
  useEffect(() => {
    if (mode !== 'auto') return
    const cvs = canvasRef.current
    if (!cvs) return
    const ctx = cvs.getContext('2d')
    if (!ctx) return
    const w = cvs.width
    const h = cvs.height
    ctx.clearRect(0, 0, w, h)

    /* Grid */
    ctx.strokeStyle = 'rgba(156,179,217,0.16)'
    ctx.lineWidth = 1
    for (let i = 0; i <= 16; i++) {
      const x = (i / 16) * w
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, h)
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.moveTo(0, h / 2)
    ctx.lineTo(w, h / 2)
    ctx.stroke()

    const pts = t.locks
      .filter((l) => l.param === autoParam)
      .sort((a, b) => a.step - b.step)
    if (pts.length === 0) return

    const xOf = (step: number) => ((step + 0.5) / Math.max(1, t.slen)) * w
    const yOf = (val: number) =>
      h -
      ((val - curParamMeta.min) / (curParamMeta.max - curParamMeta.min)) *
        (h - 16) -
      8

    ctx.strokeStyle = '#14c8c8'
    ctx.lineWidth = 3
    ctx.beginPath()
    pts.forEach((pt, idx) => {
      const x = xOf(pt.step)
      const y = yOf(pt.value)
      if (idx === 0) ctx.moveTo(x, y)
      else if (pt.slide) ctx.lineTo(x, y)
      else {
        ctx.lineTo(x, yOf(pts[idx - 1].value))
        ctx.lineTo(x, y)
      }
    })
    ctx.stroke()

    pts.forEach((pt) => {
      const x = xOf(pt.step)
      const y = yOf(pt.value)
      ctx.fillStyle = pt.slide ? '#eab308' : '#14c8c8'
      ctx.beginPath()
      ctx.arc(x, y, 5, 0, Math.PI * 2)
      ctx.fill()
    })
  }, [mode, t.locks, t.slen, autoParam, curParamMeta])

  const pointerDraw = (e: React.PointerEvent<HTMLCanvasElement>): void => {
    const cvs = canvasRef.current
    if (!cvs) return
    const rect = cvs.getBoundingClientRect()
    const fx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    const fy = Math.max(
      0,
      Math.min(1, 1 - (e.clientY - rect.top) / rect.height),
    )
    const step = Math.min(t.slen - 1, Math.floor(fx * t.slen))
    const val = Math.round(
      curParamMeta.min + fy * (curParamMeta.max - curParamMeta.min),
    )
    curveDraftRef.current[step] = val
  }

  const commitCurve = (): void => {
    const compressed = quantizeAutomationCurve(
      t.locks,
      autoParam,
      curveDraftRef.current.slice(0, t.slen),
      slideOn,
      MAX_LOCKS,
    )
    store.updateTrack(t.id, (x) => ({ ...x, locks: compressed }))
  }

  const applyPresetCurve = (
    kind: 'rampUp' | 'rampDown' | 'sine' | 'tri' | 'step4' | 'clear',
  ): void => {
    const curve = generateAutomationPreset(
      kind,
      t.slen,
      curParamMeta.min,
      curParamMeta.max,
    )
    curveDraftRef.current = curve.slice()
    const compressed = quantizeAutomationCurve(
      t.locks,
      autoParam,
      curve,
      slideOn,
      MAX_LOCKS,
    )
    store.updateTrack(t.id, (x) => ({ ...x, locks: compressed }))
  }

  return (
    <>
      <section className="pb-card">
        <div className="pb-card-head">
          <div className="pb-row">
            <button
              type="button"
              className={`pb-btn ${mode === 'notes' ? 'pb-btn-accent' : ''}`}
              onClick={() => setMode('notes')}
            >
              {t.isDrum ? 'Drums' : 'Notes'}
            </button>
            <button
              type="button"
              className={`pb-btn ${mode === 'auto' ? 'pb-btn-accent' : ''}`}
              onClick={() => setMode('auto')}
            >
              Automate ({t.locks.length}/{MAX_LOCKS})
            </button>
            <button
              type="button"
              className={`pb-btn ${mode === 'tools' ? 'pb-btn-accent' : ''}`}
              onClick={() => setMode('tools')}
            >
              Tools
            </button>
          </div>
          <span className="pb-badge">
            {t.slen} steps · T{t.id + 1} {t.name}
          </span>
        </div>

        {/* Bar selector */}
        <div className="pb-row">
          {[0, 1, 2, 3].map((b) => {
            const disabled = b * 16 >= t.slen
            return (
              <button
                key={b}
                type="button"
                disabled={disabled}
                className={`pb-btn ${bar === b ? 'pb-btn-gold' : ''}`}
                style={{ opacity: disabled ? 0.35 : 1 }}
                onClick={() => setBar(b)}
              >
                Bar {b + 1}
              </button>
            )
          })}
        </div>
      </section>

      {mode === 'notes' && !t.isDrum && (
        <section className="pb-card">
          <div className="pb-card-head">
            <h2 className="pb-card-title">Scale-Aware Piano Roll</h2>
            <span className="pb-muted">
              Tap cell to toggle note · hold tie row
            </span>
          </div>
          <div className="pb-step-scroll">
            <div
              className="pb-piano-grid"
              style={{
                gridTemplateColumns: `54px repeat(${Math.max(1, barSteps)}, minmax(28px, 1fr))`,
              }}
            >
              {/* Tie row */}
              <span
                className="pb-muted"
                style={{ fontSize: '0.7rem', alignSelf: 'center' }}
              >
                TIE
              </span>
              {Array.from({ length: barSteps }, (_, i) => {
                const s = barStart + i
                const st = t.steps[s]
                return (
                  <button
                    key={`tie-${s}`}
                    type="button"
                    className={`pb-step-cell ${st.time === 2 ? 'is-tie' : ''} ${curPlayBarStep === s ? 'is-now' : ''}`}
                    onClick={() =>
                      store.updateTrack(t.id, (x) => {
                        x.steps[s] =
                          x.steps[s].time === 2
                            ? { ...x.steps[s], time: 0, notes: [] }
                            : { ...x.steps[s], time: 2, notes: [] }
                        return x
                      })
                    }
                  >
                    {st.time === 2 ? '—' : ''}
                  </button>
                )
              })}

              {scaleRows.map((midi) => (
                <div key={midi} style={{ display: 'contents' }}>
                  <span
                    className="pb-muted"
                    style={{
                      fontSize: '0.72rem',
                      alignSelf: 'center',
                      fontWeight: midi % 12 === t.root ? 700 : 400,
                      color:
                        midi % 12 === t.root
                          ? 'var(--pb-accent-2)'
                          : 'var(--pb-ink-muted)',
                    }}
                  >
                    {midiNoteLabel(midi)}
                  </span>
                  {Array.from({ length: barSteps }, (_, i) => {
                    const s = barStart + i
                    const st = t.steps[s]
                    const active = st.time === 1 && st.notes.includes(midi)
                    return (
                      <button
                        key={`${midi}-${s}`}
                        type="button"
                        className={`pb-step-cell ${active ? 'is-on' : ''} ${curPlayBarStep === s ? 'is-now' : ''}`}
                        aria-label={`Step ${s + 1} ${midiNoteLabel(midi)}`}
                        onClick={() => {
                          if (!active) audioPreview.playNote(midi, t, 0.16, 92)
                          store.updateTrack(t.id, (x) => {
                            if (active) {
                              x.steps[s].notes = x.steps[s].notes.filter(
                                (n) => n !== midi,
                              )
                              if (x.steps[s].notes.length === 0) {
                                x.steps[s].time = 0
                              }
                            } else {
                              x.steps[s].time = 1
                              x.steps[s].notes = [midi]
                              x.steps[s].vel = 96
                            }
                            return x
                          })
                        }}
                      />
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {mode === 'notes' && t.isDrum && (
        <section className="pb-card">
          <div className="pb-card-head">
            <h2 className="pb-card-title">16-Lane Drum Grid ({t.kitName})</h2>
          </div>
          <div
            className="pb-step-scroll"
            style={{ display: 'flex', flexDirection: 'column', gap: 4 }}
          >
            {DRUM_LANE_NAMES.slice(0, 8).map((laneName, lane) => (
              <div
                key={laneName}
                className="pb-drum-row"
                style={{
                  gridTemplateColumns: `78px repeat(${Math.max(1, barSteps)}, minmax(28px, 1fr))`,
                }}
              >
                <button
                  type="button"
                  className="pb-btn"
                  style={{ padding: '4px 6px', fontSize: '0.68rem' }}
                  onClick={() => audioPreview.playDrum(lane, 2, t.level)}
                >
                  {laneName}
                </button>
                {Array.from({ length: barSteps }, (_, i) => {
                  const s = barStart + i
                  const on = ((t.dsteps[s]?.on ?? 0) >> lane) & 1
                  return (
                    <button
                      key={`${lane}-${s}`}
                      type="button"
                      className={`pb-step-cell ${on ? 'is-on' : ''} ${curPlayBarStep === s ? 'is-now' : ''}`}
                      onClick={() => {
                        if (!on) audioPreview.playDrum(lane, 2, t.level)
                        store.updateTrack(t.id, (x) => {
                          x.dsteps[s].on ^= 1 << lane
                          return x
                        })
                      }}
                    />
                  )
                })}
              </div>
            ))}
          </div>
        </section>
      )}

      {mode === 'auto' && (
        <>
          <section className="pb-card">
            <div className="pb-card-head">
              <h2 className="pb-card-title">Automation Lane Editor</h2>
              <span
                className={`pb-badge ${t.locks.length >= MAX_LOCKS ? 'pb-badge-warn' : 'pb-badge-usb'}`}
              >
                {t.locks.length} / {MAX_LOCKS} Locks
              </span>
            </div>

            <div className="pb-row">
              <select
                className="pb-select"
                value={autoParam}
                onChange={(e) => setAutoParam(Number(e.target.value))}
              >
                {LOCK_PARAMS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className={`pb-btn ${slideOn ? 'pb-btn-gold' : ''}`}
                onClick={() => setSlideOn((s) => !s)}
              >
                {slideOn ? 'Smooth Glide (LOCK_SLIDE ON)' : 'Stepped Locks'}
              </button>
            </div>

            <canvas
              ref={canvasRef}
              width={640}
              height={180}
              className="pb-draw-canvas"
              onPointerDown={(e) => {
                drawingRef.current = true
                curveDraftRef.current = new Array<number | null>(NSTEP).fill(
                  null,
                )
                e.currentTarget.setPointerCapture(e.pointerId)
                pointerDraw(e)
              }}
              onPointerMove={(e) => {
                if (drawingRef.current) pointerDraw(e)
              }}
              onPointerUp={() => {
                if (drawingRef.current) {
                  drawingRef.current = false
                  commitCurve()
                }
              }}
            />

            <div className="pb-row">
              <button
                type="button"
                className="pb-btn"
                onClick={() => applyPresetCurve('rampUp')}
              >
                Ramp ↗
              </button>
              <button
                type="button"
                className="pb-btn"
                onClick={() => applyPresetCurve('rampDown')}
              >
                Ramp ↘
              </button>
              <button
                type="button"
                className="pb-btn"
                onClick={() => applyPresetCurve('sine')}
              >
                Sine LFO
              </button>
              <button
                type="button"
                className="pb-btn"
                onClick={() => applyPresetCurve('tri')}
              >
                Triangle
              </button>
              <button
                type="button"
                className="pb-btn"
                onClick={() => applyPresetCurve('step4')}
              >
                Pulse 4
              </button>
              <button
                type="button"
                className="pb-btn pb-btn-danger"
                onClick={() => applyPresetCurve('clear')}
              >
                Clear Lane
              </button>
            </div>
          </section>

          <section className="pb-card">
            <h2 className="pb-card-title">
              Micro-Timing & Fill Conditions (Bar {bar + 1})
            </h2>
            <div className="pb-step-scroll" style={{ display: 'flex', gap: 6 }}>
              {Array.from({ length: barSteps }, (_, i) => {
                const s = barStart + i
                const f = t.fill[s] ?? 0
                return (
                  <div
                    key={s}
                    style={{
                      minWidth: 42,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 4,
                      padding: 4,
                      borderRadius: 8,
                      background: 'var(--pb-surface)',
                    }}
                  >
                    <span className="pb-muted" style={{ fontSize: '0.64rem' }}>
                      {s + 1}
                    </span>
                    <button
                      type="button"
                      className={`pb-btn ${f === 1 ? 'pb-btn-accent' : f === 2 ? 'pb-btn-danger' : ''}`}
                      style={{ padding: '2px 5px', fontSize: '0.62rem' }}
                      onClick={() =>
                        store.updateTrack(t.id, (x) => {
                          x.fill[s] = ((x.fill[s] ?? 0) + 1) % 3
                          return x
                        })
                      }
                    >
                      {f === 0 ? 'NORM' : f === 1 ? 'FILL' : '!FILL'}
                    </button>
                    <input
                      type="number"
                      className="pb-input"
                      style={{
                        width: 42,
                        padding: '2px 3px',
                        fontSize: '0.66rem',
                        textAlign: 'center',
                      }}
                      min={-32}
                      max={31}
                      value={t.micro[s] ?? 0}
                      onChange={(e) => {
                        const v = Math.max(
                          -32,
                          Math.min(31, Number(e.target.value)),
                        )
                        store.updateTrack(t.id, (x) => {
                          x.micro[s] = v
                          return x
                        })
                      }}
                    />
                  </div>
                )
              })}
            </div>
          </section>
        </>
      )}

      {mode === 'tools' && (
        <>
          <section className="pb-card">
            <h2 className="pb-card-title">Pattern Transforms — T{t.id + 1}</h2>
            <div className="pb-row">
              <button
                type="button"
                className="pb-btn"
                onClick={() =>
                  store.updateTrack(t.id, (x) => transposeTrack(x, -12, true))
                }
              >
                −1 Oct
              </button>
              <button
                type="button"
                className="pb-btn"
                onClick={() =>
                  store.updateTrack(t.id, (x) => transposeTrack(x, -1, true))
                }
              >
                −1 st (Scale)
              </button>
              <button
                type="button"
                className="pb-btn"
                onClick={() =>
                  store.updateTrack(t.id, (x) => transposeTrack(x, 1, true))
                }
              >
                +1 st (Scale)
              </button>
              <button
                type="button"
                className="pb-btn"
                onClick={() =>
                  store.updateTrack(t.id, (x) => transposeTrack(x, 12, true))
                }
              >
                +1 Oct
              </button>
            </div>
            <div className="pb-row">
              <button
                type="button"
                className="pb-btn"
                onClick={() =>
                  store.updateTrack(t.id, (x) => shiftSteps(x, -1))
                }
              >
                ← Shift
              </button>
              <button
                type="button"
                className="pb-btn"
                onClick={() => store.updateTrack(t.id, (x) => shiftSteps(x, 1))}
              >
                Shift →
              </button>
              <button
                type="button"
                className="pb-btn"
                onClick={() => store.updateTrack(t.id, (x) => reverseSteps(x))}
              >
                Reverse
              </button>
              <button
                type="button"
                className="pb-btn"
                onClick={() =>
                  store.updateTrack(t.id, (x) => resizeSteps(x, 'double'))
                }
              >
                Double Len
              </button>
              <button
                type="button"
                className="pb-btn"
                onClick={() =>
                  store.updateTrack(t.id, (x) => resizeSteps(x, 'halve'))
                }
              >
                Halve Len
              </button>
              <button
                type="button"
                className="pb-btn"
                onClick={() =>
                  store.updateTrack(t.id, (x) => humanizeTrack(x, 12, 5))
                }
              >
                Humanize
              </button>
            </div>
            <div className="pb-row">
              <span className="pb-muted">Copy Bar 1 →</span>
              {[1, 2, 3].map((dst) => (
                <button
                  key={dst}
                  type="button"
                  className="pb-btn"
                  onClick={() =>
                    store.updateTrack(t.id, (x) => copyBar(x, 0, dst))
                  }
                >
                  Bar {dst + 1}
                </button>
              ))}
            </div>
          </section>

          <section className="pb-card">
            <h2 className="pb-card-title">Usul / Reng Groove Templates</h2>
            <div className="pb-grid-2">
              {USUL_GROOVES.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className="pb-btn"
                  style={{ justifyContent: 'space-between' }}
                  onClick={() => {
                    const drumIdx = store.project.tracks.findIndex(
                      (x) => x.isDrum,
                    )
                    const targetId = t.isDrum
                      ? t.id
                      : drumIdx >= 0
                        ? drumIdx
                        : 3
                    store.updateTrack(targetId, (x) => applyUsulGroove(x, g))
                    store.selectTrack(targetId)
                    store.showToast(`Applied ${g.name} to T${targetId + 1}`)
                  }}
                >
                  <span>{g.name}</span>
                  <span className="pb-muted">
                    {g.tradition} · {g.steps}st
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section className="pb-card">
            <h2 className="pb-card-title">Euclidean Rhythm Generator</h2>
            <div className="pb-grid-2">
              <Slider
                label="Pulses"
                min={1}
                max={eucSteps}
                value={eucPulses}
                onChange={setEucPulses}
              />
              <Slider
                label="Steps"
                min={4}
                max={32}
                value={eucSteps}
                onChange={setEucSteps}
              />
              <Slider
                label="Rotation"
                min={0}
                max={eucSteps - 1}
                value={eucRot}
                onChange={setEucRot}
              />
              {t.isDrum && (
                <label className="pb-slider-wrap">
                  <span className="pb-slider-head">Lane</span>
                  <select
                    className="pb-select"
                    value={eucLane}
                    onChange={(e) => setEucLane(Number(e.target.value))}
                  >
                    {DRUM_LANE_NAMES.slice(0, 8).map((ln, idx) => (
                      <option key={ln} value={idx}>
                        {ln}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            <button
              type="button"
              className="pb-btn pb-btn-accent"
              onClick={() => {
                const pat = generateEuclidean(eucPulses, eucSteps, eucRot)
                store.updateTrack(t.id, (x) => {
                  x.slen = eucSteps
                  if (x.isDrum) {
                    for (let i = 0; i < eucSteps; i++) {
                      if (pat[i]) x.dsteps[i].on |= 1 << eucLane
                      else x.dsteps[i].on &= ~(1 << eucLane)
                    }
                  } else {
                    const rootNote = 48 + x.root
                    for (let i = 0; i < eucSteps; i++) {
                      x.steps[i] = pat[i]
                        ? {
                            time: 1,
                            notes: [rootNote],
                            vel: 96,
                            lvl: 2,
                            flags: 0,
                            rat: 0,
                          }
                        : {
                            time: 0,
                            notes: [],
                            vel: 0,
                            lvl: 0,
                            flags: 0,
                            rat: 0,
                          }
                    }
                  }
                  return x
                })
                store.showToast(
                  `Euclidean E(${eucPulses}, ${eucSteps}) applied`,
                )
              }}
            >
              Generate E({eucPulses}, {eucSteps})
            </button>
          </section>
        </>
      )}
    </>
  )
}
