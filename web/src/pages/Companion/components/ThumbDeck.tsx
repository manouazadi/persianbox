/* SPDX-License-Identifier: GPL-3.0-only */
/**
 * Context-linked lower Thumb Performance Deck (KEYS · STEPS · TRACKS · FX)
 * with 📌 PIN toggle, microtonal keyboard, Koron/Sori/Dem strip, 16-step LED
 * pads, T1–T8 track selector/mute matrix, and live Punch-In FX pads.
 */
import { useMemo, useState } from 'react'

import { audioPreview } from '../lib/audioPreview'
import { companionDevice } from '../lib/device'
import { triggerHaptic, type Store, type ThumbDeckMode } from '../lib/fm1Pages'
import {
  MAQAM_SCALES,
  midiNoteLabel,
  scaleCentsAt,
  scaleDegrees,
} from '../lib/scales'
import { P } from '../lib/types'

const DECK_MODES: ThumbDeckMode[] = ['KEYS', 'STEPS', 'TRACKS', 'FX']
const PUNCH_FX = [
  { idx: 0, label: 'LOOP 4' },
  { idx: 1, label: 'LOOP 8' },
  { idx: 2, label: 'LOOP 16' },
  { idx: 4, label: 'STUTTER' },
  { idx: 5, label: 'REVERSE' },
  { idx: 7, label: 'HALF' },
  { idx: 8, label: 'LOW PASS' },
  { idx: 9, label: 'HI PASS' },
] as const

export interface ThumbDeckProps {
  store: Store
  mode: ThumbDeckMode
  pinned: boolean
  landscape: boolean
  onModeChange: (mode: ThumbDeckMode) => void
  onTogglePin: () => void
  onOpenSeqSheet: () => void
}

