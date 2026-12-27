/* SPDX-License-Identifier: GPL-3.0-only */
/**
 * PersianBox Companion preset library: 13 engines, 50 EAST presets,
 * Middle Eastern drum kits, 8 Usul/Reng grooves, and 7 built-in classical
 * Persian/Ottoman/Arabic multi-track sequences (including Khoob Shod).
 */
import { emptyDrumStep, emptyNoteStep, type UsulGroove } from './seqTools'
import {
  NSTEP,
  type CompanionProject,
  type GlobalSettings,
  type TrackState,
} from './types'

export interface EngineMeta {
  id: number
  name: string
  short: string
  desc: string
  eLabels: [string, string, string, string, string, string, string, string]
}

export const ENGINES: EngineMeta[] = [
  {
    id: 0,
    name: 'ANALOG',
    short: 'ANA',
    desc: 'Virtual analog mono/poly synth',
    eLabels: ['WAVE', 'SUB', 'PW', 'CUTOFF', 'RESO', 'F.ENV', 'DRIVE', 'DRIFT'],
  },
  {
    id: 1,
    name: 'DIGITAL',
    short: 'DIG',
    desc: '2-op FM & metallic bell engine',
    eLabels: [
      'RATIO',
      'INDEX',
      'FBACK',
      'MOD D',
      'BRIGHT',
      'DETUNE',
      'RING',
      'BODY',
    ],
  },
  {
    id: 2,
    name: 'PHASE',
    short: 'PHZ',
    desc: 'Phase distortion synthesizer',
    eLabels: [
      'WAVE1',
      'WAVE2',
      'DIST',
      'DCW',
      'D.ENV',
      'SUB',
      'DETUNE',
      'RESO',
    ],
  },
  {
    id: 3,
    name: 'LOFI',
    short: 'LFI',
    desc: '8-bit chiptune & retro synth',
    eLabels: ['WAVE', 'BITS', 'RATE', 'NOISE', 'VIB', 'DUTY', 'ARP', 'TONE'],
  },
  {
    id: 4,
    name: 'SAMPLE',
    short: 'SMP',
    desc: 'Multi-zone acoustic & USR1–USR4 samples',
    eLabels: [
      'SAMPLE',
      'TUNE',
      'START',
      'LOOP',
      'CUTOFF',
      'RESO',
      'DRIVE',
      'ENV',
    ],
  },
  {
    id: 5,
    name: 'FORMANT',
    short: 'FMT',
    desc: 'Vowel & choral formant synthesizer',
    eLabels: [
      'VOWEL1',
      'VOWEL2',
      'MORPH',
      'BREATH',
      'GENDER',
      'SHIFT',
      'VIB',
      'RESO',
    ],
  },
  {
    id: 6,
    name: 'TRIO',
    short: 'TRI',
    desc: 'Triple-oscillator ensemble',
    eLabels: [
      'OSC1',
      'OSC2',
      'OSC3',
      'SPREAD',
      'CUTOFF',
      'RESO',
      'FM',
      'DRIVE',
    ],
  },
  {
    id: 7,
    name: 'DRAWBAR',
    short: 'ORG',
    desc: 'Tonewheel & reed organ',
    eLabels: ["16'", "8'", '5 1/3', "4'", '2 2/3', "2'", 'PERC', 'CLICK'],
  },
  {
    id: 8,
    name: 'GRAIN',
    short: 'GRN',
    desc: 'Granular texture clouds',
    eLabels: ['SRC', 'POS', 'SIZE', 'DENS', 'SPRAY', 'PITCH', 'FREEZE', 'TONE'],
  },
  {
    id: 9,
    name: 'FM6',
    short: 'FM6',
    desc: '6-operator FM / DX synthesizer',
    eLabels: [
      'PATCH',
      'ALGO',
      'INDEX',
      'BRIGHT',
      'TIME',
      'FBACK',
      'DETUNE',
      'LEVEL',
    ],
  },
  {
    id: 10,
    name: 'PHYS',
    short: 'PHY',
    desc: 'Physical model: Tar, Oud, Ney, Santur, Qanun',
    eLabels: [
      'MODEL',
      'EXCITE',
      'DAMP',
      'BODY',
      'SYMP',
      'BREATH',
      'VIB',
      'TONE',
    ],
  },
  {
    id: 11,
    name: 'NOISE',
    short: 'NOS',
    desc: 'Filtered noise & percussion textures',
    eLabels: ['COLOR', 'CUTOFF', 'RESO', 'RATE', 'BITS', 'ENV', 'MOD', 'DRIVE'],
  },
  {
    id: 12,
    name: 'OBV',
    short: 'OBV',
    desc: 'Classic poly wavetable bank',
    eLabels: ['PROG', 'CUTOFF', 'RESO', 'ENV', 'DETUNE', 'PW', 'DRIVE', 'SUB'],
  },
]

