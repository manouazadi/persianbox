/* SPDX-License-Identifier: GPL-3.0-only */
/** Sequence editing, rhythm generation, and FM-1 lock-curve compression tools. */
import { quantizeToScale } from './scales'
import {
  MAX_LOCKS,
  NSTEP,
  type DrumStep,
  type ParamLock,
  type TrackState,
} from './types'

export function emptyNoteStep() {
  return { time: 0 as const, notes: [60], vel: 96, lvl: 2, flags: 0, rat: 0 }
}

export function emptyDrumStep(): DrumStep {
  return {
    on: 0,
    lvl: new Array<number>(16).fill(2),
    rat: new Array<number>(16).fill(0),
  }
}

export function cloneTrack(t: TrackState): TrackState {
  return {
    ...t,
    e: t.e.slice(),
    steps: t.steps.map((s) => ({ ...s, notes: s.notes.slice() })),
    dsteps: t.dsteps.map((d) => ({
      on: d.on,
      lvl: d.lvl.slice(),
      rat: d.rat.slice(),
    })),
    locks: t.locks.map((l) => ({ ...l })),
    micro: t.micro.slice(),
    fill: t.fill.slice(),
  }
}

export function transposeTrack(
  t: TrackState,
  semitones: number,
  scaleLock = true,
): TrackState {
  if (t.isDrum || semitones === 0) return t
  const next = cloneTrack(t)
  for (let i = 0; i < next.slen; i++) {
    const st = next.steps[i]
    if (st.time === 1) {
      st.notes = st.notes.map((n) => {
        const raw = Math.max(24, Math.min(108, n + semitones))
        return scaleLock ? quantizeToScale(next.scale, next.root, raw) : raw
      })
    }
  }
  return next
}

export function shiftSteps(t: TrackState, delta: number): TrackState {
  const next = cloneTrack(t)
  const len = Math.max(1, Math.min(NSTEP, next.slen))
  const d = ((delta % len) + len) % len
  if (d === 0) return next
  if (next.isDrum) {
    const out = next.dsteps.slice()
    for (let i = 0; i < len; i++) {
      out[(i + d) % len] = next.dsteps[i]
    }
    next.dsteps = out
  } else {
    const out = next.steps.slice()
    for (let i = 0; i < len; i++) {
      out[(i + d) % len] = next.steps[i]
    }
    next.steps = out
  }
  next.micro = next.micro.map((m, i) =>
    i < len ? t.micro[(i - d + len) % len] : m,
  )
  next.fill = next.fill.map((f, i) =>
    i < len ? t.fill[(i - d + len) % len] : f,
  )
  next.locks = next.locks.map((l) =>
    l.step < len ? { ...l, step: (l.step + d) % len } : l,
  )
  return next
}

export function reverseSteps(t: TrackState): TrackState {
  const next = cloneTrack(t)
  const len = Math.max(1, Math.min(NSTEP, next.slen))
  if (next.isDrum) {
    const out = next.dsteps.slice()
    for (let i = 0; i < len; i++) out[i] = next.dsteps[len - 1 - i]
    next.dsteps = out
  } else {
    const out = next.steps.slice()
    for (let i = 0; i < len; i++) out[i] = next.steps[len - 1 - i]
    next.steps = out
  }
  next.locks = next.locks.map((l) =>
    l.step < len ? { ...l, step: len - 1 - l.step } : l,
  )
  return next
}

/** Double (2) or halve (0.5) step pattern density within 64 steps. */
export function resizeSteps(
  t: TrackState,
  mode: 'double' | 'halve',
): TrackState {
  const next = cloneTrack(t)
  const len = Math.max(1, Math.min(NSTEP, next.slen))
  if (mode === 'double') {
    const newLen = Math.min(NSTEP, len * 2)
    for (let i = 0; i < newLen; i++) {
      if (next.isDrum) {
        next.dsteps[i] = {
          on: t.dsteps[i % len].on,
          lvl: t.dsteps[i % len].lvl.slice(),
          rat: t.dsteps[i % len].rat.slice(),
        }
      } else {
        next.steps[i] = {
          ...t.steps[i % len],
          notes: t.steps[i % len].notes.slice(),
        }
      }
      next.micro[i] = t.micro[i % len]
      next.fill[i] = t.fill[i % len]
    }
    next.slen = newLen
  } else {
    const newLen = Math.max(4, Math.floor(len / 2))
    next.slen = newLen
    next.locks = next.locks.filter((l) => l.step < newLen)
  }
  return next
}

export function copyBar(
  t: TrackState,
  fromBar: number,
  toBar: number,
): TrackState {
  const next = cloneTrack(t)
  const src0 = fromBar * 16
  const dst0 = toBar * 16
  if (src0 < 0 || dst0 < 0 || src0 + 16 > NSTEP || dst0 + 16 > NSTEP)
    return next
  for (let i = 0; i < 16; i++) {
    if (next.isDrum) {
      next.dsteps[dst0 + i] = {
        on: t.dsteps[src0 + i].on,
        lvl: t.dsteps[src0 + i].lvl.slice(),
        rat: t.dsteps[src0 + i].rat.slice(),
      }
    } else {
      next.steps[dst0 + i] = {
        ...t.steps[src0 + i],
        notes: t.steps[src0 + i].notes.slice(),
      }
    }
    next.micro[dst0 + i] = t.micro[src0 + i]
    next.fill[dst0 + i] = t.fill[src0 + i]
  }
  next.slen = Math.max(next.slen, dst0 + 16)
  return next
}

