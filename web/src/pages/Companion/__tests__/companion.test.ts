/* SPDX-License-Identifier: GPL-3.0-only */
import { describe, expect, it } from 'vitest'

import {
  CMD,
  makeMockDevice,
  parse,
  reqInflect,
  reqLockSetSlide,
  reqLockSlide,
  reqTape,
  unframe,
} from '../../Editor/lib/proto'
import { FM1_FAMILIES, FM1_FAMILY_ORDER } from '../lib/fm1Pages'
import {
  BUILTIN_SEQUENCES,
  EAST_PRESETS,
  ENGINES,
  getDefaultProject,
  USUL_GROOVES,
} from '../lib/presetsLibrary'
import {
  inScale,
  MAQAM_SCALES,
  NSCALES,
  quantizeToScale,
  scaleCentsAt,
  scaleDegrees,
} from '../lib/scales'
import {
  applyUsulGroove,
  copyBar,
  generateEuclidean,
  humanizeTrack,
  quantizeAutomationCurve,
  resizeSteps,
  reverseSteps,
  shiftSteps,
  transposeTrack,
} from '../lib/seqTools'
import {
  createInitialTapeTracks,
  dropClipAt,
  encodeWav16Stereo,
  liftClipAt,
  mixTapeToStereo,
  splitClipAt,
} from '../lib/tapeEngine'
import { PALETTES } from '../lib/themes'
import { MAX_LOCKS, P } from '../lib/types'
import {
  exportProjectMidi,
  exportProjectPbox,
  parseProjectPbox,
  vaultDelete,
  vaultList,
  vaultPut,
} from '../lib/vaultDb'

describe('PersianBox Companion scales.ts', () => {
  it('mirrors all 76 scales across 4 traditions', () => {
    expect(NSCALES).toBe(76)
    expect(MAQAM_SCALES).toHaveLength(76)
    expect(MAQAM_SCALES[0].name).toBe('CHR')
    expect(MAQAM_SCALES[16].name).toBe('SHUR')
    expect(MAQAM_SCALES[32].name).toBe('RAST')
    expect(MAQAM_SCALES[56].name).toBe('RAST-AR')
    expect(MAQAM_SCALES[61].name).toBe('KURD-AR')
  })

  it('computes microtonal cent offsets across TRAD, 24-TET, and 12-TET', () => {
    /* Persian SHUR (16) on D (2): E (4) has -50 cents koron */
    expect(scaleCentsAt(16, 2, 64, 0)).toBe(-50)
    expect(scaleCentsAt(16, 2, 64, 1)).toBe(-50)
    expect(scaleCentsAt(16, 2, 64, 2)).toBe(0)
    /* Turkish RAST (32) on C (0): D (2) is +4 cents in TRAD, 0 in 24-TET */
    expect(scaleCentsAt(32, 0, 62, 0)).toBe(4)
    expect(scaleCentsAt(32, 0, 62, 1)).toBe(0)
    expect(scaleCentsAt(32, 0, 64, 0)).toBe(-15)
    /* Persian SEGAH (17) degrees include shahid */
    const degs = scaleDegrees(17, 0, 0)
    expect(degs.some((d) => d.isShahid)).toBe(true)
    expect(inScale(61, 0, 61)).toBe(true) /* Db in C Bayat-e Kord */
    expect(quantizeToScale(61, 0, 62)).toBe(61) /* D snaps to Db or Eb */
  })
})

describe('PersianBox Companion seqTools.ts', () => {
  it('transposes, shifts, reverses, resizes, copies bars, and humanizes', () => {
    const proj = getDefaultProject()
    const ney = proj.tracks[1]
    const up = transposeTrack(ney, 12, true)
    expect(up.steps[0].notes[0]).toBe(ney.steps[0].notes[0] + 12)

    const sh = shiftSteps(ney, 1)
    expect(sh.steps[1].notes[0]).toBe(ney.steps[0].notes[0])

    const rev = reverseSteps(ney)
    expect(rev.steps[ney.slen - 1].notes[0]).toBe(ney.steps[0].notes[0])

    const halved = resizeSteps(ney, 'halve')
    expect(halved.slen).toBe(32)
    const doubled = resizeSteps(halved, 'double')
    expect(doubled.slen).toBe(64)

    const copied = copyBar(ney, 0, 1)
    expect(copied.steps[16].notes[0]).toBe(copied.steps[0].notes[0])

    const hum = humanizeTrack(ney, 10, 6, 42)
    expect(hum.micro.some((m) => m !== 0)).toBe(true)
  })

  it('generates Euclidean rhythms and Usul grooves', () => {
    const euc = generateEuclidean(5, 8, 0)
    expect(euc).toHaveLength(8)
    expect(euc.filter(Boolean)).toHaveLength(5)

    const proj = getDefaultProject()
    const drums = applyUsulGroove(
      proj.tracks[3],
      USUL_GROOVES[1],
    ) /* Reng 6/8 */
    expect(drums.slen).toBe(12)
    expect((drums.dsteps[0].on & 1) === 1).toBe(true)
  })

  it('compresses automation curves strictly within FM-1 32-lock budget', () => {
    const otherLocks = Array.from({ length: 12 }, (_, i) => ({
      step: i,
      param: P.LEVEL,
      value: 80 + i,
      slide: false,
    }))
    const curve = Array.from({ length: 64 }, (_, i) =>
      Math.round(Math.sin((i / 63) * Math.PI * 2) * 60),
    )
    const out = quantizeAutomationCurve(
      otherLocks,
      P.TFLT,
      curve,
      true,
      MAX_LOCKS,
    )
    expect(out.length).toBeLessThanOrEqual(MAX_LOCKS)
    const fltLocks = out
      .filter((l) => l.param === P.TFLT)
      .sort((a, b) => a.step - b.step)
    expect(fltLocks.length).toBe(20)
    expect(fltLocks[0].step).toBe(0)
    expect(fltLocks[fltLocks.length - 1].step).toBe(63)
    expect(fltLocks.every((l) => l.slide)).toBe(true)
  })
})