export interface EastPreset {
  engine: number
  name: string
  family: string
  presetIdx: number
}

/** Exact 50 BK_EAST presets matching project/firmware/src/ui.c:1120–1134 */
export const EAST_PRESETS: EastPreset[] = [
  /* PHYS (18) */
  { engine: 10, name: 'PERSIAN TAR', family: 'Plucked', presetIdx: 0 },
  { engine: 10, name: 'SETAR', family: 'Plucked', presetIdx: 1 },
  { engine: 10, name: 'SANTUR', family: 'Struck', presetIdx: 2 },
  { engine: 10, name: 'BARBAT OUD', family: 'Plucked', presetIdx: 3 },
  { engine: 10, name: '16C CHANG', family: 'Harp', presetIdx: 4 },
  { engine: 10, name: 'OTT TANBUR', family: 'Plucked', presetIdx: 5 },
  { engine: 10, name: 'BAGLAMA', family: 'Plucked', presetIdx: 6 },
  { engine: 10, name: 'QANUN', family: 'Plucked', presetIdx: 7 },
  { engine: 10, name: 'KAMANCHEH', family: 'Bowed', presetIdx: 8 },
  { engine: 10, name: 'KEMENCHE', family: 'Bowed', presetIdx: 9 },
  { engine: 10, name: '16C REBAB', family: 'Bowed', presetIdx: 10 },
  { engine: 10, name: 'YAYLI TNB', family: 'Bowed', presetIdx: 11 },
  { engine: 10, name: 'PERSIAN NEY', family: 'Wind', presetIdx: 12 },
  { engine: 10, name: 'TURK NEY', family: 'Wind', presetIdx: 13 },
  { engine: 10, name: 'DUDUK', family: 'Wind', presetIdx: 14 },
  { engine: 10, name: '16C ZURNA', family: 'Wind', presetIdx: 15 },
  { engine: 10, name: 'TOMBAK PM', family: 'Perc', presetIdx: 16 },
  { engine: 10, name: 'DAF FRAME', family: 'Perc', presetIdx: 17 },
  /* FM6 (6) */
  { engine: 9, name: 'ELEC SAZ', family: 'FM', presetIdx: 0 },
  { engine: 9, name: 'QANUN FM', family: 'FM', presetIdx: 1 },
  { engine: 9, name: 'SANTUR FM', family: 'FM', presetIdx: 2 },
  { engine: 9, name: '70S TEHRAN', family: 'FM', presetIdx: 3 },
  { engine: 9, name: 'MAQAM BELL', family: 'FM', presetIdx: 4 },
  { engine: 9, name: 'OUD FM', family: 'FM', presetIdx: 5 },
  /* ANALOG (4) */
  { engine: 0, name: 'ORIENT LD', family: 'Synth', presetIdx: 0 },
  { engine: 0, name: 'ARAB STR', family: 'Synth', presetIdx: 1 },
  { engine: 0, name: 'PSYCH BASS', family: 'Synth', presetIdx: 2 },
  { engine: 0, name: 'DEM DRONE', family: 'Synth', presetIdx: 3 },
  /* FORMANT (3) */
  { engine: 5, name: 'NEY BREATH', family: 'Vocal', presetIdx: 0 },
  { engine: 5, name: 'SUFI CHOIR', family: 'Vocal', presetIdx: 1 },
  { engine: 5, name: 'TAQSIM PAD', family: 'Vocal', presetIdx: 2 },
  /* SAMPLE (12) */
  { engine: 4, name: 'TAR SMP', family: 'Sample', presetIdx: 0 },
  { engine: 4, name: 'BARBAT OUD', family: 'Sample', presetIdx: 1 },
  { engine: 4, name: 'SANTUR SMP', family: 'Sample', presetIdx: 2 },
  { engine: 4, name: 'PERS NEY', family: 'Sample', presetIdx: 3 },
  { engine: 4, name: 'QANUN SMP', family: 'Sample', presetIdx: 4 },
  { engine: 4, name: 'KAMAN SMP', family: 'Sample', presetIdx: 5 },
  { engine: 4, name: 'EAST KIT', family: 'Sample', presetIdx: 6 },
  { engine: 4, name: 'DEEP OUD', family: 'Sample', presetIdx: 7 },
  { engine: 4, name: 'DUST SNTR', family: 'Sample', presetIdx: 8 },
  { engine: 4, name: 'SUFI NEY', family: 'Sample', presetIdx: 9 },
  { engine: 4, name: 'SETAR SMP', family: 'Sample', presetIdx: 10 },
  { engine: 4, name: 'REBAB SMP', family: 'Sample', presetIdx: 11 },
  /* GRAIN (7) */
  { engine: 8, name: 'OUD CLOUD', family: 'Grain', presetIdx: 0 },
  { engine: 8, name: 'SANTUR HAZE', family: 'Grain', presetIdx: 1 },
  { engine: 8, name: 'NEY DUST', family: 'Grain', presetIdx: 2 },
  { engine: 8, name: 'QANUN CLD', family: 'Grain', presetIdx: 3 },
  { engine: 8, name: 'DEM DRONE', family: 'Grain', presetIdx: 4 },
  { engine: 8, name: 'SNTR FREEZE', family: 'Grain', presetIdx: 5 },
  { engine: 8, name: 'QANUN SHM', family: 'Grain', presetIdx: 6 },
]