/** Deterministic PRNG humanizer for repeatable results & clean tests. */
export function humanizeTrack(
  t: TrackState,
  velAmt = 10,
  microAmt = 6,
  seed = 1337,
): TrackState {
  const next = cloneTrack(t)
  let s = seed >>> 0
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return (s / 0xffffffff) * 2 - 1
  }
  for (let i = 0; i < next.slen; i++) {
    if (!next.isDrum && next.steps[i].time === 1) {
      next.steps[i].vel = Math.max(
        28,
        Math.min(127, Math.round(next.steps[i].vel + rand() * velAmt)),
      )
    }
    if (microAmt > 0) {
      next.micro[i] = Math.max(-32, Math.min(31, Math.round(rand() * microAmt)))
    }
  }
  return next
}

/** Bjorklund-style Euclidean pulse generator returning boolean[steps]. */
export function generateEuclidean(
  pulses: number,
  steps: number,
  rotation = 0,
): boolean[] {
  const n = Math.max(1, Math.min(NSTEP, Math.round(steps)))
  const k = Math.max(0, Math.min(n, Math.round(pulses)))
  const r = ((Math.round(rotation) % n) + n) % n
  const out = new Array<boolean>(n).fill(false)
  if (k === 0) return out
  let bucket = 0
  for (let i = 0; i < n; i++) {
    bucket += k
    if (bucket >= n) {
      bucket -= n
      out[(i + r) % n] = true
    }
  }
  return out
}

export interface UsulGroove {
  id: string
  name: string
  meter: string
  steps: number
  tradition: string
  dum: number[]
  tak: number[]
  ka: number[]
  hat: number[]
}

export function applyUsulGroove(t: TrackState, groove: UsulGroove): TrackState {
  const next = cloneTrack(t)
  next.slen = groove.steps
  for (let i = 0; i < NSTEP; i++) {
    next.dsteps[i] = emptyDrumStep()
  }
  const setHit = (step: number, lane: number, lvl: number): void => {
    if (step < 0 || step >= NSTEP) return
    next.dsteps[step].on |= 1 << lane
    next.dsteps[step].lvl[lane] = lvl
  }
  groove.dum.forEach((s, idx) => setHit(s, 0, idx === 0 ? 3 : 2))
  groove.tak.forEach((s) => setHit(s, 1, 2))
  groove.ka.forEach((s) => setHit(s, 3, 1))
  groove.hat.forEach((s) => setHit(s, 2, 0))
  return next
}

/**
 * Compress a freehand automation curve (length <= 64) for one parameter into
 * the FM-1's 32-lock budget across ALL parameters on a track.
 * Preserves endpoints and peaks of largest linear-interpolation deviation.
 */
export function quantizeAutomationCurve(
  existingLocks: ParamLock[],
  param: number,
  curve: (number | null)[],
  slide: boolean,
  maxTotal = MAX_LOCKS,
): ParamLock[] {
  const otherLocks = existingLocks.filter((l) => l.param !== param)
  const budget = Math.max(0, maxTotal - otherLocks.length)
  const pts: { step: number; value: number }[] = []
  for (let i = 0; i < curve.length; i++) {
    const v = curve[i]
    if (v !== null && Number.isFinite(v)) {
      pts.push({ step: i, value: Math.round(v) })
    }
  }
  if (pts.length === 0 || budget === 0) return otherLocks
  if (pts.length <= budget) {
    return [
      ...otherLocks,
      ...pts.map((p) => ({ step: p.step, param, value: p.value, slide })),
    ]
  }
  /* Douglas-Peucker style greedy point selection maximizing fidelity */
  const keep = new Set<number>([0, pts.length - 1])
  while (keep.size < budget) {
    const sorted = [...keep].sort((a, b) => a - b)
    let bestIdx = -1
    let bestErr = -1
    for (let s = 0; s < sorted.length - 1; s++) {
      const a = sorted[s]
      const b = sorted[s + 1]
      for (let i = a + 1; i < b; i++) {
        const t = (pts[i].step - pts[a].step) / (pts[b].step - pts[a].step || 1)
        const interp = pts[a].value + (pts[b].value - pts[a].value) * t
        const err = Math.abs(pts[i].value - interp)
        if (err > bestErr) {
          bestErr = err
          bestIdx = i
        }
      }
    }
    if (bestIdx === -1) break
    keep.add(bestIdx)
  }
  const kept = [...keep]
    .sort((a, b) => a - b)
    .map((idx) => ({
      step: pts[idx].step,
      param,
      value: pts[idx].value,
      slide,
    }))
  return [...otherLocks, ...kept]
}

export function generateAutomationPreset(
  kind: 'rampUp' | 'rampDown' | 'sine' | 'tri' | 'step4' | 'clear',
  slen: number,
  min: number,
  max: number,
): (number | null)[] {
  const n = Math.max(1, Math.min(NSTEP, slen))
  const out = new Array<number | null>(n).fill(null)
  if (kind === 'clear') return out
  const mid = (min + max) / 2
  const amp = (max - min) / 2
  for (let i = 0; i < n; i++) {
    const p = n === 1 ? 0 : i / (n - 1)
    let v = mid
    if (kind === 'rampUp') v = min + (max - min) * p
    else if (kind === 'rampDown') v = max - (max - min) * p
    else if (kind === 'sine') v = mid + Math.sin(p * Math.PI * 2) * amp
    else if (kind === 'tri') v = mid + (p < 0.5 ? p * 4 - 1 : 3 - p * 4) * amp
    else if (kind === 'step4') v = i % 4 === 0 ? max : min + (max - min) * 0.25
    out[i] = Math.round(v)
  }
  return out
}
