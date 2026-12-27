/* SPDX-License-Identifier: GPL-3.0-only */
/**
 * Exact 1:1 mirror of all 76 scales from project/firmware/src/scales_maqam.h
 * across Western (12-TET), Persian (koron/sori), Ottoman/Turkish (53-TET AEU commas),
 * and Arabic (24-TET quarter-tones), plus chord voicings and tuning modes.
 */
import type { TraditionId, TuningModeId } from './types'

export interface MaqamScale {
  index: number
  name: string
  mask: number
  trad: TraditionId
  shahid: number
  cents: readonly [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ]
}

export const NSCALES = 76
export const TR_NAME = ['WEST', 'PERS', 'TURK', 'ARAB'] as const
export const TR_FULL = [
  'Western (12-TET)',
  'Persian Dastgāh',
  'Ottoman Makam (53-TET)',
  'Arabic Maqām (24-TET)',
] as const
export const TR_START = [0, 16, 32, 56] as const
export const TR_LEN = [16, 16, 24, 20] as const

export const TUNING_MODES: { id: TuningModeId; name: string; desc: string }[] =
  [
    { id: 0, name: 'TRAD', desc: 'Authentic commas / koron / sori' },
    { id: 1, name: '24-TET', desc: 'Quantized quarter-tones (±50¢)' },
    { id: 2, name: '12-TET', desc: 'Standard Western equal temperament' },
  ]

export const NOTE_LABELS = [
  'C',
  'C#',
  'D',
  'Eb',
  'E',
  'F',
  'F#',
  'G',
  'Ab',
  'A',
  'Bb',
  'B',
] as const

export const CHORD_MODES = [
  'OFF',
  'TRIAD',
  '7TH',
  'SUS2',
  'SUS4',
  'POWER 5',
  'OCTAVE',
  'QUARTAL',
  'DRONE 1-5',
  'HIJAZ',
  'SHUR',
  'ADD9',
] as const

type RawScale = [
  string,
  number,
  TraditionId,
  number,
  [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ],
]