export const DRUM_KITS = [
  { id: 'PERSIAN', label: 'PERSIAN', desc: 'Tombak & Daf frame drum' },
  { id: 'OTTOMAN', label: 'OTTOMAN', desc: 'Kudüm & brass zils' },
  { id: 'ARABIC', label: 'ARABIC', desc: 'Darbuka & Riq tambourine' },
  { id: 'USR1', label: 'USR1', desc: 'Custom user kit slot 1' },
  { id: 'USR2', label: 'USR2', desc: 'Custom user kit slot 2' },
  { id: 'USR3', label: 'USR3', desc: 'Custom user kit slot 3' },
  { id: 'USR4', label: 'USR4', desc: 'Custom user kit slot 4' },
] as const

export const DRUM_LANE_NAMES = [
  'TOM/DUM',
  'BAK/TAK',
  'DAF/RIQ',
  'KA/RIM',
  'ZILS',
  'CHAK',
  'LOW',
  'MID',
  'HI',
  'CLAP',
  'SHAKE',
  'BELL',
  'BEND',
  'ROLL',
  'FX1',
  'FX2',
] as const

export const USUL_GROOVES: UsulGroove[] = [
  {
    id: 'tasnif4',
    name: 'Tasnif (4/4)',
    meter: '4/4',
    steps: 16,
    tradition: 'Persian',
    dum: [0, 6, 8],
    tak: [4, 12],
    ka: [2, 3, 7, 10, 14, 15],
    hat: [4, 12],
  },
  {
    id: 'reng68',
    name: 'Shirin Reng (6/8)',
    meter: '6/8',
    steps: 12,
    tradition: 'Persian',
    dum: [0, 6],
    tak: [3, 9, 10],
    ka: [2, 5, 8, 11],
    hat: [1, 4, 7, 10],
  },
  {
    id: 'aksak10',
    name: 'Aksak Semai (10/8)',
    meter: '10/8',
    steps: 20,
    tradition: 'Ottoman',
    dum: [0, 10, 12],
    tak: [6, 16],
    ka: [4, 8, 14, 18],
    hat: [2, 6, 10, 14, 18],
  },
  {
    id: 'aksak98',
    name: 'Aksak / Karsilama (9/8)',
    meter: '9/8',
    steps: 18,
    tradition: 'Turkish',
    dum: [0, 4, 8],
    tak: [12, 16],
    ka: [2, 6, 10, 14],
    hat: [0, 4, 8, 12, 14],
  },
  {
    id: 'maqsum',
    name: 'Maqsum (4/4)',
    meter: '4/4',
    steps: 16,
    tradition: 'Arabic',
    dum: [0, 8],
    tak: [4, 10, 12],
    ka: [2, 6, 14],
    hat: [0, 4, 8, 12],
  },
  {
    id: 'saidi',
    name: 'Saidi (4/4)',
    meter: '4/4',
    steps: 16,
    tradition: 'Arabic',
    dum: [0, 8, 10],
    tak: [4, 12],
    ka: [2, 6, 14],
    hat: [4, 12],
  },
  {
    id: 'malfuf',
    name: 'Malfuf / Longa (2/4)',
    meter: '2/4',
    steps: 8,
    tradition: 'Arabic',
    dum: [0],
    tak: [3, 6],
    ka: [1, 2, 4, 5, 7],
    hat: [3, 6],
  },
  {
    id: 'masmudi',
    name: 'Masmudi (8/4)',
    meter: '8/4',
    steps: 16,
    tradition: 'Arabic',
    dum: [0, 2, 8],
    tak: [4, 12],
    ka: [6, 10, 14, 15],
    hat: [4, 8, 12],
  },
]

