/* SPDX-License-Identifier: GPL-3.0-only */
/**
 * PersianBox 1.1.0 — 6-Minute Stereo 4-Track Tape Engine & Vinyl Album Mastering Deck.
 * Pure DSP helpers (split/lift/drop, 0.5x/1x/2x varispeed, reverse, vinyl drive + 3-band EQ,
 * 16-bit stereo WAV export) plus IndexedDB persistence and WebAudio playback/recording.
 */

export const TAPE_MAX_SEC = 360 /* 6:00 stereo tape */
export const TAPE_NTRK = 4

export interface TapeClip {
  id: string
  startSec: number
  durationSec: number
  sampleRate: number
  left: Float32Array
  right: Float32Array
  reversed?: boolean
}

export interface TapeTrackState {
  id: number
  label: string
  color: string
  clips: TapeClip[]
  gain: number /* 0..1.5 */
  pan: number /* -1..1 */
  mute: boolean
  solo: boolean
  armed: boolean
}

export interface TapeMixOptions {
  sampleRate: number
  startSec: number
  endSec: number
  speed: 0.5 | 1 | 2
  reverse: boolean
  vinylDrive: number /* 0..1 */
  eqLow: number /* -12..+12 dB */
  eqMid: number /* -12..+12 dB */
  eqHigh: number /* -12..+12 dB */
}

export interface TapeSessionMeta {
  id: string
  name: string
  updatedAt: number
  durationSec: number
  side: 'A' | 'B'
}

export function createInitialTapeTracks(): TapeTrackState[] {
  return [
    {
      id: 0,
      label: 'T1',
      color: '#14c8c8',
      clips: [],
      gain: 1,
      pan: 0,
      mute: false,
      solo: false,
      armed: true,
    },
    {
      id: 1,
      label: 'T2',
      color: '#e84c6f',
      clips: [],
      gain: 1,
      pan: 0,
      mute: false,
      solo: false,
      armed: false,
    },
    {
      id: 2,
      label: 'T3',
      color: '#f2b830',
      clips: [],
      gain: 1,
      pan: 0,
      mute: false,
      solo: false,
      armed: false,
    },
    {
      id: 3,
      label: 'T4',
      color: '#22c984',
      clips: [],
      gain: 1,
      pan: 0,
      mute: false,
      solo: false,
      armed: false,
    },
  ]
}