const RAW_SCALES: RawScale[] = [
  /* Bank 0: Western (0..15) */
  ['CHR', 0xfff, 0, 4, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['MAJ', 0xab5, 0, 4, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['MIN', 0x5ad, 0, 4, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['DOR', 0x6ad, 0, 4, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['MIX', 0x6b5, 0, 4, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['PEN', 0x295, 0, 3, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['MPEN', 0x4a9, 0, 3, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['HARM', 0x9ad, 0, 4, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['PHRY', 0x5ab, 0, 3, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['LYD', 0xad5, 0, 4, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['LOC', 0x56b, 0, 4, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['MEL', 0xaad, 0, 4, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['BLUES', 0x4e9, 0, 4, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['WHOLE', 0x555, 0, 3, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['DIMHW', 0x6db, 0, 4, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['DIMWH', 0xb6d, 0, 4, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  /* Bank 1: Persian Dastgahha / Avazha / 16th-c. modes (16..31) */
  ['SHUR', 0x5ad, 1, 3, [0, 0, -50, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['SEGAH', 0xab5, 1, 2, [0, 0, 0, 0, -50, 0, 0, 0, 0, -50, 0, -50]],
  ['CHAHARGAH', 0xab5, 1, 4, [0, 0, -60, 0, 0, 0, 0, 0, 0, -60, 0, 0]],
  ['HOMAYUN', 0x5b5, 1, 3, [0, 0, -60, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['MAHUR', 0xab5, 1, 4, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -10]],
  ['RAST-PANJ', 0xab5, 1, 4, [0, 0, 0, 0, -15, 0, 0, 0, 0, 0, 0, -15]],
  ['NAVA', 0x5ad, 1, 3, [0, 0, -50, 0, 0, 0, 0, 0, -10, 0, 0, 0]],
  ['ABU-ATA', 0x5ad, 1, 3, [0, 0, -50, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['DASHTI', 0x5ad, 1, 4, [0, 0, -50, 0, 0, 0, 0, 0, -40, 0, 0, 0]],
  ['AFSHARI', 0x5ad, 1, 3, [0, 0, -50, 0, 0, 0, 0, -15, 0, 0, 0, 0]],
  ['BAYAT-TRK', 0x6b5, 1, 4, [0, 0, 0, 0, -50, 0, 0, 0, 0, -50, 0, 0]],
  ['ESFAHAN', 0xaad, 1, 4, [0, 0, 0, 0, 0, 0, 0, 0, 0, -60, 0, 0]],
  ['CHAKAVAK', 0x6b5, 1, 3, [0, 0, -55, 0, 0, 0, 0, 0, 0, -50, 0, 0]],
  ['ZABOL', 0xab5, 1, 3, [0, 0, -45, 0, -50, 0, 0, 0, 0, -50, 0, 0]],
  ['MOKHALEF', 0x6b5, 1, 5, [0, 0, 0, 0, -50, 0, 0, 0, 0, -50, 0, 0]],
  ['ZANGULEH', 0x6b5, 1, 4, [0, 0, -60, 0, 0, 0, 0, -55, 0, 0, 0, 0]],
  /* Bank 2: Ottoman / Turkish Makamlar in 53-TET AEU commas (32..55) */
  ['RAST', 0xab5, 2, 4, [0, 0, 4, 0, -15, -2, 0, 2, 0, 6, 0, -13]],
  ['HICAZ', 0x5b3, 2, 3, [0, 13, 0, 0, -15, -2, 0, 2, 83, 0, -4, 0]],
  ['HICAZKAR', 0x9b3, 2, 4, [0, 13, 0, 0, -15, -2, 0, 2, -8, 0, 0, -13]],
  ['USSAK', 0x5ad, 2, 3, [0, 0, -19, -6, 0, -2, 0, 2, 15, 0, -4, 0]],
  ['HUSEYNI', 0x6ad, 2, 4, [0, 0, -19, -6, 0, -2, 0, 2, 0, -17, -4, 0]],
  ['NIHAVEND', 0x9ad, 2, 4, [0, 0, 4, -6, 0, -2, 0, 2, -8, 0, 0, -13]],
  ['SEGAH-TR', 0xab5, 2, 2, [0, 0, 4, 0, 8, -2, 0, 2, 0, -17, 0, -13]],
  ['HUZZAM', 0x9b5, 2, 2, [0, 0, 4, 0, 8, -2, 0, 2, -8, 0, 0, -13]],
  ['SABA-TR', 0x59d, 2, 3, [0, 0, -19, -6, 8, 0, 0, 2, 15, 0, -4, 0]],
  ['KURDI', 0x5ab, 2, 3, [0, -9, 0, -6, 0, -2, 0, 2, -8, 0, -4, 0]],
  ['KARCIGAR', 0x9ad, 2, 3, [0, 0, -19, -6, 0, -2, 0, 2, -8, 0, 0, -13]],
  ['SUZINAK', 0x9b5, 2, 4, [0, 0, 4, 0, -15, -2, 0, 2, -8, 0, 0, -13]],
  ['MAHUR-TR', 0xab5, 2, 4, [0, 0, 4, 0, 8, -2, 0, 2, 0, 6, 0, 9]],
  ['NEVA', 0x6ad, 2, 4, [0, 0, -19, -6, 0, -2, 0, 2, 0, 6, -4, 0]],
  ['ACEMASIR', 0x6b5, 2, 5, [0, 0, 4, 0, 8, -2, 0, 2, 0, 6, -4, 0]],
  ['BESTENIG', 0x5ad, 2, 2, [0, 0, -19, -6, 0, -2, 0, 2, -8, 0, -4, 0]],
  ['FERAHNAK', 0xad5, 2, 4, [0, 0, 4, 0, 8, 0, 11, 2, 0, 6, 0, 9]],
  ['SEHNAZ', 0x9b3, 2, 4, [0, 13, 0, 0, -15, -2, 0, 2, -8, 0, 0, -13]],
  ['ZIRGULE', 0x9b3, 2, 4, [0, 13, 0, 0, -15, -2, 0, 2, 15, 0, 0, -13]],
  ['MUHAYYER', 0x6ad, 2, 5, [0, 0, -19, -6, 0, -2, 0, 2, 0, -17, -4, 0]],
  ['BUSELIK', 0x9ad, 2, 4, [0, 0, 4, -6, 0, -2, 0, 2, 15, 0, 0, -13]],
  ['BAYATI-TR', 0x5ad, 2, 3, [0, 0, -19, -6, 0, -2, 0, 2, -8, 0, -4, 0]],
  ['ISFAHAN-T', 0x6ad, 2, 3, [0, 0, -19, -6, 0, -2, 0, 2, 0, -17, -4, 0]],
  ['RAHATUL', 0x5b3, 2, 2, [0, 13, 0, 0, -15, -2, 0, 2, -8, 0, -4, 0]],
  /* Bank 3: Arabic Maqamat in 24-TET quarter-tones (56..75) */
  ['RAST-AR', 0xab5, 3, 4, [0, 0, 0, 0, -50, 0, 0, 0, 0, 0, 0, -50]],
  ['BAYATI', 0x5ad, 3, 3, [0, 0, -50, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['HIJAZ', 0x5b3, 3, 3, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['HIJAZ-KAR', 0x9b3, 3, 4, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['NAHAWAND', 0x9ad, 3, 4, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['KURD-AR', 0x5ab, 3, 3, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['SABA-AR', 0x59d, 3, 2, [0, 0, -50, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['SIKAH', 0xab5, 3, 2, [0, 0, 0, 0, -50, 0, 0, 0, 0, -50, 0, -50]],
  ['HUZAM-AR', 0x9b5, 3, 2, [0, 0, 0, 0, -50, 0, 0, 0, 0, 0, 0, 0]],
  ['AJAM', 0xab5, 3, 4, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['NAKRIZ', 0x6cd, 3, 4, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['ATHAR-KRD', 0x9cb, 3, 4, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['JIHARKAH', 0x6b5, 3, 3, [0, 0, 0, 0, -50, 0, 0, 0, 0, 0, -50, 0]],
  ['LAMI', 0x5ab, 3, 2, [0, 0, 0, 0, 0, 0, 0, -50, 0, 0, 0, 0]],
  ['NAWA-ATHR', 0x9cd, 3, 4, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['SHAWQ-AFZ', 0x9b5, 3, 4, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['SUZDALARA', 0x5b5, 3, 4, [0, 0, 0, 0, -50, 0, 0, 0, 0, 0, 0, 0]],
  ['IRAQ', 0x6b5, 3, 2, [0, 0, 0, 0, -50, 0, 0, 0, 0, -50, 0, 0]],
  ['BASTANIKR', 0x5b5, 3, 2, [0, 0, 0, 0, -50, 0, 0, 0, 0, 0, 0, 0]],
  ['ZANJARAN', 0x6b3, 3, 3, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
]

export const MAQAM_SCALES: MaqamScale[] = RAW_SCALES.map(
  ([name, mask, trad, shahid, cents], index) => ({
    index,
    name,
    mask,
    trad,
    shahid,
    cents,
  }),
)

/** Exact mirror of firmware scale_cents_at(). */
export function scaleCentsAt(
  scl: number,
  root: number,
  note: number,
  tmode: TuningModeId,
): number {
  if (tmode === 2 || scl < 0 || scl >= NSCALES) return 0
  const sc = MAQAM_SCALES[scl]
  if (sc.trad === 0) return 0
  const pc = (note + 120 - (((root % 12) + 12) % 12)) % 12
  let c = sc.cents[pc]
  if (tmode === 1 && c !== 0) {
    c = c < -25 ? -50 : c > 25 ? 50 : 0
  }
  return c
}

export function maqamMask(scl: number): number {
  if (scl < 0 || scl >= NSCALES) return 0xfff
  return MAQAM_SCALES[scl].mask & 0xfff || 0xfff
}

export function inScale(scl: number, root: number, midiNote: number): boolean {
  const pc = (midiNote + 120 - (((root % 12) + 12) % 12)) % 12
  return ((maqamMask(scl) >> pc) & 1) === 1
}

export function scaleDegrees(
  scl: number,
  root: number,
  tmode: TuningModeId = 0,
): { pc: number; noteName: string; cents: number; isShahid: boolean }[] {
  const sc = MAQAM_SCALES[Math.max(0, Math.min(NSCALES - 1, scl))]
  const out: {
    pc: number
    noteName: string
    cents: number
    isShahid: boolean
  }[] = []
  let deg = 0
  for (let i = 0; i < 12; i++) {
    if ((sc.mask >> i) & 1) {
      const midiPc = (i + (((root % 12) + 12) % 12)) % 12
      const cents = scaleCentsAt(sc.index, root, midiPc, tmode)
      out.push({
        pc: i,
        noteName: NOTE_LABELS[midiPc],
        cents,
        isShahid: deg === sc.shahid,
      })
      deg++
    }
  }
  return out
}

export function quantizeToScale(
  scl: number,
  root: number,
  midiNote: number,
): number {
  if (inScale(scl, root, midiNote)) return midiNote
  for (let d = 1; d <= 6; d++) {
    if (inScale(scl, root, midiNote - d)) return midiNote - d
    if (inScale(scl, root, midiNote + d)) return midiNote + d
  }
  return midiNote
}

export function midiNoteLabel(midi: number): string {
  const n = Math.max(0, Math.min(127, Math.round(midi)))
  return `${NOTE_LABELS[n % 12]}${Math.floor(n / 12) - 1}`
}

export function midiToHz(midi: number, centsOffset = 0, a4Hz = 440): number {
  return a4Hz * 2 ** ((midi - 69 + centsOffset / 100) / 12)
}

export function formatCentsBadge(cents: number): string {
  if (cents === 0) return '0¢'
  if (cents <= -40 && cents >= -65) return `${cents}¢ 𝆲`
  if (cents >= 40 && cents <= 65) return `+${cents}¢ 𝆳`
  return `${cents > 0 ? '+' : ''}${cents}¢`
}