function makeDefaultGlobals(
  overrides: Partial<GlobalSettings> = {},
): GlobalSettings {
  return {
    bpm: 76,
    swing: 0,
    hkey: 0,
    hscl: 61,
    tmode: 0,
    tune: 0,
    dtime: 46,
    dfdbk: 34,
    dcolor: 68,
    dmix: 28,
    rsize: 62,
    rdamp: 44,
    crate: 30,
    cdepth: 22,
    dust: 0,
    duck: 0,
    filt: 0,
    sync: 0,
    clkOut: false,
    bendRange: 2,
    midiCh: [1, 2, 3, 10, 5, 6, 7, 8],
    fxCh: 0,
    drMap: 0,
    backlight: 85,
    palette: 'isfahan',
    patQ: 0,
    ...overrides,
  }
}

export function makeEmptyTrack(
  id: number,
  name: string,
  isDrum = false,
): TrackState {
  return {
    id,
    name,
    isDrum,
    engine: isDrum ? 4 : 10,
    preset: 0,
    kitName: isDrum ? 'PERSIAN' : undefined,
    level: isDrum ? 94 : 96,
    pan: 0,
    mute: false,
    solo: false,
    rev: isDrum ? 24 : 42,
    dly: isDrum ? 8 : 26,
    chor: 12,
    dist: 0,
    tflt: 0,
    atk: 10,
    dec: 42,
    sus: 70,
    rel: 38,
    lrate: 32,
    ldFlt: 0,
    ldPit: 0,
    glide: 0,
    root: 0,
    scale: 61,
    tmode: 0,
    quant: 2,
    chord: 0,
    slen: isDrum ? 16 : 64,
    sdiv: 0,
    swing: 0,
    sgate: 75,
    e: [64, 64, 64, 64, 64, 64, 64, 64],
    inflect: 0,
    dem: false,
    steps: Array.from({ length: NSTEP }, emptyNoteStep),
    dsteps: Array.from({ length: NSTEP }, emptyDrumStep),
    locks: [],
    micro: new Array<number>(NSTEP).fill(0),
    fill: new Array<number>(NSTEP).fill(0),
  }
}

function setSeqNotes(
  t: TrackState,
  seq: number[],
  vel = 96,
  legatoAfterTie = false,
): void {
  for (let s = 0; s < Math.min(NSTEP, seq.length); s++) {
    const n = seq[s]
    if (n === 0) {
      t.steps[s] = { time: 2, notes: [], vel: 0, lvl: 0, flags: 0, rat: 0 }
    } else if (n === 1) {
      t.steps[s] = emptyNoteStep()
    } else if (n >= 24) {
      const leg = legatoAfterTie && s > 0 && seq[s - 1] === 0 ? 1 : 0
      t.steps[s] = {
        time: 1,
        notes: [n],
        vel,
        lvl: s % 8 === 0 ? 3 : s % 4 === 0 ? 2 : 1,
        flags: leg,
        rat: 0,
      }
    }
  }
}

function applyDrumHits(t: TrackState, hits: [number, number, number][]): void {
  for (const [step, lane, lvl] of hits) {
    if (step >= 0 && step < NSTEP && lane >= 0 && lane < 16) {
      t.dsteps[step].on |= 1 << lane
      t.dsteps[step].lvl[lane] = lvl
    }
  }
}

