/* SPDX-License-Identifier: GPL-3.0-only */
/** Play Tab: 76-scale Maqam hub, live Koron/Sori/Dem expression pad, scale keyboard, 8-track mixer. */
import { useMemo, useState } from 'react'

import { Slider } from '../components/Slider'
import { audioPreview } from '../lib/audioPreview'
import {
  CHORD_MODES,
  formatCentsBadge,
  MAQAM_SCALES,
  midiNoteLabel,
  NOTE_LABELS,
  scaleCentsAt,
  scaleDegrees,
  TR_FULL,
  TR_NAME,
  TUNING_MODES,
} from '../lib/scales'
import type { useCompanionStore } from '../lib/store'
import { P, type TraditionId } from '../lib/types'

type Store = ReturnType<typeof useCompanionStore>

export function PlayTab({ store }: { store: Store }) {
  const t = store.selectedTrack
  const [tradFilter, setTradFilter] = useState<TraditionId>(
    MAQAM_SCALES[t.scale]?.trad ?? 1,
  )
  const [octave, setOctave] = useState(4)

  const filteredScales = useMemo(
    () => MAQAM_SCALES.filter((s) => s.trad === tradFilter),
    [tradFilter],
  )
  const curScale = MAQAM_SCALES[t.scale] || MAQAM_SCALES[0]
  const degrees = useMemo(
    () => scaleDegrees(t.scale, t.root, t.tmode),
    [t.scale, t.root, t.tmode],
  )

  const keyNotes = useMemo(() => {
    const out: { midi: number; cents: number; isShahid: boolean }[] = []
    const base = (octave + 1) * 12 + t.root
    for (let i = 0; i < 13; i++) {
      const midi = base + i
      const pc = i % 12
      if ((curScale.mask >> pc) & 1) {
        const degIdx = degrees.findIndex((d) => d.pc === pc)
        out.push({
          midi,
          cents: scaleCentsAt(t.scale, t.root, midi, t.tmode),
          isShahid: degIdx >= 0 && degrees[degIdx].isShahid,
        })
      }
    }
    return out
  }, [octave, t.root, t.scale, t.tmode, curScale.mask, degrees])

  return (
    <>
      {/* 76-scale Maqam / Dastgah / Makam Hub */}
      <section className="pb-card">
        <div className="pb-card-head">
          <h2 className="pb-card-title">
            Maqām / Dastgāh Hub — {NOTE_LABELS[t.root]} {curScale.name}
          </h2>
          <span className="pb-badge pb-badge-usb">
            {TR_FULL[curScale.trad]}
          </span>
        </div>

        <div className="pb-row">
          {([1, 2, 3, 0] as TraditionId[]).map((tr) => (
            <button
              key={tr}
              type="button"
              className={`pb-btn ${tradFilter === tr ? 'pb-btn-accent' : ''}`}
              onClick={() => setTradFilter(tr)}
            >
              {TR_NAME[tr]}
            </button>
          ))}
        </div>

        <div className="pb-grid-2">
          <label className="pb-slider-wrap">
            <span className="pb-slider-head">Scale (76 modes)</span>
            <select
              className="pb-select"
              value={t.scale}
              onChange={(e) =>
                store.setScaleForAll(Number(e.target.value), t.root, t.tmode)
              }
            >
              {filteredScales.map((s) => (
                <option key={s.index} value={s.index}>
                  #{s.index} {s.name}
                </option>
              ))}
              {!filteredScales.some((s) => s.index === t.scale) && (
                <option value={t.scale}>
                  #{t.scale} {curScale.name}
                </option>
              )}
            </select>
          </label>

          <div className="pb-row">
            <label className="pb-slider-wrap" style={{ flex: 1 }}>
              <span className="pb-slider-head">Root</span>
              <select
                className="pb-select"
                value={t.root}
                onChange={(e) =>
                  store.setScaleForAll(t.scale, Number(e.target.value), t.tmode)
                }
              >
                {NOTE_LABELS.map((n, i) => (
                  <option key={n} value={i}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label className="pb-slider-wrap" style={{ flex: 1 }}>
              <span className="pb-slider-head">Tuning</span>
              <select
                className="pb-select"
                value={t.tmode}
                onChange={(e) =>
                  store.setScaleForAll(
                    t.scale,
                    t.root,
                    Number(e.target.value) as 0 | 1 | 2,
                  )
                }
              >
                {TUNING_MODES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="pb-slider-wrap" style={{ flex: 1 }}>
              <span className="pb-slider-head">Chord</span>
              <select
                className="pb-select"
                value={t.chord}
                onChange={(e) =>
                  store.updateTrack(
                    t.id,
                    (x) => ({ ...x, chord: Number(e.target.value) }),
                    [P.CHORD, Number(e.target.value)],
                  )
                }
              >
                {CHORD_MODES.map((c, i) => (
                  <option key={c} value={i}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="pb-degrees" aria-label="Scale degree cent offsets">
          {degrees.map((d) => (
            <div
              key={d.pc}
              className={`pb-degree-chip ${d.isShahid ? 'is-shahid' : ''}`}
            >
              <strong>{d.noteName}</strong>
              <span className="pb-muted" style={{ fontSize: '0.68rem' }}>
                {formatCentsBadge(d.cents)}
              </span>
              {d.isShahid && (
                <span
                  style={{ fontSize: '0.62rem', color: 'var(--pb-accent-2)' }}
                >
                  SHĀHID
                </span>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Live Microtonal Expression Pad */}
      <section className="pb-card">
        <div className="pb-card-head">
          <h2 className="pb-card-title">Live Microtonal Expression</h2>
          <span className="pb-badge">
            {store.deviceInfo.hasPbox103
              ? 'USB 1.0.3 Live'
              : 'Preview Mode (1.0.3 unlocks USB)'}
          </span>
        </div>

        <div className="pb-row">
          <button
            type="button"
            className={`pb-btn ${t.inflect <= -40 ? 'pb-btn-accent' : ''}`}
            onPointerDown={() => store.setInflect(t.id, -50)}
            onPointerUp={() => store.setInflect(t.id, 0)}
            onPointerLeave={() => {
              if (t.inflect === -50) store.setInflect(t.id, 0)
            }}
          >
            𝆲 Koron (−50¢)
          </button>
          <button
            type="button"
            className={`pb-btn ${t.inflect >= 40 ? 'pb-btn-accent' : ''}`}
            onPointerDown={() => store.setInflect(t.id, 50)}
            onPointerUp={() => store.setInflect(t.id, 0)}
            onPointerLeave={() => {
              if (t.inflect === 50) store.setInflect(t.id, 0)
            }}
          >
            𝆳 Sori (+50¢)
          </button>
          <button
            type="button"
            className={`pb-btn ${t.dem ? 'pb-btn-gold' : ''}`}
            onClick={() => store.setInflect(t.id, t.inflect, !t.dem)}
          >
            {t.dem ? '● Dem Drone ON' : '○ Dem Drone Latch'}
          </button>
          <button
            type="button"
            className="pb-btn"
            onClick={() => store.setInflect(t.id, 0)}
          >
            Reset 0¢
          </button>
        </div>

        <Slider
          label={`Fine Inflection (T${t.id + 1} ${t.name})`}
          min={-64}
          max={63}
          value={t.inflect}
          display={`${t.inflect > 0 ? '+' : ''}${t.inflect}¢`}
          onChange={(v) => store.setInflect(t.id, v)}
        />
      </section>

      {/* Interactive Scale Keyboard */}
      <section className="pb-card">
        <div className="pb-card-head">
          <h2 className="pb-card-title">Scale Keyboard — T{t.id + 1}</h2>
          <div className="pb-row">
            <button
              type="button"
              className="pb-btn"
              onClick={() => setOctave((o) => Math.max(2, o - 1))}
            >
              Oct −
            </button>
            <span className="pb-badge">C{octave}</span>
            <button
              type="button"
              className="pb-btn"
              onClick={() => setOctave((o) => Math.min(6, o + 1))}
            >
              Oct +
            </button>
          </div>
        </div>
        <div className="pb-keyboard">
          {keyNotes.map((k) => (
            <button
              key={k.midi}
              type="button"
              className={`pb-key-btn ${k.isShahid ? 'is-shahid' : ''}`}
              onPointerDown={() => {
                if (t.isDrum) {
                  audioPreview.playDrum(k.midi % 16, 3, t.level)
                } else {
                  audioPreview.playNote(k.midi, t, 0.38, 108)
                }
              }}
            >
              <span>{midiNoteLabel(k.midi)}</span>
              <span className="pb-muted" style={{ fontSize: '0.64rem' }}>
                {k.cents ? `${k.cents > 0 ? '+' : ''}${k.cents}¢` : ''}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* 8-Track Touch Mixer */}
      <section className="pb-card">
        <div className="pb-card-head">
          <h2 className="pb-card-title">8-Track Mixer</h2>
        </div>
        <div className="pb-grid-2">
          {store.project.tracks.map((tr) => (
            <div
              key={tr.id}
              style={{
                padding: 10,
                borderRadius: 12,
                border: `1px solid ${store.project.selectedTrack === tr.id ? 'var(--pb-accent)' : 'var(--pb-border)'}`,
                background: 'var(--pb-surface)',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <div className="pb-card-head">
                <button
                  type="button"
                  className="pb-btn"
                  style={{ padding: '4px 8px', fontSize: '0.74rem' }}
                  onClick={() => store.selectTrack(tr.id)}
                >
                  T{tr.id + 1} · {tr.name}
                </button>
                <div className="pb-row" style={{ gap: 4 }}>
                  <button
                    type="button"
                    className={`pb-btn ${tr.mute ? 'pb-btn-danger' : ''}`}
                    style={{ padding: '4px 8px', fontSize: '0.72rem' }}
                    onClick={() =>
                      store.updateTrack(
                        tr.id,
                        (x) => ({ ...x, mute: !x.mute }),
                        [P.MUTE, tr.mute ? 0 : 1],
                      )
                    }
                  >
                    M
                  </button>
                  <button
                    type="button"
                    className={`pb-btn ${tr.solo ? 'pb-btn-gold' : ''}`}
                    style={{ padding: '4px 8px', fontSize: '0.72rem' }}
                    onClick={() =>
                      store.updateTrack(tr.id, (x) => ({
                        ...x,
                        solo: !x.solo,
                      }))
                    }
                  >
                    S
                  </button>
                </div>
              </div>
              <Slider
                label="Level"
                min={0}
                max={127}
                value={tr.level}
                onChange={(v) =>
                  store.updateTrack(tr.id, (x) => ({ ...x, level: v }), [
                    P.LEVEL,
                    v,
                  ])
                }
              />
              <Slider
                label="Pan"
                min={-64}
                max={63}
                value={tr.pan}
                display={
                  tr.pan === 0
                    ? 'C'
                    : tr.pan < 0
                      ? `L${Math.abs(tr.pan)}`
                      : `R${tr.pan}`
                }
                onChange={(v) =>
                  store.updateTrack(tr.id, (x) => ({ ...x, pan: v }), [
                    P.PAN,
                    v,
                  ])
                }
              />
            </div>
          ))}
        </div>
      </section>
    </>
  )
}