export function ThumbDeck({
  store,
  mode,
  pinned,
  landscape,
  onModeChange,
  onTogglePin,
  onOpenSeqSheet,
}: ThumbDeckProps) {
  const t = store.selectedTrack
  const [octave, setOctave] = useState(4)
  const [bar, setBar] = useState(0)
  const [activeFx, setActiveFx] = useState<number | null>(null)

  const curScale = MAQAM_SCALES[t.scale] || MAQAM_SCALES[0]
  const degrees = useMemo(
    () => scaleDegrees(t.scale, t.root, t.tmode),
    [t.scale, t.root, t.tmode],
  )

  const keys = useMemo(() => {
    const startOct = landscape ? Math.max(2, octave - 1) : octave
    const semitones = landscape ? 25 : 13
    const base = (startOct + 1) * 12 + t.root
    const out: { midi: number; cents: number; isShahid: boolean }[] = []
    for (let i = 0; i < semitones; i++) {
      const midi = base + i
      const pc = i % 12
      if ((curScale.mask >> pc) & 1) {
        const deg = degrees.find((d) => d.pc === pc)
        out.push({
          midi,
          cents: scaleCentsAt(t.scale, t.root, midi, t.tmode),
          isShahid: Boolean(deg?.isShahid),
        })
      }
    }
    return out
  }, [landscape, octave, t.root, t.scale, t.tmode, curScale.mask, degrees])

  const barStart = bar * 16
  const playStep = store.playing ? store.playStep % Math.max(1, t.slen) : -1

  return (
    <section className="neo-thumb-deck" aria-label="Performance deck">
      <div className="neo-deck-bar neo-mono">
        <div className="neo-deck-modes">
          {DECK_MODES.map((m) => (
            <button
              key={m}
              type="button"
              className={`neo-deck-tab ${mode === m ? 'is-active' : ''}`}
              onClick={() => {
                triggerHaptic(4)
                onModeChange(m)
              }}
            >
              {m}
            </button>
          ))}
        </div>

        <div className="neo-deck-actions">
          {mode === 'KEYS' && (
            <>
              <button
                type="button"
                className="neo-mini-btn"
                onClick={() => setOctave((o) => Math.max(2, o - 1))}
              >
                −
              </button>
              <span className="neo-mini-lbl">C{octave}</span>
              <button
                type="button"
                className="neo-mini-btn"
                onClick={() => setOctave((o) => Math.min(6, o + 1))}
              >
                +
              </button>
            </>
          )}
          {mode === 'STEPS' && (
            <>
              <button
                type="button"
                className="neo-mini-btn"
                onClick={() =>
                  setBar((b) => (b + 1) % Math.max(1, Math.ceil(t.slen / 16)))
                }
              >
                B{bar + 1}
              </button>
              <button
                type="button"
                className="neo-mini-btn is-accent"
                onClick={onOpenSeqSheet}
              >
                PIANO + AUTO ↗
              </button>
            </>
          )}
          <button
            type="button"
            className={`neo-mini-btn ${pinned ? 'is-gold' : ''}`}
            onClick={() => {
              triggerHaptic(5)
              onTogglePin()
            }}
            title="Pin thumb deck or let it follow active FM-1 family"
          >
            {pinned ? '📌 PIN' : 'AUTO'}
          </button>
        </div>
      </div>

      {mode === 'KEYS' && (
        <div className="neo-deck-keys-wrap">
          {!landscape && (
            <div className="neo-inflect-row neo-mono">
              <button
                type="button"
                className={`neo-inf-btn ${t.inflect <= -40 ? 'is-on' : ''}`}
                onPointerDown={() => {
                  triggerHaptic(5)
                  store.setInflect(t.id, -50)
                }}
                onPointerUp={() => store.setInflect(t.id, 0)}
                onPointerLeave={() => {
                  if (t.inflect === -50) store.setInflect(t.id, 0)
                }}
              >
                𝆲 KORON −50¢
              </button>
              <button
                type="button"
                className={`neo-inf-btn ${t.inflect >= 40 ? 'is-on' : ''}`}
                onPointerDown={() => {
                  triggerHaptic(5)
                  store.setInflect(t.id, 50)
                }}
                onPointerUp={() => store.setInflect(t.id, 0)}
                onPointerLeave={() => {
                  if (t.inflect === 50) store.setInflect(t.id, 0)
                }}
              >
                𝆳 SORI +50¢
              </button>
              <button
                type="button"
                className={`neo-inf-btn is-dem ${t.dem ? 'is-on' : ''}`}
                onClick={() => {
                  triggerHaptic(6)
                  store.setInflect(t.id, t.inflect, !t.dem)
                }}
              >
                {t.dem ? '● DEM ON' : '○ DEM DRONE'}
              </button>
            </div>
          )}

          <div
            className="neo-keys-grid"
            style={{
              gridTemplateColumns: `repeat(${Math.max(1, keys.length)}, minmax(0, 1fr))`,
            }}
          >
            {keys.map((k) => (
              <button
                key={k.midi}
                type="button"
                className={`neo-key-pad neo-mono ${k.isShahid ? 'is-shahid' : ''}`}
                onPointerDown={() => {
                  triggerHaptic(3)
                  if (t.isDrum) audioPreview.playDrum(k.midi % 16, 3, t.level)
                  else audioPreview.playNote(k.midi, t, 0.36, 108)
                }}
              >
                <span className="neo-key-note">{midiNoteLabel(k.midi)}</span>
                <span className="neo-key-cents">
                  {k.cents !== 0
                    ? `${k.cents > 0 ? '+' : ''}${k.cents}¢`
                    : k.isShahid
                      ? 'SHD'
                      : '0¢'}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {mode === 'STEPS' && (
        <div className={`neo-steps-grid ${landscape ? 'is-land' : ''}`}>
          {Array.from({ length: 16 }, (_, i) => {
            const s = barStart + i
            const disabled = s >= t.slen
            const on =
              !disabled &&
              (t.isDrum ? (t.dsteps[s]?.on ?? 0) !== 0 : t.steps[s]?.time === 1)
            const isNow = playStep === s
            return (
              <button
                key={s}
                type="button"
                disabled={disabled}
                className={`neo-step-pad neo-mono ${on ? 'is-on' : ''} ${isNow ? 'is-now' : ''}`}
                style={{ opacity: disabled ? 0.25 : 1 }}
                onClick={() => {
                  triggerHaptic(4)
                  if (!on && !t.isDrum) {
                    audioPreview.playNote(48 + t.root, t, 0.14, 92)
                  } else if (!on && t.isDrum) {
                    audioPreview.playDrum(0, 2, t.level)
                  }
                  store.updateTrack(t.id, (x) => {
                    if (x.isDrum) {
                      x.dsteps[s].on ^= 1
                    } else if (x.steps[s].time === 1) {
                      x.steps[s] = {
                        ...x.steps[s],
                        time: 0,
                        notes: [],
                      }
                    } else {
                      x.steps[s] = {
                        time: 1,
                        notes: [60 + x.root],
                        vel: 96,
                        lvl: 2,
                        flags: 0,
                        rat: 0,
                      }
                    }
                    return x
                  })
                }}
              >
                <span>{s + 1}</span>
                <span className="neo-step-led" />
              </button>
            )
          })}
        </div>
      )}

      {mode === 'TRACKS' && (
        <div className={`neo-tracks-grid ${landscape ? 'is-land' : ''}`}>
          {store.project.tracks.map((tr) => {
            const sel = tr.id === store.project.selectedTrack
            return (
              <button
                key={tr.id}
                type="button"
                className={`neo-trk-pad neo-mono ${sel ? 'is-sel' : ''} ${tr.mute ? 'is-muted' : ''}`}
                onClick={() => {
                  triggerHaptic(4)
                  if (sel) {
                    store.updateTrack(tr.id, (x) => ({ ...x, mute: !x.mute }), [
                      P.MUTE,
                      tr.mute ? 0 : 1,
                    ])
                  } else {
                    store.selectTrack(tr.id)
                  }
                }}
              >
                <div className="neo-trk-top">
                  <span style={{ color: 'var(--pb-k1)', fontWeight: 700 }}>
                    T{tr.id + 1}
                  </span>
                  <span
                    style={{
                      color: tr.mute ? 'var(--pb-k2)' : 'var(--pb-k4)',
                    }}
                  >
                    {tr.mute ? 'MUTE' : tr.level}
                  </span>
                </div>
                <div className="neo-trk-name">{tr.name}</div>
              </button>
            )
          })}
        </div>
      )}

      {mode === 'FX' && (
        <div className={`neo-tracks-grid ${landscape ? 'is-land' : ''}`}>
          {PUNCH_FX.map((fx) => (
            <button
              key={fx.idx}
              type="button"
              className={`neo-fx-pad neo-mono ${activeFx === fx.idx ? 'is-on' : ''}`}
              onPointerDown={() => {
                triggerHaptic(6)
                setActiveFx(fx.idx)
                void companionDevice.sendLiveFx(fx.idx, true)
              }}
              onPointerUp={() => {
                setActiveFx(null)
                void companionDevice.sendLiveFx(fx.idx, false)
              }}
              onPointerCancel={() => {
                setActiveFx(null)
                void companionDevice.sendLiveFx(fx.idx, false)
              }}
            >
              {fx.label}
            </button>
          ))}
        </div>
      )}
    </section>
  )
}