describe('PersianBox Companion presetsLibrary.ts', () => {
  it('exposes 13 engines, 50 EAST presets, and 7 classical sequences', () => {
    expect(ENGINES).toHaveLength(13)
    expect(EAST_PRESETS).toHaveLength(50)
    expect(BUILTIN_SEQUENCES).toHaveLength(7)
    const khoob = BUILTIN_SEQUENCES[0]
    expect(khoob.name).toBe('Khoob Shod')
    expect(khoob.globals.bpm).toBe(76)
    expect(khoob.globals.hscl).toBe(61)
    expect(khoob.tracks[0].slen).toBe(64)
  })
})

describe('PersianBox Companion vaultDb.ts', () => {
  it('stores, lists, deletes entries and round-trips .pbox / .mid files', async () => {
    const proj = getDefaultProject()
    await vaultPut({
      id: 'test-1',
      kind: 'song',
      name: 'Test Song',
      subtitle: '76 BPM',
      createdAt: 1,
      data: proj,
    })
    expect((await vaultList()).some((e) => e.id === 'test-1')).toBe(true)
    await vaultDelete('test-1')
    expect((await vaultList()).some((e) => e.id === 'test-1')).toBe(false)

    const pbox = exportProjectPbox(proj)
    const parsed = parseProjectPbox(pbox)
    expect(parsed.name).toBe('Khoob Shod')
    expect(parsed.tracks).toHaveLength(8)

    const midi = exportProjectMidi(proj)
    const hdr = String.fromCharCode(...midi.slice(0, 4))
    expect(hdr).toBe('MThd')
    expect(midi.length).toBeGreaterThan(100)
  })
})

describe('PersianBox 1.0.3 proto.ts helpers', () => {
  it('builds valid INFLECT, 5/6-byte LOCK_SET, and LOCK_SLIDE requests', () => {
    const [icmd, iargs] = reqInflect(1, -50, 1)
    expect(icmd).toBe(CMD.INFLECT)
    expect(iargs).toEqual([1, 14, 1])

    const [, l5] = reqLockSetSlide(0, 4, P.TFLT, 12)
    expect(l5).toHaveLength(5)
    const [, l6] = reqLockSetSlide(0, 4, P.TFLT, 12, true)
    expect(l6).toHaveLength(6)
    expect(l6[5]).toBe(1)

    const [scmd, sargs] = reqLockSlide(0, 4, P.TFLT, true)
    expect(scmd).toBe(CMD.LOCK_SLIDE)
    expect(sargs).toEqual([0, 4, P.TFLT, 1])
    expect(makeMockDevice()).toBeTruthy()
    expect(parse[CMD.INFLECT]([1, 14, 1])).toEqual({
      track: 1,
      cents: -50,
      dem: true,
    })
    expect(
      unframe([0xf0, 0x7d, 0x46, 0x4c, CMD.INFLECT, 1, 14, 1, 0xf7])?.cmd,
    ).toBe(CMD.INFLECT)
  })
})

