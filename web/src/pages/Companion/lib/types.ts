/* SPDX-License-Identifier: GPL-3.0-only */
/** Core data structures for PersianBox Companion Studio. */

export type TabId = 'play' | 'seq' | 'sound' | 'samples' | 'vault'

export type PaletteId = 'isfahan' | 'shiraz' | 'persepolis' | 'safavid'

export type TraditionId = 0 | 1 | 2 | 3 /* WEST, PERS, TURK, ARAB */

export type TuningModeId = 0 | 1 | 2 /* TRAD, 24TET, 12TET */

/** Firmware parameter indices matching project/firmware/src/core.h */
export const P = {
  LEVEL: 0,
  ATK: 1,
  DEC: 2,
  SUS: 3,
  REL: 4,
  ED_FLT: 5,
  ED_PIT: 6,
  ED_SHP: 7,
  ED_FX: 8,
  LRATE: 9,
  LWAVE: 10,
  LPHASE: 11,
  LFADE: 12,
  LD_PIT: 13,
  LD_FLT: 14,
  LD_SHP: 15,
  LD_AMP: 16,
  ROOT: 25,
  SCALE: 26,
  QUANT: 27,
  TRANS: 28,
  SLEN: 29,
  SDIV: 30,
  SSWING: 31,
  SGATE: 32,
  DIST: 33,
  CHOR: 34,
  DLY: 35,
  REV: 36,
  VOICE: 37,
  GLIDE: 38,
  PAN: 39,
  MUTE: 40,
  CHORD: 49,
  TFLT: 50,
  STRUM: 51,
  VLEAD: 52,
  FTYPE: 58,
  TMODE: 63,
  E0: 64,
  E1: 65,
  E2: 66,
  E3: 67,
  E4: 68,
  E5: 69,
  E6: 70,
  E7: 71,
} as const

export const G = {
  BPM: 0,
  SWING: 1,
  CLOCK: 2,
  TUNE: 3,
  DTIME: 4,
  DFDBK: 5,
  DCOLOR: 6,
  DMIX: 7,
  RSIZE: 8,
  RDAMP: 9,
  CRATE: 10,
  CDEPTH: 11,
  MIDI: 12,
  SYNC: 13,
  ROUTE: 14,
  DRCH: 24,
  DRLVL: 25,
  DRREV: 26,
  DUST: 27,
  DUCK: 28,
  FILT: 29,
  ROLL: 30,
  DRDLY: 32,
  CH1: 33,
  CH2: 34,
  CH3: 35,
  CHOTH: 36,
  BEND: 44,
  FXCH: 45,
  DRMAP: 46,
  RMCH: 47,
  CLKOUT: 48,
  FXFADE: 49,
  CH5: 50,
  CH6: 51,
  CH7: 52,
  CH8: 53,
  PATQ: 54,
  HKEY: 55,
  HSCL: 56,
  HQ: 57,
  HPROG: 58,
} as const

export const NTRK = 8
export const NSTEP = 64
export const MAX_LOCKS = 32

/** Melodic step: time 0=rest, 1=note, 2=tie */
export interface NoteStep {
  time: 0 | 1 | 2
  notes: number[]
  vel: number
  lvl: number /* 0=ghost, 1=soft, 2=norm, 3=hard */
  flags: number /* bit 0=legato, bit 1=accent */
  rat: number
}

/** Drum step for up to 16 lanes */
export interface DrumStep {
  on: number /* 16-bit lane mask */
  lvl: number[] /* length 16, 0..3 */
  rat: number[] /* length 16, 0..3 */
}

export interface ParamLock {
  step: number
  param: number
  value: number
  slide: boolean
}

export interface TrackState {
  id: number /* 0..7 */
  name: string
  isDrum: boolean
  engine: number /* 0..13 */
  preset: number
  kitName?: string
  level: number /* 0..127 */
  pan: number /* -64..+63 */
  mute: boolean
  solo: boolean
  rev: number /* 0..127 */
  dly: number /* 0..127 */
  chor: number /* 0..127 */
  dist: number /* 0..127 */
  tflt: number /* -64..+63 */
  atk: number
  dec: number
  sus: number
  rel: number
  lrate: number
  ldFlt: number
  ldPit: number
  glide: number
  root: number /* 0..11 */
  scale: number /* 0..75 */
  tmode: TuningModeId
  quant: number /* 0=off, 1=12, 2=scale, 3=orient */
  chord: number /* 0..11 */
  slen: number /* 1..64 */
  sdiv: number /* 0=1/16 default */
  swing: number /* 0..100 */
  sgate: number /* 10..100 */
  e: number[] /* E0..E7 (0..127) */
  inflect: number /* live cents bend -64..+63 */
  dem: boolean /* root+5th Dem drone latch */
  steps: NoteStep[] /* length 64 */
  dsteps: DrumStep[] /* length 64 */
  locks: ParamLock[] /* max 32 */
  micro: number[] /* length 64, -32..+31 */
  fill: number[] /* length 64, 0=norm, 1=fill, 2=no-fill */
}

export interface GlobalSettings {
  bpm: number
  swing: number
  hkey: number
  hscl: number
  tmode: TuningModeId
  tune: number /* A4 ref offset */
  dtime: number
  dfdbk: number
  dcolor: number
  dmix: number
  rsize: number
  rdamp: number
  crate: number
  cdepth: number
  dust: number
  duck: number
  filt: number
  sync: number /* 0=INT, 1=MIDI, 2=AUTO */
  clkOut: boolean
  bendRange: number
  midiCh: number[] /* 8 channels (0=OFF, 1..16) */
  fxCh: number
  drMap: number /* 0=GM, 1=1-16 */
  backlight: number /* 10..100 */
  palette: PaletteId
  patQ: number /* 0=LOOP, 1=1BAR, 2=2BAR, 3=4BAR */
}

export interface CompanionProject {
  id: string
  name: string
  description?: string
  tradition?: string
  updatedAt: number
  globals: GlobalSettings
  tracks: TrackState[]
  selectedTrack: number
}

export type ConnectionMode = 'offline' | 'mock' | 'usb'

export interface DeviceInfo {
  mode: ConnectionMode
  name: string
  fwVersion: string
  proto: number
  hasPbox103: boolean /* true if fw supports ED_INFLECT (43) & ED_LOCK_SLIDE (44) */
}

export interface UserSampleSlot {
  slot: number /* 0..3 => USR1..USR4 */
  name: string
  zones: number
  kib: number
  usedBytes: number
  maxBytes: number
}

export interface VaultEntry {
  id: string
  kind: 'song' | 'pattern' | 'sample'
  name: string
  subtitle: string
  createdAt: number
  data: unknown
}

export type ProgressState = {
  label: string
  pct: number
} | null