function buildKhoobShod(): CompanionProject {
  const tar = makeEmptyTrack(0, 'TAR SMP', false)
  tar.engine = 4
  tar.preset = 0
  tar.level = 96
  tar.pan = -18
  tar.slen = 64
  setSeqNotes(
    tar,
    [
      48, 55, 60, 63, 55, 60, 63, 55, 49, 56, 61, 65, 56, 61, 65, 56, 53, 60,
      65, 68, 60, 65, 68, 60, 46, 53, 58, 61, 53, 58, 61, 53, 49, 56, 61, 65,
      56, 61, 65, 56, 48, 55, 60, 63, 55, 60, 63, 55, 46, 53, 58, 61, 49, 56,
      61, 65, 48, 55, 60, 63, 60, 55, 60, 55,
    ],
    90,
  )

  const ney = makeEmptyTrack(1, 'PERS NEY', false)
  ney.engine = 4
  ney.preset = 3
  ney.level = 108
  ney.pan = 8
  ney.slen = 64
  ney.quant = 3
  ney.rev = 58
  ney.dly = 38
  setSeqNotes(
    ney,
    [
      67, 0, 0, 68, 67, 0, 65, 0, 63, 0, 65, 0, 63, 0, 61, 0, 68, 0, 0, 70, 72,
      0, 70, 0, 68, 0, 67, 0, 65, 0, 63, 0, 65, 0, 0, 67, 68, 0, 67, 0, 65, 0,
      63, 0, 61, 0, 60, 0, 63, 0, 65, 0, 63, 0, 61, 0, 61, 0, 63, 0, 61, 0, 60,
      0,
    ],
    102,
    true,
  )
  /* Gentle filter breathing automation curve (smooth slide locks) */
  ney.locks = [
    { step: 0, param: 50, value: -16, slide: true },
    { step: 16, param: 50, value: 12, slide: true },
    { step: 32, param: 50, value: -6, slide: true },
    { step: 48, param: 50, value: -20, slide: true },
  ]

  const oud = makeEmptyTrack(2, 'BARBAT OUD', false)
  oud.engine = 4
  oud.preset = 1
  oud.level = 100
  oud.pan = -8
  oud.slen = 64
  const oudRoots = [
    48, 43, 49, 44, 41, 48, 46, 41, 49, 44, 48, 43, 46, 49, 48, 43,
  ]
  const oudSeq: number[] = []
  oudRoots.forEach((r) => oudSeq.push(r, 0, 0, 0))
  setSeqNotes(oud, oudSeq, 102)

  const drums = makeEmptyTrack(3, 'TOMBAK/DAF', true)
  drums.kitName = 'PERSIAN'
  drums.slen = 16
  drums.level = 94
  applyDrumHits(drums, [
    [0, 0, 3],
    [2, 3, 0],
    [3, 3, 0],
    [4, 1, 2],
    [4, 2, 0],
    [6, 0, 2],
    [7, 3, 0],
    [8, 0, 3],
    [10, 3, 0],
    [12, 1, 2],
    [12, 2, 0],
    [14, 3, 1],
    [15, 3, 0],
  ])

  const santur = makeEmptyTrack(4, 'SANTUR SMP', false)
  santur.engine = 4
  santur.preset = 2
  santur.level = 86
  santur.pan = 24
  santur.slen = 64
  santur.rev = 56
  setSeqNotes(
    santur,
    [
      1, 1, 1, 1, 1, 1, 75, 1, 72, 1, 77, 1, 73, 1, 80, 1, 1, 1, 1, 1, 1, 1, 80,
      1, 77, 1, 73, 1, 70, 1, 77, 1, 1, 1, 1, 1, 1, 1, 73, 1, 77, 1, 79, 1, 75,
      1, 72, 1, 1, 1, 1, 1, 1, 1, 73, 1, 77, 1, 75, 1, 72, 1, 79, 1,
    ],
    86,
  )

  const kaman = makeEmptyTrack(5, 'KAMAN SMP', false)
  kaman.engine = 4
  kaman.preset = 5
  kaman.level = 92
  kaman.pan = -22
  kaman.slen = 64
  kaman.quant = 3
  setSeqNotes(
    kaman,
    [
      1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 65, 0, 0, 0, 67, 0, 0, 0,
      68, 0, 0, 0, 67, 0, 0, 0, 68, 0, 0, 0, 67, 0, 0, 0, 65, 0, 0, 0, 63, 0, 0,
      0, 61, 0, 0, 0, 63, 0, 0, 0, 61, 0, 0, 0, 60, 0, 0, 0,
    ],
    94,
    true,
  )

  const t7 = makeEmptyTrack(6, 'PERSIAN TAR', false)
  t7.engine = 10
  t7.preset = 0
  t7.level = 92
  t7.slen = 64

  const t8 = makeEmptyTrack(7, 'ARABIC KIT', true)
  t8.kitName = 'ARABIC'
  t8.slen = 16
  t8.level = 84

  return {
    id: 'builtin-khoob-shod',
    name: 'Khoob Shod',
    description: 'Homayoun Shajarian inspired — C Bayat-e Kord, 76 BPM',
    tradition: 'Persian',
    updatedAt: Date.now(),
    globals: makeDefaultGlobals({ bpm: 76, hkey: 0, hscl: 61, tmode: 0 }),
    tracks: [tar, ney, oud, drums, santur, kaman, t7, t8],
    selectedTrack: 1,
  }
}