describe('PersianBox Neo-OLED fm1Pages.ts & themes.ts', () => {
  it('defines all 8 FM-1 families with 4 K1–K4 dials per page and context-linked decks', () => {
    expect(FM1_FAMILY_ORDER).toHaveLength(8)
    expect(FM1_FAMILIES.SEQ.defaultDeck).toBe('STEPS')
    expect(FM1_FAMILIES.TRK.defaultDeck).toBe('TRACKS')
    expect(FM1_FAMILIES.SEL.defaultDeck).toBe('KEYS')
    expect(FM1_FAMILIES.FX.defaultDeck).toBe('FX')

    for (const id of FM1_FAMILY_ORDER) {
      const fam = FM1_FAMILIES[id]
      expect(fam.pages.length).toBeGreaterThanOrEqual(1)
      for (const pg of fam.pages) {
        expect(pg.knobs).toHaveLength(4)
        for (const k of pg.knobs) {
          expect(k.max).toBeGreaterThanOrEqual(k.min)
          expect(k.defaultVal).toBeGreaterThanOrEqual(k.min)
          expect(k.defaultVal).toBeLessThanOrEqual(k.max)
        }
      }
    }
  })

  it('uses pure #000000 AMOLED black across all 4 Persian palettes with K1–K4 tokens', () => {
    expect(PALETTES).toHaveLength(4)
    for (const pal of PALETTES) {
      expect(pal.vars['--pb-bg']).toBe('#000000')
      expect(pal.vars['--pb-theme-bar']).toBe('#000000')
      expect(pal.vars['--pb-k1']).toBeTruthy()
      expect(pal.vars['--pb-k2']).toBeTruthy()
      expect(pal.vars['--pb-k3']).toBeTruthy()
      expect(pal.vars['--pb-k4']).toBeTruthy()
    }
  })
})

describe('PersianBox 1.1.0 proto.ts CMD.TAPE & tapeEngine.ts', () => {
  it('builds and parses CMD.TAPE (45) requests and mock replies', () => {
    const [cmd, args] = reqTape(6, 2)
    expect(cmd).toBe(CMD.TAPE)
    expect(args).toEqual([6, 2])
    const parsed = parse[CMD.TAPE]([1, 0x05, 1, 1, 0, 0x07, 0x07, 2])
    expect(parsed).toEqual({
      play: true,
      mute: 5,
      half: true,
      rev: true,
      lofi: false,
      has: 7,
      isTape: 7,
      sel: 2,
    })
  })

  it('splits, lifts, drops clips, mixes 0.5x/2x/REV with Vinyl drive/EQ, and encodes 16-bit WAV', () => {
    const sr = 1000
    const len = 1000
    const left = new Float32Array(len)
    const right = new Float32Array(len)
    for (let i = 0; i < len; i++) {
      left[i] = Math.sin((i / sr) * Math.PI * 2 * 10) * 0.5
      right[i] = (i / len) * 0.8 - 0.4
    }
    const baseClip = {
      id: 'c1',
      startSec: 0,
      durationSec: 1,
      sampleRate: sr,
      left,
      right,
    }
    const split = splitClipAt([baseClip], 0.5)
    expect(split).toHaveLength(2)
    expect(split[0].durationSec).toBeCloseTo(0.5, 2)
    expect(split[1].startSec).toBeCloseTo(0.5, 2)

    const { clips: afterLift, lifted } = liftClipAt(split, 0.2)
    expect(lifted).not.toBeNull()
    expect(afterLift).toHaveLength(1)

    const dropped = dropClipAt(afterLift, lifted!, 1.0)
    expect(dropped).toHaveLength(2)
    expect(dropped[1].startSec).toBeCloseTo(1.0, 2)

    const tracks = createInitialTapeTracks()
    tracks[0].clips = [baseClip]

    const halfMix = mixTapeToStereo(tracks, {
      sampleRate: sr,
      startSec: 0,
      endSec: 1,
      speed: 0.5,
      reverse: false,
      vinylDrive: 0.4,
      eqLow: 3,
      eqMid: 0,
      eqHigh: -2,
    })
    expect(halfMix.left.length).toBe(2000)

    const doubleMix = mixTapeToStereo(tracks, {
      sampleRate: sr,
      startSec: 0,
      endSec: 1,
      speed: 2,
      reverse: false,
      vinylDrive: 0,
      eqLow: 0,
      eqMid: 0,
      eqHigh: 0,
    })
    expect(doubleMix.left.length).toBe(500)

    const revMix = mixTapeToStereo(tracks, {
      sampleRate: sr,
      startSec: 0,
      endSec: 1,
      speed: 1,
      reverse: true,
      vinylDrive: 0,
      eqLow: 0,
      eqMid: 0,
      eqHigh: 0,
    })
    expect(revMix.right[0]).toBeGreaterThan(
      revMix.right[revMix.right.length - 1],
    )

    const wav = encodeWav16Stereo(revMix.left, revMix.right, sr)
    expect(String.fromCharCode(...wav.slice(0, 4))).toBe('RIFF')
    expect(String.fromCharCode(...wav.slice(8, 12))).toBe('WAVE')
    expect(String.fromCharCode(...wav.slice(36, 40))).toBe('data')
    expect(wav.length).toBe(44 + revMix.left.length * 4)
  })
})
