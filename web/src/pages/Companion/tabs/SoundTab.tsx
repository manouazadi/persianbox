/* SPDX-License-Identifier: GPL-3.0-only */
/** Sound Tab: EAST 50 presets, 13 engines, kits, E0–E7 macro sliders, ADSR/FX, and deep FM-1 settings. */
import { useMemo, useState } from 'react'

import { Slider } from '../components/Slider'
import { DRUM_KITS, EAST_PRESETS, ENGINES } from '../lib/presetsLibrary'
import type { useCompanionStore } from '../lib/store'
import { PALETTES } from '../lib/themes'
import { G, P } from '../lib/types'

type Store = ReturnType<typeof useCompanionStore>

export function SoundTab({ store }: { store: Store }) {
  const t = store.selectedTrack
  const g = store.project.globals
  const [family, setFamily] = useState('ALL')
  const eng = ENGINES.find((e) => e.id === t.engine) || ENGINES[10]

  const families = useMemo(
    () => ['ALL', ...Array.from(new Set(EAST_PRESETS.map((p) => p.family)))],
    [],
  )
  const visibleEast = useMemo(
    () =>
      family === 'ALL'
        ? EAST_PRESETS
        : EAST_PRESETS.filter((p) => p.family === family),
    [family],
  )

  return (
    <>
      <section className="pb-card">
        <div className="pb-card-head">
          <h2 className="pb-card-title">
            {t.isDrum
              ? `Drum Kit — T${t.id + 1}`
              : `EAST Instruments (50) — T${t.id + 1}`}
          </h2>
          <span className="pb-badge pb-badge-usb">{eng.name}</span>
        </div>

        {t.isDrum ? (
          <div className="pb-grid-2">
            {DRUM_KITS.map((k) => (
              <button
                key={k.id}
                type="button"
                className={`pb-btn ${t.kitName === k.id ? 'pb-btn-accent' : ''}`}
                style={{ justifyContent: 'space-between' }}
                onClick={() =>
                  store.updateTrack(t.id, (x) => ({
                    ...x,
                    kitName: k.id,
                    name: k.id,
                  }))
                }
              >
                <span>{k.label}</span>
                <span className="pb-muted">{k.desc}</span>
              </button>
            ))}
          </div>
        ) : (
          <>
            <div className="pb-row">
              {families.map((f) => (
                <button
                  key={f}
                  type="button"
                  className={`pb-btn ${family === f ? 'pb-btn-gold' : ''}`}
                  style={{ padding: '4px 9px', fontSize: '0.72rem' }}
                  onClick={() => setFamily(f)}
                >
                  {f}
                </button>
              ))}
            </div>
            <div className="pb-grid-4">
              {visibleEast.map((p) => {
                const active = t.name === p.name && t.engine === p.engine
                return (
                  <button
                    key={`${p.engine}-${p.name}`}
                    type="button"
                    className={`pb-btn ${active ? 'pb-btn-accent' : ''}`}
                    style={{
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      padding: '8px 10px',
                    }}
                    onClick={() =>
                      store.updateTrack(t.id, (x) => ({
                        ...x,
                        engine: p.engine,
                        preset: p.presetIdx,
                        name: p.name,
                      }))
                    }
                  >
                    <span style={{ fontSize: '0.78rem' }}>{p.name}</span>
                    <span style={{ fontSize: '0.64rem', opacity: 0.72 }}>
                      {p.family} ·{' '}
                      {ENGINES.find((e) => e.id === p.engine)?.short}
                    </span>
                  </button>
                )
              })}
            </div>
          </>
        )}
      </section>

      {!t.isDrum && (
        <section className="pb-card">
          <div className="pb-card-head">
            <h2 className="pb-card-title">Engine & E0–E7 Macros</h2>
            <select
              className="pb-select"
              value={t.engine}
              onChange={(e) =>
                store.updateTrack(t.id, (x) => ({
                  ...x,
                  engine: Number(e.target.value),
                }))
              }
            >
              {ENGINES.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} — {e.desc}
                </option>
              ))}
            </select>
          </div>
          <div className="pb-grid-2">
            {eng.eLabels.map((lbl, idx) => (
              <Slider
                key={`${eng.id}-${lbl}`}
                label={`E${idx} ${lbl}`}
                min={0}
                max={127}
                value={t.e[idx] ?? 64}
                onChange={(v) =>
                  store.updateTrack(
                    t.id,
                    (x) => {
                      x.e[idx] = v
                      return x
                    },
                    [P.E0 + idx, v],
                  )
                }
              />
            ))}
          </div>
        </section>
      )}

      <section className="pb-card">
        <h2 className="pb-card-title">Envelope, Filter & Sends</h2>
        <div className="pb-grid-2">
          <Slider
            label="Attack"
            min={0}
            max={127}
            value={t.atk}
            onChange={(v) =>
              store.updateTrack(t.id, (x) => ({ ...x, atk: v }), [P.ATK, v])
            }
          />
          <Slider
            label="Decay"
            min={0}
            max={127}
            value={t.dec}
            onChange={(v) =>
              store.updateTrack(t.id, (x) => ({ ...x, dec: v }), [P.DEC, v])
            }
          />
          <Slider
            label="Sustain"
            min={0}
            max={127}
            value={t.sus}
            onChange={(v) =>
              store.updateTrack(t.id, (x) => ({ ...x, sus: v }), [P.SUS, v])
            }
          />
          <Slider
            label="Release"
            min={0}
            max={127}
            value={t.rel}
            onChange={(v) =>
              store.updateTrack(t.id, (x) => ({ ...x, rel: v }), [P.REL, v])
            }
          />
          <Slider
            label="Track Filter (LP / HP)"
            min={-64}
            max={63}
            value={t.tflt}
            onChange={(v) =>
              store.updateTrack(t.id, (x) => ({ ...x, tflt: v }), [P.TFLT, v])
            }
          />
          <Slider
            label="LFO Rate"
            min={0}
            max={127}
            value={t.lrate}
            onChange={(v) =>
              store.updateTrack(t.id, (x) => ({ ...x, lrate: v }), [P.LRATE, v])
            }
          />
          <Slider
            label="Reverb Send"
            min={0}
            max={127}
            value={t.rev}
            onChange={(v) =>
              store.updateTrack(t.id, (x) => ({ ...x, rev: v }), [P.REV, v])
            }
          />
          <Slider
            label="Delay Send"
            min={0}
            max={127}
            value={t.dly}
            onChange={(v) =>
              store.updateTrack(t.id, (x) => ({ ...x, dly: v }), [P.DLY, v])
            }
          />
          <Slider
            label="Chorus"
            min={0}
            max={127}
            value={t.chor}
            onChange={(v) =>
              store.updateTrack(t.id, (x) => ({ ...x, chor: v }), [P.CHOR, v])
            }
          />
          <Slider
            label="Drive / Dist"
            min={0}
            max={127}
            value={t.dist}
            onChange={(v) =>
              store.updateTrack(t.id, (x) => ({ ...x, dist: v }), [P.DIST, v])
            }
          />
        </div>
      </section>

      <section className="pb-card">
        <h2 className="pb-card-title">Master FX & Deep FM-1 Settings</h2>
        <div className="pb-grid-2">
          <Slider
            label="Delay Mix"
            min={0}
            max={127}
            value={g.dmix}
            onChange={(v) => store.updateGlobals({ dmix: v }, G.DMIX)}
          />
          <Slider
            label="Reverb Size"
            min={0}
            max={127}
            value={g.rsize}
            onChange={(v) => store.updateGlobals({ rsize: v }, G.RSIZE)}
          />
          <Slider
            label="Lo-Fi Dust"
            min={0}
            max={127}
            value={g.dust}
            onChange={(v) => store.updateGlobals({ dust: v }, G.DUST)}
          />
          <Slider
            label="Sidechain Duck"
            min={0}
            max={127}
            value={g.duck}
            onChange={(v) => store.updateGlobals({ duck: v }, G.DUCK)}
          />
          <Slider
            label="Pitch Bend Range"
            min={1}
            max={12}
            value={g.bendRange}
            display={`±${g.bendRange} st`}
            onChange={(v) => store.updateGlobals({ bendRange: v }, G.BEND)}
          />
          <Slider
            label="Swing"
            min={0}
            max={100}
            value={g.swing}
            display={`${g.swing}%`}
            onChange={(v) => store.updateGlobals({ swing: v }, G.SWING)}
          />
          <Slider
            label="Screen Backlight"
            min={10}
            max={100}
            value={g.backlight}
            display={`${g.backlight}%`}
            onChange={(v) => store.updateGlobals({ backlight: v })}
          />
          <label className="pb-slider-wrap">
            <span className="pb-slider-head">Clock Sync</span>
            <select
              className="pb-select"
              value={g.sync}
              onChange={(e) =>
                store.updateGlobals({ sync: Number(e.target.value) }, G.SYNC)
              }
            >
              <option value={0}>INT (FM-1 master)</option>
              <option value={1}>MIDI USB</option>
              <option value={2}>AUTO</option>
            </select>
          </label>
        </div>

        <div className="pb-row">
          <button
            type="button"
            className={`pb-btn ${g.clkOut ? 'pb-btn-accent' : ''}`}
            onClick={() => store.updateGlobals({ clkOut: !g.clkOut }, G.CLKOUT)}
          >
            {g.clkOut ? 'MIDI Clock Out: ON' : 'MIDI Clock Out: OFF'}
          </button>
          <button
            type="button"
            className="pb-btn"
            onClick={() =>
              store.updateGlobals({ drMap: g.drMap ? 0 : 1 }, G.DRMAP)
            }
          >
            Drum Map: {g.drMap ? '1–16 Seq' : 'GM Notes'}
          </button>
        </div>

        <div>
          <p className="pb-muted" style={{ marginBottom: 6 }}>
            Persian Theme Palette (Isfahan · Shiraz · Persepolis · Safavid)
          </p>
          <div className="pb-row">
            {PALETTES.map((pal) => (
              <button
                key={pal.id}
                type="button"
                className={`pb-btn ${store.palette === pal.id ? 'pb-btn-active' : ''}`}
                onClick={() => store.setPalette(pal.id)}
              >
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    background: pal.swatch,
                  }}
                />
                {pal.label}
              </button>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