function makeSimplePiece(
  id: string,
  name: string,
  description: string,
  tradition: string,
  bpm: number,
  root: number,
  scale: number,
  leadSeq: number[],
  bassSeq: number[],
  arpSeq: number[],
  grooveId: string,
  kitName: string,
): CompanionProject {
  const tar = makeEmptyTrack(0, 'TAR/OUD', false)
  tar.root = root
  tar.scale = scale
  tar.slen = arpSeq.length
  setSeqNotes(tar, arpSeq, 86)

  const ney = makeEmptyTrack(1, 'LEAD NEY', false)
  ney.engine = 4
  ney.preset = 3
  ney.root = root
  ney.scale = scale
  ney.quant = 3
  ney.slen = leadSeq.length
  ney.level = 106
  setSeqNotes(ney, leadSeq, 102, true)

  const bass = makeEmptyTrack(2, 'BARBAT', false)
  bass.engine = 4
  bass.preset = 1
  bass.root = root
  bass.scale = scale
  bass.slen = bassSeq.length
  setSeqNotes(bass, bassSeq, 98)

  const groove = USUL_GROOVES.find((g) => g.id === grooveId) || USUL_GROOVES[0]
  const drums = makeEmptyTrack(3, kitName, true)
  drums.kitName = kitName
  drums.slen = groove.steps
  groove.dum.forEach((s) => applyDrumHits(drums, [[s, 0, 3]]))
  groove.tak.forEach((s) => applyDrumHits(drums, [[s, 1, 2]]))
  groove.ka.forEach((s) => applyDrumHits(drums, [[s, 3, 1]]))
  groove.hat.forEach((s) => applyDrumHits(drums, [[s, 2, 0]]))

  const santur = makeEmptyTrack(4, 'SANTUR', false)
  santur.engine = 4
  santur.preset = 2
  santur.root = root
  santur.scale = scale
  santur.slen = leadSeq.length
  santur.level = 78
  santur.pan = 20

  const kaman = makeEmptyTrack(5, 'KAMAN', false)
  kaman.engine = 4
  kaman.preset = 5
  kaman.root = root
  kaman.scale = scale
  kaman.slen = leadSeq.length
  kaman.level = 82

  const t7 = makeEmptyTrack(6, 'PHYS SOLO', false)
  t7.root = root
  t7.scale = scale
  t7.slen = 32

  const t8 = makeEmptyTrack(7, 'AUX KIT', true)
  t8.kitName = 'OTTOMAN'
  t8.slen = 16

  return {
    id,
    name,
    description,
    tradition,
    updatedAt: Date.now(),
    globals: makeDefaultGlobals({ bpm, hkey: root, hscl: scale, tmode: 0 }),
    tracks: [tar, ney, bass, drums, santur, kaman, t7, t8],
    selectedTrack: 1,
  }
}

