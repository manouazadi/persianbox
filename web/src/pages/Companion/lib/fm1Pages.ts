/* SPDX-License-Identifier: GPL-3.0-only */
/**
 * Authentic M-VAVE FM-1 / PersianBox 8-family hardware page architecture mapped
 * directly to the 4 color-coded rotary arc encoders (K1–K4), OLED visualizers,
 * and context-linked bottom thumb performance deck.
 */
import { ENGINES } from './presetsLibrary'
import { CHORD_MODES, MAQAM_SCALES, NOTE_LABELS, TUNING_MODES } from './scales'
import type { useCompanionStore } from './store'
import { G, P } from './types'

export type Store = ReturnType<typeof useCompanionStore>

export type Fm1FamilyId =
  'TRK' | 'SEL' | 'EDIT' | 'ENV' | 'LFO' | 'FX' | 'SEQ' | 'SAVE'

export type ThumbDeckMode = 'KEYS' | 'STEPS' | 'TRACKS' | 'FX'

export type OledVizMode =
  'scale' | 'adsr' | 'lfo' | 'tracks' | 'steps' | 'spectrum'

export interface Fm1KnobSpec {
  key: string
  label: (store: Store) => string
  min: number
  max: number
  defaultVal: number
  get: (store: Store) => number
  set: (store: Store, value: number) => void
  fmt: (value: number, store: Store) => string
}

export interface Fm1PageSpec {
  title: string
  viz: OledVizMode
  knobs: [Fm1KnobSpec, Fm1KnobSpec, Fm1KnobSpec, Fm1KnobSpec]
}

export interface Fm1FamilySpec {
  id: Fm1FamilyId
  label: string
  defaultDeck: ThumbDeckMode
  pages: Fm1PageSpec[]
}

const DIV_NAMES = ['1/16', '1/8', '1/16T', '1/32'] as const
const QUANT_NAMES = ['OFF', '12TET', 'SCALE', 'ORIENT'] as const
const SYNC_NAMES = ['INT', 'MIDI', 'AUTO'] as const
const PATQ_NAMES = ['LOOP', '1 BAR', '2 BAR', '4 BAR'] as const

const fmtPan = (v: number): string =>
  v === 0 ? 'C' : v < 0 ? `L${-v}` : `R${v}`
const fmtFilter = (v: number): string =>
  v === 0 ? 'OFF' : v < 0 ? `LP${-v}` : `HP${v}`
const fmtScale = (v: number): string => {
  const s = MAQAM_SCALES[Math.max(0, Math.min(75, v))]
  return s ? s.name.slice(0, 7) : String(v)
}

export function triggerHaptic(ms = 4): void {
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.vibrate === 'function'
  ) {
    try {
      navigator.vibrate(ms)
    } catch {
      /* ignore */
    }
  }
}

function makeMacroKnob(idx: number): Fm1KnobSpec {
  return {
    key: `e${idx}`,
    label: (s: Store): string =>
      (ENGINES.find((e) => e.id === s.selectedTrack.engine) || ENGINES[10])
        .eLabels[idx],
    min: 0,
    max: 127,
    defaultVal: 64,
    get: (s: Store): number => s.selectedTrack.e[idx] ?? 64,
    set: (s: Store, v: number): void =>
      s.updateTrack(
        s.selectedTrack.id,
        (x) => {
          x.e[idx] = v
          return x
        },
        [P.E0 + idx, v],
      ),
    fmt: (v: number): string => String(v),
  }
}