export function formatTapeTime(sec: number): string {
  const s = Math.max(0, Math.min(TAPE_MAX_SEC, sec))
  const m = Math.floor(s / 60)
  const r = Math.floor(s % 60)
  const d = Math.floor((s - Math.floor(s)) * 10)
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}.${d}`
}

export function computeClipPeaks(clip: TapeClip, bins = 64): number[] {
  const n = clip.left.length
  if (n === 0 || bins <= 0) return []
  const out = new Array<number>(bins).fill(0)
  const step = n / bins
  for (let i = 0; i < bins; i++) {
    const a = Math.floor(i * step)
    const b = Math.min(n, Math.max(a + 1, Math.floor((i + 1) * step)))
    let max = 0
    for (let j = a; j < b; j++) {
      const v = Math.max(Math.abs(clip.left[j]), Math.abs(clip.right[j]))
      if (v > max) max = v
    }
    out[i] = max
  }
  return out
}

export function splitClipAt(clips: TapeClip[], atSec: number): TapeClip[] {
  const out: TapeClip[] = []
  for (const c of clips) {
    const end = c.startSec + c.durationSec
    if (atSec > c.startSec + 0.01 && atSec < end - 0.01) {
      const splitIdx = Math.max(
        1,
        Math.min(
          c.left.length - 1,
          Math.floor((atSec - c.startSec) * c.sampleRate),
        ),
      )
      const dur1 = splitIdx / c.sampleRate
      const dur2 = (c.left.length - splitIdx) / c.sampleRate
      out.push({
        id: `${c.id}_a`,
        startSec: c.startSec,
        durationSec: dur1,
        sampleRate: c.sampleRate,
        left: c.left.slice(0, splitIdx),
        right: c.right.slice(0, splitIdx),
        reversed: c.reversed,
      })
      out.push({
        id: `${c.id}_b`,
        startSec: c.startSec + dur1,
        durationSec: dur2,
        sampleRate: c.sampleRate,
        left: c.left.slice(splitIdx),
        right: c.right.slice(splitIdx),
        reversed: c.reversed,
      })
    } else {
      out.push(c)
    }
  }
  return out
}

export function liftClipAt(
  clips: TapeClip[],
  atSec: number,
): { clips: TapeClip[]; lifted: TapeClip | null } {
  const idx = clips.findIndex(
    (c) => atSec >= c.startSec && atSec <= c.startSec + c.durationSec,
  )
  if (idx < 0) return { clips, lifted: null }
  const lifted = clips[idx]
  return {
    clips: clips.filter((_, i) => i !== idx),
    lifted,
  }
}

export function dropClipAt(
  clips: TapeClip[],
  lifted: TapeClip,
  atSec: number,
): TapeClip[] {
  const start = Math.max(0, Math.min(TAPE_MAX_SEC - 0.05, atSec))
  const placed: TapeClip = {
    ...lifted,
    id: `${lifted.id}_d${Math.round(start * 100)}`,
    startSec: start,
    left: lifted.left.slice(),
    right: lifted.right.slice(),
  }
  return [...clips, placed].sort((a, b) => a.startSec - b.startSec)
}

function dbToLin(db: number): number {
  return Math.pow(10, db / 20)
}

/**
 * Pure offline stereo mixer honoring mute/solo/gain/pan, IN/OUT range,
 * 0.5x/1x/2x varispeed, reverse playback, vinyl drive saturation, and 3-band EQ.
 */
export function mixTapeToStereo(
  tracks: TapeTrackState[],
  opts: TapeMixOptions,
): { left: Float32Array; right: Float32Array; sampleRate: number } {
  const sr = opts.sampleRate
  const spanSec = Math.max(0.01, opts.endSec - opts.startSec)
  const outLen = Math.max(1, Math.round((spanSec * sr) / opts.speed))
  const left = new Float32Array(outLen)
  const right = new Float32Array(outLen)
  const anySolo = tracks.some((t) => t.solo)

  for (const tr of tracks) {
    if (tr.mute || (anySolo && !tr.solo)) continue
    const panAngle = ((tr.pan + 1) * Math.PI) / 4
    const gL = tr.gain * Math.cos(panAngle)
    const gR = tr.gain * Math.sin(panAngle)
    for (const clip of tr.clips) {
      for (let i = 0; i < outLen; i++) {
        const u = opts.reverse ? outLen - 1 - i : i
        const tSec = opts.startSec + (u * opts.speed) / sr
        if (tSec < clip.startSec || tSec >= clip.startSec + clip.durationSec) {
          continue
        }
        const fIdx = (tSec - clip.startSec) * clip.sampleRate
        const i0 = Math.floor(fIdx)
        if (i0 < 0 || i0 >= clip.left.length) continue
        const frac = fIdx - i0
        const i1 = Math.min(clip.left.length - 1, i0 + 1)
        const srcL = clip.left[i0] + (clip.left[i1] - clip.left[i0]) * frac
        const srcR = clip.right[i0] + (clip.right[i1] - clip.right[i0]) * frac
        left[i] += srcL * gL
        right[i] += srcR * gR
      }
    }
  }

  /* 3-band EQ (simple 1-pole crossover) + soft-clipping vinyl drive */
  const gLow = dbToLin(opts.eqLow)
  const gMid = dbToLin(opts.eqMid)
  const gHigh = dbToLin(opts.eqHigh)
  const aLow = 1 - Math.exp((-2 * Math.PI * 240) / sr)
  const aHigh = 1 - Math.exp((-2 * Math.PI * 3200) / sr)
  const driveAmt = 1 + Math.max(0, Math.min(1, opts.vinylDrive)) * 3.2
  const useDrive = opts.vinylDrive > 0.01

  let lpL = 0
  let lpR = 0
  let hpRefL = 0
  let hpRefR = 0
  for (let i = 0; i < outLen; i++) {
    const xL = left[i]
    const xR = right[i]
    lpL += aLow * (xL - lpL)
    lpR += aLow * (xR - lpR)
    hpRefL += aHigh * (xL - hpRefL)
    hpRefR += aHigh * (xR - hpRefR)
    const highL = xL - hpRefL
    const highR = xR - hpRefR
    const midL = xL - lpL - highL
    const midR = xR - lpR - highR
    let yL = lpL * gLow + midL * gMid + highL * gHigh
    let yR = lpR * gLow + midR * gMid + highR * gHigh
    if (useDrive) {
      yL = Math.tanh(yL * driveAmt) / Math.tanh(driveAmt)
      yR = Math.tanh(yR * driveAmt) / Math.tanh(driveAmt)
    }
    left[i] = Math.max(-1, Math.min(1, yL))
    right[i] = Math.max(-1, Math.min(1, yR))
  }

  return { left, right, sampleRate: sr }
}

/**
 * Standard 44-byte RIFF/WAVE 16-bit signed PCM stereo encoder.
 */
export function encodeWav16Stereo(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
): Uint8Array {
  const n = Math.min(left.length, right.length)
  const dataBytes = n * 4
  const buf = new ArrayBuffer(44 + dataBytes)
  const v = new DataView(buf)
  const str = (off: number, s: string): void => {
    for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i))
  }
  str(0, 'RIFF')
  v.setUint32(4, 36 + dataBytes, true)
  str(8, 'WAVE')
  str(12, 'fmt ')
  v.setUint32(16, 16, true)
  v.setUint16(20, 1, true) /* PCM */
  v.setUint16(22, 2, true) /* stereo */
  v.setUint32(24, sampleRate, true)
  v.setUint32(28, sampleRate * 4, true)
  v.setUint16(32, 4, true)
  v.setUint16(34, 16, true)
  str(36, 'data')
  v.setUint32(40, dataBytes, true)

  let off = 44
  for (let i = 0; i < n; i++) {
    const l = Math.max(-1, Math.min(1, left[i]))
    const r = Math.max(-1, Math.min(1, right[i]))
    v.setInt16(off, Math.round(l * 32767), true)
    v.setInt16(off + 2, Math.round(r * 32767), true)
    off += 4
  }
  return new Uint8Array(buf)
}

export function downmixClipMono(clip: TapeClip): Float32Array {
  const out = new Float32Array(clip.left.length)
  for (let i = 0; i < clip.left.length; i++) {
    out[i] = (clip.left[i] + clip.right[i]) * 0.5
  }
  return out
}

export function findTapeEndSec(tracks: TapeTrackState[]): number {
  let max = 4
  for (const t of tracks) {
    for (const c of t.clips) {
      const end = c.startSec + c.durationSec
      if (end > max) max = end
    }
  }
  return Math.min(TAPE_MAX_SEC, max)
}

/* ---------------- IndexedDB Session Persistence ---------------- */
const DB_NAME = 'persianbox_tape_v1'
const STORE_NAME = 'sessions'

interface StoredTapeSession {
  meta: TapeSessionMeta
  tracks: {
    id: number
    label: string
    color: string
    gain: number
    pan: number
    mute: boolean
    solo: boolean
    armed: boolean
    clips: {
      id: string
      startSec: number
      durationSec: number
      sampleRate: number
      left: ArrayBuffer
      right: ArrayBuffer
      reversed?: boolean
    }[]
  }[]
}

async function openTapeDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = (): void => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'meta.id' })
      }
    }
    req.onsuccess = (): void => resolve(req.result)
    req.onerror = (): void =>
      reject(req.error ?? new Error('Tape DB open failed'))
  })
}

export async function saveTapeSession(
  name: string,
  side: 'A' | 'B',
  tracks: TapeTrackState[],
): Promise<TapeSessionMeta> {
  const db = await openTapeDb()
  const meta: TapeSessionMeta = {
    id: `tape_${Date.now()}`,
    name: name.trim() || `Tape ${new Date().toLocaleTimeString()}`,
    updatedAt: Date.now(),
    durationSec: findTapeEndSec(tracks),
    side,
  }
  const payload: StoredTapeSession = {
    meta,
    tracks: tracks.map((t) => ({
      id: t.id,
      label: t.label,
      color: t.color,
      gain: t.gain,
      pan: t.pan,
      mute: t.mute,
      solo: t.solo,
      armed: t.armed,
      clips: t.clips.map((c) => ({
        id: c.id,
        startSec: c.startSec,
        durationSec: c.durationSec,
        sampleRate: c.sampleRate,
        left: c.left.slice().buffer,
        right: c.right.slice().buffer,
        reversed: c.reversed,
      })),
    })),
  }
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).put(payload)
    tx.oncomplete = (): void => resolve()
    tx.onerror = (): void => reject(tx.error ?? new Error('Tape save failed'))
  })
  db.close()
  return meta
}

export async function listTapeSessions(): Promise<TapeSessionMeta[]> {
  if (typeof indexedDB === 'undefined') return []
  const db = await openTapeDb()
  const items = await new Promise<TapeSessionMeta[]>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly')
    const req = tx.objectStore(STORE_NAME).getAll()
    req.onsuccess = (): void => {
      const list = (req.result as StoredTapeSession[]).map((s) => s.meta)
      list.sort((a, b) => b.updatedAt - a.updatedAt)
      resolve(list)
    }
    req.onerror = (): void => reject(req.error ?? new Error('Tape list failed'))
  })
  db.close()
  return items
}

export async function loadTapeSession(
  id: string,
): Promise<{ meta: TapeSessionMeta; tracks: TapeTrackState[] } | null> {
  const db = await openTapeDb()
  const rec = await new Promise<StoredTapeSession | undefined>(
    (resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const req = tx.objectStore(STORE_NAME).get(id)
      req.onsuccess = (): void =>
        resolve(req.result as StoredTapeSession | undefined)
      req.onerror = (): void =>
        reject(req.error ?? new Error('Tape load failed'))
    },
  )
  db.close()
  if (!rec) return null
  return {
    meta: rec.meta,
    tracks: rec.tracks.map((t) => ({
      id: t.id,
      label: t.label,
      color: t.color,
      gain: t.gain,
      pan: t.pan,
      mute: t.mute,
      solo: t.solo,
      armed: t.armed,
      clips: t.clips.map((c) => ({
        id: c.id,
        startSec: c.startSec,
        durationSec: c.durationSec,
        sampleRate: c.sampleRate,
        left: new Float32Array(c.left),
        right: new Float32Array(c.right),
        reversed: c.reversed,
      })),
    })),
  }
}