export const BUILTIN_SEQUENCES: CompanionProject[] = [
  buildKhoobShod(),
  makeSimplePiece(
    'builtin-morghe-sahar',
    'Morghe Sahar',
    'Classic Persian ballad — G Mahur, 84 BPM',
    'Persian',
    84,
    7,
    20,
    [
      67, 0, 71, 0, 74, 0, 72, 71, 69, 0, 71, 0, 67, 0, 1, 1, 74, 0, 76, 0, 74,
      72, 71, 0, 69, 0, 67, 0, 67, 0, 1, 1,
    ],
    [
      43, 0, 0, 0, 50, 0, 0, 0, 48, 0, 0, 0, 43, 0, 0, 0, 50, 0, 0, 0, 48, 0, 0,
      0, 43, 0, 50, 0, 43, 0, 0, 0,
    ],
    [
      55, 59, 62, 59, 55, 62, 67, 62, 57, 60, 64, 60, 55, 59, 62, 59, 50, 55,
      59, 55, 48, 55, 60, 55, 55, 59, 62, 59, 55, 50, 55, 50,
    ],
    'tasnif4',
    'PERSIAN',
  ),
  makeSimplePiece(
    'builtin-soltan',
    'Soltan-e Ghalbha',
    'Nostalgic Iranian melody — C Homayoun/Nava, 92 BPM',
    'Persian',
    92,
    0,
    19,
    [
      60, 0, 64, 65, 67, 0, 68, 67, 65, 0, 64, 0, 62, 0, 1, 1, 65, 0, 67, 68,
      72, 0, 70, 68, 67, 0, 65, 64, 60, 0, 1, 1,
    ],
    [
      48, 0, 0, 0, 55, 0, 0, 0, 53, 0, 0, 0, 48, 0, 0, 0, 41, 0, 0, 0, 48, 0, 0,
      0, 43, 0, 0, 0, 48, 0, 0, 0,
    ],
    [
      48, 55, 60, 55, 48, 55, 64, 55, 41, 48, 53, 48, 43, 50, 55, 50, 41, 48,
      53, 48, 48, 55, 60, 55, 43, 50, 55, 50, 48, 55, 60, 55,
    ],
    'tasnif4',
    'PERSIAN',
  ),
  makeSimplePiece(
    'builtin-shirin-reng',
    'Shirin Reng 6/8',
    'Joyful Persian dance — D Shur, 118 BPM',
    'Persian',
    118,
    2,
    16,
    [
      62, 65, 67, 65, 64, 62, 67, 69, 67, 65, 64, 62, 69, 70, 69, 67, 65, 64,
      62, 1, 65, 64, 62, 1,
    ],
    [
      50, 0, 0, 45, 0, 0, 50, 0, 0, 53, 0, 0, 50, 0, 0, 55, 0, 0, 45, 0, 0, 50,
      0, 0,
    ],
    [
      50, 57, 62, 57, 50, 57, 53, 57, 60, 57, 53, 57, 50, 57, 62, 57, 55, 58,
      45, 52, 57, 52, 50, 57,
    ],
    'reng68',
    'PERSIAN',
  ),
  makeSimplePiece(
    'builtin-samai-bayati',
    "Sama'i Bayati 10/8",
    'Classical Ottoman/Arabic form — D Bayati, 108 BPM',
    'Ottoman',
    108,
    2,
    57,
    [62, 0, 64, 65, 67, 0, 69, 0, 67, 65, 64, 0, 62, 0, 65, 64, 62, 0, 1, 1],
    [50, 0, 0, 0, 0, 0, 45, 0, 0, 0, 50, 0, 0, 0, 45, 0, 50, 0, 0, 0],
    [
      50, 57, 62, 57, 50, 57, 55, 62, 57, 55, 50, 57, 62, 57, 45, 52, 50, 57,
      50, 57,
    ],
    'aksak10',
    'OTTOMAN',
  ),
  makeSimplePiece(
    'builtin-longa-hijaz',
    'Longa Hijaz 2/4',
    'Energetic Arabic dance — D Hijaz, 132 BPM',
    'Arabic',
    132,
    2,
    58,
    [62, 66, 67, 69, 67, 66, 63, 62, 69, 70, 69, 67, 66, 63, 62, 1],
    [50, 0, 45, 0, 50, 0, 55, 0, 50, 0, 45, 0, 50, 0, 50, 0],
    [50, 57, 62, 66, 67, 66, 62, 57, 50, 57, 62, 69, 67, 63, 62, 57],
    'malfuf',
    'ARABIC',
  ),
  makeSimplePiece(
    'builtin-aksak-taqsim',
    'Aksak Taqsīm 9/8',
    'Turkish improvisation groove — D Hicaz, 96 BPM',
    'Turkish',
    96,
    2,
    33,
    [62, 0, 63, 0, 66, 67, 0, 69, 0, 67, 66, 0, 63, 0, 62, 0, 1, 1],
    [50, 0, 0, 0, 45, 0, 0, 0, 50, 0, 0, 0, 55, 0, 45, 0, 50, 0],
    [50, 57, 62, 57, 50, 57, 62, 66, 50, 57, 62, 57, 55, 58, 45, 52, 50, 57],
    'aksak98',
    'OTTOMAN',
  ),
]

export function getDefaultProject(): CompanionProject {
  return structuredClone(BUILTIN_SEQUENCES[0])
}