export const FM1_FAMILIES: Record<Fm1FamilyId, Fm1FamilySpec> = {
  TRK: {
    id: 'TRK',
    label: 'TRK',
    defaultDeck: 'TRACKS',
    pages: [
      {
        title: 'TRACKS · MIX',
        viz: 'tracks',
        knobs: [
          {
            key: 'level',
            label: () => 'LEVEL',
            min: 0,
            max: 127,
            defaultVal: 96,
            get: (s) => s.selectedTrack.level,
            set: (s, v): void =>
              s.updateTrack(s.selectedTrack.id, (x) => ({ ...x, level: v }), [
                P.LEVEL,
                v,
              ]),
            fmt: (v) => String(v),
          },
          {
            key: 'pan',
            label: () => 'PAN',
            min: -64,
            max: 63,
            defaultVal: 0,
            get: (s) => s.selectedTrack.pan,
            set: (s, v): void =>
              s.updateTrack(s.selectedTrack.id, (x) => ({ ...x, pan: v }), [
                P.PAN,
                v,
              ]),
            fmt: fmtPan,
          },
          {
            key: 'slen',
            label: () => 'LEN',
            min: 4,
            max: 64,
            defaultVal: 64,
            get: (s) => s.selectedTrack.slen,
            set: (s, v): void =>
              s.updateTrack(s.selectedTrack.id, (x) => ({ ...x, slen: v }), [
                P.SLEN,
                v,
              ]),
            fmt: (v) => `${v}st`,
          },
          {
            key: 'swing',
            label: () => 'SWING',
            min: 0,
            max: 100,
            defaultVal: 0,
            get: (s) => s.selectedTrack.swing,
            set: (s, v): void =>
              s.updateTrack(s.selectedTrack.id, (x) => ({ ...x, swing: v }), [
                P.SSWING,
                v,
              ]),
            fmt: (v) => `${v}%`,
          },
        ],
      },
    ],
  },

  SEL: {
    id: 'SEL',
    label: 'SEL',
    defaultDeck: 'KEYS',
    pages: [
      {
        title: 'SEL · MAQĀM SCALE',
        viz: 'scale',
        knobs: [
          {
            key: 'root',
            label: () => 'ROOT',
            min: 0,
            max: 11,
            defaultVal: 0,
            get: (s) => s.selectedTrack.root,
            set: (s, v): void =>
              s.setScaleForAll(s.selectedTrack.scale, v, s.selectedTrack.tmode),
            fmt: (v) => NOTE_LABELS[((v % 12) + 12) % 12],
          },
          {
            key: 'scale',
            label: () => 'SCALE',
            min: 0,
            max: 75,
            defaultVal: 61,
            get: (s) => s.selectedTrack.scale,
            set: (s, v): void =>
              s.setScaleForAll(v, s.selectedTrack.root, s.selectedTrack.tmode),
            fmt: fmtScale,
          },
          {
            key: 'tmode',
            label: () => 'TUNE',
            min: 0,
            max: 2,
            defaultVal: 0,
            get: (s) => s.selectedTrack.tmode,
            set: (s, v): void =>
              s.setScaleForAll(
                s.selectedTrack.scale,
                s.selectedTrack.root,
                (v % 3) as 0 | 1 | 2,
              ),
            fmt: (v) => TUNING_MODES[v % 3]?.name ?? 'TRAD',
          },
          {
            key: 'chord',
            label: () => 'CHORD',
            min: 0,
            max: CHORD_MODES.length - 1,
            defaultVal: 0,
            get: (s) => s.selectedTrack.chord,
            set: (s, v): void =>
              s.updateTrack(s.selectedTrack.id, (x) => ({ ...x, chord: v }), [
                P.CHORD,
                v,
              ]),
            fmt: (v) => CHORD_MODES[v] ?? 'OFF',
          },
        ],
      },
      {
        title: 'SEL 2 · VOICE',
        viz: 'scale',
        knobs: [
          {
            key: 'quant',
            label: () => 'QUANT',
            min: 0,
            max: 3,
            defaultVal: 2,
            get: (s) => s.selectedTrack.quant,
            set: (s, v): void =>
              s.updateTrack(s.selectedTrack.id, (x) => ({ ...x, quant: v }), [
                P.QUANT,
                v,
              ]),
            fmt: (v) => QUANT_NAMES[v % 4],
          },
          {
            key: 'glide',
            label: () => 'GLIDE',
            min: 0,
            max: 127,
            defaultVal: 0,
            get: (s) => s.selectedTrack.glide,
            set: (s, v): void =>
              s.updateTrack(s.selectedTrack.id, (x) => ({ ...x, glide: v }), [
                P.GLIDE,
                v,
              ]),
            fmt: (v) => String(v),
          },
          {
            key: 'sgate',
            label: () => 'GATE',
            min: 10,
            max: 100,
            defaultVal: 75,
            get: (s) => s.selectedTrack.sgate,
            set: (s, v): void =>
              s.updateTrack(s.selectedTrack.id, (x) => ({ ...x, sgate: v }), [
                P.SGATE,
                v,
              ]),
            fmt: (v) => `${v}%`,
          },
          {
            key: 'sdiv',
            label: () => 'DIV',
            min: 0,
            max: 3,
            defaultVal: 0,
            get: (s) => s.selectedTrack.sdiv,
            set: (s, v): void =>
              s.updateTrack(s.selectedTrack.id, (x) => ({ ...x, sdiv: v }), [
                P.SDIV,
                v,
              ]),
            fmt: (v) => DIV_NAMES[v % 4],
          },
        ],
      },
      {
        title: 'HARMONY · SONG',
        viz: 'scale',
        knobs: [
          {
            key: 'hkey',
            label: () => 'H.KEY',
            min: 0,
            max: 11,
            defaultVal: 0,
            get: (s) => s.project.globals.hkey,
            set: (s, v): void => s.updateGlobals({ hkey: v }, G.HKEY),
            fmt: (v) => NOTE_LABELS[((v % 12) + 12) % 12],
          },
          {
            key: 'hscl',
            label: () => 'H.SCL',
            min: 0,
            max: 75,
            defaultVal: 61,
            get: (s) => s.project.globals.hscl,
            set: (s, v): void => s.updateGlobals({ hscl: v }, G.HSCL),
            fmt: fmtScale,
          },
          {
            key: 'gswing',
            label: () => 'SWING',
            min: 0,
            max: 100,
            defaultVal: 0,
            get: (s) => s.project.globals.swing,
            set: (s, v): void => s.updateGlobals({ swing: v }, G.SWING),
            fmt: (v) => `${v}%`,
          },
          {
            key: 'patq',
            label: () => 'PAT Q',
            min: 0,
            max: 3,
            defaultVal: 0,
            get: (s) => s.project.globals.patQ,
            set: (s, v): void => s.updateGlobals({ patQ: v }, G.PATQ),
            fmt: (v) => PATQ_NAMES[v % 4],
          },
        ],
      },
    ],
  },

  EDIT: {
    id: 'EDIT',
    label: 'EDIT',
    defaultDeck: 'KEYS',
    pages: [
      {
        title: 'EDIT 1 · ENGINE',
        viz: 'spectrum',
        knobs: [
          makeMacroKnob(0),
          makeMacroKnob(1),
          makeMacroKnob(2),
          makeMacroKnob(3),
        ],
      },
      {
        title: 'EDIT 2 · ENGINE',
        viz: 'spectrum',
        knobs: [
          makeMacroKnob(4),
          makeMacroKnob(5),
          makeMacroKnob(6),
          makeMacroKnob(7),
        ],
      },
      {
        title: 'EDIT 3 · VOICE',
        viz: 'spectrum',
        knobs: [
          {
            key: 'engine',
            label: () => 'ENGINE',
            min: 0,
            max: ENGINES.length - 1,
            defaultVal: 10,
            get: (s) => Math.min(ENGINES.length - 1, s.selectedTrack.engine),
            set: (s, v): void =>
              s.updateTrack(s.selectedTrack.id, (x) => ({
                ...x,
                engine: v,
              })),
            fmt: (v) => ENGINES[v]?.short ?? String(v),
          },
          {
            key: 'preset',
            label: () => 'PRESET',
            min: 0,
            max: 24,
            defaultVal: 0,
            get: (s) => s.selectedTrack.preset,
            set: (s, v): void =>
              s.updateTrack(s.selectedTrack.id, (x) => ({
                ...x,
                preset: v,
              })),
            fmt: (v) => `P${v + 1}`,
          },
          {
            key: 'glide',
            label: () => 'GLIDE',
            min: 0,
            max: 127,
            defaultVal: 0,
            get: (s) => s.selectedTrack.glide,
            set: (s, v): void =>
              s.updateTrack(s.selectedTrack.id, (x) => ({ ...x, glide: v }), [
                P.GLIDE,
                v,
              ]),
            fmt: (v) => String(v),
          },
          {
            key: 'tflt',
            label: () => 'T.FLT',
            min: -64,
            max: 63,
            defaultVal: 0,
            get: (s) => s.selectedTrack.tflt,
            set: (s, v): void =>
              s.updateTrack(s.selectedTrack.id, (x) => ({ ...x, tflt: v }), [
                P.TFLT,
                v,
              ]),
            fmt: fmtFilter,
          },
        ],
      },
    ],
  },

  ENV: {
    id: 'ENV',
    label: 'ENV',
    defaultDeck: 'KEYS',
    pages: [
      {
        title: 'ENV · AMPLITUDE',
        viz: 'adsr',
        knobs: [
          {
            key: 'atk',
            label: () => 'ATK',
            min: 0,
            max: 127,
            defaultVal: 10,
            get: (s) => s.selectedTrack.atk,
            set: (s, v): void =>
              s.updateTrack(s.selectedTrack.id, (x) => ({ ...x, atk: v }), [
                P.ATK,
                v,
              ]),
            fmt: (v) => String(v),
          },
          {
            key: 'dec',
            label: () => 'DEC',
            min: 0,
            max: 127,
            defaultVal: 42,
            get: (s) => s.selectedTrack.dec,
            set: (s, v): void =>
              s.updateTrack(s.selectedTrack.id, (x) => ({ ...x, dec: v }), [
                P.DEC,
                v,
              ]),
            fmt: (v) => String(v),
          },
          {
            key: 'sus',
            label: () => 'SUS',
            min: 0,
            max: 127,
            defaultVal: 70,
            get: (s) => s.selectedTrack.sus,
            set: (s, v): void =>
              s.updateTrack(s.selectedTrack.id, (x) => ({ ...x, sus: v }), [
                P.SUS,
                v,
              ]),
            fmt: (v) => String(v),
          },
          {
            key: 'rel',
            label: () => 'REL',
            min: 0,
            max: 127,
            defaultVal: 38,
            get: (s) => s.selectedTrack.rel,
            set: (s, v): void =>
              s.updateTrack(s.selectedTrack.id, (x) => ({ ...x, rel: v }), [
                P.REL,
                v,
              ]),
            fmt: (v) => String(v),
          },
        ],
      },
      {
        title: 'ENV · DEST / SHAPE',
        viz: 'adsr',
        knobs: [
          {
            key: 'tflt',
            label: () => 'T.FLT',
            min: -64,
            max: 63,
            defaultVal: 0,
            get: (s) => s.selectedTrack.tflt,
            set: (s, v): void =>
              s.updateTrack(s.selectedTrack.id, (x) => ({ ...x, tflt: v }), [
                P.TFLT,
                v,
              ]),
            fmt: fmtFilter,
          },
          {
            key: 'dist',
            label: () => 'DRIVE',
            min: 0,
            max: 127,
            defaultVal: 0,
            get: (s) => s.selectedTrack.dist,
            set: (s, v): void =>
              s.updateTrack(s.selectedTrack.id, (x) => ({ ...x, dist: v }), [
                P.DIST,
                v,
              ]),
            fmt: (v) => String(v),
          },
          {
            key: 'rev',
            label: () => 'REV',
            min: 0,
            max: 127,
            defaultVal: 42,
            get: (s) => s.selectedTrack.rev,
            set: (s, v): void =>
              s.updateTrack(s.selectedTrack.id, (x) => ({ ...x, rev: v }), [
                P.REV,
                v,
              ]),
            fmt: (v) => String(v),
          },
          {
            key: 'dly',
            label: () => 'DLY',
            min: 0,
            max: 127,
            defaultVal: 26,
            get: (s) => s.selectedTrack.dly,
            set: (s, v): void =>
              s.updateTrack(s.selectedTrack.id, (x) => ({ ...x, dly: v }), [
                P.DLY,
                v,
              ]),
            fmt: (v) => String(v),
          },
        ],
      },
    ],
  },

  LFO: {
    id: 'LFO',
    label: 'LFO',
    defaultDeck: 'KEYS',
    pages: [
      {
        title: 'LFO · VIBRATO & MOD',
        viz: 'lfo',
        knobs: [
          {
            key: 'lrate',
            label: () => 'RATE',
            min: 0,
            max: 127,
            defaultVal: 32,
            get: (s) => s.selectedTrack.lrate,
            set: (s, v): void =>
              s.updateTrack(s.selectedTrack.id, (x) => ({ ...x, lrate: v }), [
                P.LRATE,
                v,
              ]),
            fmt: (v) => String(v),
          },
          {
            key: 'ldFlt',
            label: () => 'FLT DEP',
            min: -64,
            max: 63,
            defaultVal: 0,
            get: (s) => s.selectedTrack.ldFlt,
            set: (s, v): void =>
              s.updateTrack(s.selectedTrack.id, (x) => ({ ...x, ldFlt: v }), [
                P.LD_FLT,
                v,
              ]),
            fmt: (v) => (v > 0 ? `+${v}` : String(v)),
          },
          {
            key: 'ldPit',
            label: () => 'PIT DEP',
            min: -64,
            max: 63,
            defaultVal: 0,
            get: (s) => s.selectedTrack.ldPit,
            set: (s, v): void =>
              s.updateTrack(s.selectedTrack.id, (x) => ({ ...x, ldPit: v }), [
                P.LD_PIT,
                v,
              ]),
            fmt: (v) => (v > 0 ? `+${v}` : String(v)),
          },
          {
            key: 'chor',
            label: () => 'CHOR',
            min: 0,
            max: 127,
            defaultVal: 12,
            get: (s) => s.selectedTrack.chor,
            set: (s, v): void =>
              s.updateTrack(s.selectedTrack.id, (x) => ({ ...x, chor: v }), [
                P.CHOR,
                v,
              ]),
            fmt: (v) => String(v),
          },
        ],
      },
    ],
  },

  FX: {
    id: 'FX',
    label: 'FX',
    defaultDeck: 'FX',
    pages: [
      {
        title: 'FX · TRACK SENDS',
        viz: 'spectrum',
        knobs: [
          {
            key: 'dist',
            label: () => 'DIST',
            min: 0,
            max: 127,
            defaultVal: 0,
            get: (s) => s.selectedTrack.dist,
            set: (s, v): void =>
              s.updateTrack(s.selectedTrack.id, (x) => ({ ...x, dist: v }), [
                P.DIST,
                v,
              ]),
            fmt: (v) => String(v),
          },
          {
            key: 'chor',
            label: () => 'CHOR',
            min: 0,
            max: 127,
            defaultVal: 12,
            get: (s) => s.selectedTrack.chor,
            set: (s, v): void =>
              s.updateTrack(s.selectedTrack.id, (x) => ({ ...x, chor: v }), [
                P.CHOR,
                v,
              ]),
            fmt: (v) => String(v),
          },
          {
            key: 'dly',
            label: () => 'DLY',
            min: 0,
            max: 127,
            defaultVal: 26,
            get: (s) => s.selectedTrack.dly,
            set: (s, v): void =>
              s.updateTrack(s.selectedTrack.id, (x) => ({ ...x, dly: v }), [
                P.DLY,
                v,
              ]),
            fmt: (v) => String(v),
          },
          {
            key: 'rev',
            label: () => 'REV',
            min: 0,
            max: 127,
            defaultVal: 42,
            get: (s) => s.selectedTrack.rev,
            set: (s, v): void =>
              s.updateTrack(s.selectedTrack.id, (x) => ({ ...x, rev: v }), [
                P.REV,
                v,
              ]),
            fmt: (v) => String(v),
          },
        ],
      },
      {
        title: 'FX · FILTER & BUS',
        viz: 'spectrum',
        knobs: [
          {
            key: 'tflt',
            label: () => 'T.FLT',
            min: -64,
            max: 63,
            defaultVal: 0,
            get: (s) => s.selectedTrack.tflt,
            set: (s, v): void =>
              s.updateTrack(s.selectedTrack.id, (x) => ({ ...x, tflt: v }), [
                P.TFLT,
                v,
              ]),
            fmt: fmtFilter,
          },
          {
            key: 'dust',
            label: () => 'DUST',
            min: 0,
            max: 127,
            defaultVal: 0,
            get: (s) => s.project.globals.dust,
            set: (s, v): void => s.updateGlobals({ dust: v }, G.DUST),
            fmt: (v) => String(v),
          },
          {
            key: 'duck',
            label: () => 'DUCK',
            min: 0,
            max: 127,
            defaultVal: 0,
            get: (s) => s.project.globals.duck,
            set: (s, v): void => s.updateGlobals({ duck: v }, G.DUCK),
            fmt: (v) => String(v),
          },
          {
            key: 'mfilt',
            label: () => 'M.FLT',
            min: -64,
            max: 63,
            defaultVal: 0,
            get: (s) => s.project.globals.filt,
            set: (s, v): void => s.updateGlobals({ filt: v }, G.FILT),
            fmt: fmtFilter,
          },
        ],
      },
      {
        title: 'FX · MASTER DELAY',
        viz: 'spectrum',
        knobs: [
          {
            key: 'dtime',
            label: () => 'D.TIME',
            min: 0,
            max: 127,
            defaultVal: 46,
            get: (s) => s.project.globals.dtime,
            set: (s, v): void => s.updateGlobals({ dtime: v }, G.DTIME),
            fmt: (v) => String(v),
          },
          {
            key: 'dfdbk',
            label: () => 'D.FDBK',
            min: 0,
            max: 127,
            defaultVal: 34,
            get: (s) => s.project.globals.dfdbk,
            set: (s, v): void => s.updateGlobals({ dfdbk: v }, G.DFDBK),
            fmt: (v) => String(v),
          },
          {
            key: 'dcolor',
            label: () => 'D.COL',
            min: 0,
            max: 127,
            defaultVal: 68,
            get: (s) => s.project.globals.dcolor,
            set: (s, v): void => s.updateGlobals({ dcolor: v }, G.DCOLOR),
            fmt: (v) => String(v),
          },
          {
            key: 'dmix',
            label: () => 'D.MIX',
            min: 0,
            max: 127,
            defaultVal: 28,
            get: (s) => s.project.globals.dmix,
            set: (s, v): void => s.updateGlobals({ dmix: v }, G.DMIX),
            fmt: (v) => String(v),
          },
        ],
      },
      {
        title: 'FX · REVERB / CHORUS',
        viz: 'spectrum',
        knobs: [
          {
            key: 'rsize',
            label: () => 'R.SIZE',
            min: 0,
            max: 127,
            defaultVal: 62,
            get: (s) => s.project.globals.rsize,
            set: (s, v): void => s.updateGlobals({ rsize: v }, G.RSIZE),
            fmt: (v) => String(v),
          },
          {
            key: 'rdamp',
            label: () => 'R.DAMP',
            min: 0,
            max: 127,
            defaultVal: 44,
            get: (s) => s.project.globals.rdamp,
            set: (s, v): void => s.updateGlobals({ rdamp: v }, G.RDAMP),
            fmt: (v) => String(v),
          },
          {
            key: 'crate',
            label: () => 'C.RATE',
            min: 0,
            max: 127,
            defaultVal: 30,
            get: (s) => s.project.globals.crate,
            set: (s, v): void => s.updateGlobals({ crate: v }, G.CRATE),
            fmt: (v) => String(v),
          },
          {
            key: 'cdepth',
            label: () => 'C.DEP',
            min: 0,
            max: 127,
            defaultVal: 22,
            get: (s) => s.project.globals.cdepth,
            set: (s, v): void => s.updateGlobals({ cdepth: v }, G.CDEPTH),
            fmt: (v) => String(v),
          },
        ],
      },
    ],
  },

  SEQ: {
    id: 'SEQ',
    label: 'SEQ',
    defaultDeck: 'STEPS',
    pages: [
      {
        title: 'SEQ · TIMING',
        viz: 'steps',
        knobs: [
          {
            key: 'slen',
            label: () => 'LEN',
            min: 4,
            max: 64,
            defaultVal: 64,
            get: (s) => s.selectedTrack.slen,
            set: (s, v): void =>
              s.updateTrack(s.selectedTrack.id, (x) => ({ ...x, slen: v }), [
                P.SLEN,
                v,
              ]),
            fmt: (v) => `${v}st`,
          },
          {
            key: 'sdiv',
            label: () => 'DIV',
            min: 0,
            max: 3,
            defaultVal: 0,
            get: (s) => s.selectedTrack.sdiv,
            set: (s, v): void =>
              s.updateTrack(s.selectedTrack.id, (x) => ({ ...x, sdiv: v }), [
                P.SDIV,
                v,
              ]),
            fmt: (v) => DIV_NAMES[v % 4],
          },
          {
            key: 'swing',
            label: () => 'SWING',
            min: 0,
            max: 100,
            defaultVal: 0,
            get: (s) => s.selectedTrack.swing,
            set: (s, v): void =>
              s.updateTrack(s.selectedTrack.id, (x) => ({ ...x, swing: v }), [
                P.SSWING,
                v,
              ]),
            fmt: (v) => `${v}%`,
          },
          {
            key: 'sgate',
            label: () => 'GATE',
            min: 10,
            max: 100,
            defaultVal: 75,
            get: (s) => s.selectedTrack.sgate,
            set: (s, v): void =>
              s.updateTrack(s.selectedTrack.id, (x) => ({ ...x, sgate: v }), [
                P.SGATE,
                v,
              ]),
            fmt: (v) => `${v}%`,
          },
        ],
      },
    ],
  },

  SAVE: {
    id: 'SAVE',
    label: 'SAVE',
    defaultDeck: 'TRACKS',
    pages: [
      {
        title: 'SYSTEM · FM-1',
        viz: 'tracks',
        knobs: [
          {
            key: 'bpm',
            label: () => 'BPM',
            min: 40,
            max: 220,
            defaultVal: 76,
            get: (s) => s.project.globals.bpm,
            set: (s, v): void => s.updateGlobals({ bpm: v }, G.BPM),
            fmt: (v) => String(v),
          },
          {
            key: 'bend',
            label: () => 'BEND',
            min: 1,
            max: 12,
            defaultVal: 2,
            get: (s) => s.project.globals.bendRange,
            set: (s, v): void => s.updateGlobals({ bendRange: v }, G.BEND),
            fmt: (v) => `±${v}st`,
          },
          {
            key: 'sync',
            label: () => 'SYNC',
            min: 0,
            max: 2,
            defaultVal: 0,
            get: (s) => s.project.globals.sync,
            set: (s, v): void => s.updateGlobals({ sync: v }, G.SYNC),
            fmt: (v) => SYNC_NAMES[v % 3],
          },
          {
            key: 'backlight',
            label: () => 'BACKLT',
            min: 10,
            max: 100,
            defaultVal: 85,
            get: (s) => s.project.globals.backlight,
            set: (s, v): void => s.updateGlobals({ backlight: v }),
            fmt: (v) => `${v}%`,
          },
        ],
      },
    ],
  },
}

export const FM1_FAMILY_ORDER: Fm1FamilyId[] = [
  'TRK',
  'SEL',
  'EDIT',
  'ENV',
  'LFO',
  'FX',
  'SEQ',
  'SAVE',
]
