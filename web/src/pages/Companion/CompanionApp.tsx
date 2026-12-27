/* SPDX-License-Identifier: GPL-3.0-only */
/**
 * PersianBox Companion Studio — Galaxy S26 Ultra Neo-OLED FM-1 Cockpit.
 * Portrait: zero-scroll one-handed stack (TopBar → OLED Viewport → 4 Vector Arc Dials → 2×5 FM-1 Matrix → ThumbDeck).
 * Landscape: 3-column performance cockpit (OLED + Matrix | 2×2 Dials | XY Filter/Bend Pad) over 2-octave keys.
 */
import { useEffect, useRef, useState } from 'react'

import { OledViewport } from './components/OledViewport'
import { RotaryDial } from './components/RotaryDial'
import { SlideSheet, type SheetId } from './components/SlideSheet'
import { ThumbDeck } from './components/ThumbDeck'
import { XyPad } from './components/XyPad'
import {
  FM1_FAMILIES,
  triggerHaptic,
  type Fm1FamilyId,
  type ThumbDeckMode,
} from './lib/fm1Pages'
import { useCompanionStore } from './lib/store'
import { PALETTES } from './lib/themes'
import { G } from './lib/types'

const MATRIX_KEYS: (
  | { id: Fm1FamilyId; label: string }
  | { sheet: Exclude<SheetId, null>; label: string }
)[] = [
  { id: 'TRK', label: 'TRK' },
  { id: 'SEL', label: 'SEL' },
  { id: 'EDIT', label: 'EDIT' },
  { id: 'ENV', label: 'ENV' },
  { sheet: 'smp', label: 'SMP ↗' },
  { id: 'LFO', label: 'LFO' },
  { id: 'FX', label: 'FX' },
  { id: 'SEQ', label: 'SEQ' },
  { id: 'SAVE', label: 'SAVE' },
  { sheet: 'vault', label: 'VAULT ↗' },
]

function useIsLandscape(): boolean {
  const [land, setLand] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false
    return window.matchMedia('(orientation: landscape) and (min-width: 680px)')
      .matches
  })
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia(
      '(orientation: landscape) and (min-width: 680px)',
    )
    const onChange = (e: MediaQueryListEvent): void => setLand(e.matches)
    mq.addEventListener('change', onChange)
    return (): void => mq.removeEventListener('change', onChange)
  }, [])
  return land
}

export function CompanionApp() {
  const store = useCompanionStore()
  const landscape = useIsLandscape()
  const syncDialogRef = useRef<HTMLDialogElement>(null)

  const [family, setFamily] = useState<Fm1FamilyId>('SEL')
  const [pageIdx, setPageIdx] = useState<number>(0)
  const [deckMode, setDeckMode] = useState<ThumbDeckMode>('KEYS')
  const [deckPinned, setDeckPinned] = useState<boolean>(false)
  const [sheet, setSheet] = useState<SheetId>(null)
  const [stageLocked, setStageLocked] = useState<boolean>(false)

  useEffect(() => {
    const dlg = syncDialogRef.current
    if (!dlg) return
    if (store.syncPromptOpen && !dlg.open) {
      dlg.showModal()
    } else if (!store.syncPromptOpen && dlg.open) {
      dlg.close()
    }
  }, [store.syncPromptOpen])

  const famSpec = FM1_FAMILIES[family]
  const curPage = famSpec.pages[pageIdx % famSpec.pages.length]

  const onPressFamily = (id: Fm1FamilyId): void => {
    triggerHaptic(5)
    if (family === id) {
      setPageIdx((p) => (p + 1) % FM1_FAMILIES[id].pages.length)
    } else {
      setFamily(id)
      setPageIdx(0)
      if (!deckPinned) setDeckMode(FM1_FAMILIES[id].defaultDeck)
    }
  }

  const cyclePalette = (): void => {
    triggerHaptic(4)
    const idx = PALETTES.findIndex((p) => p.id === store.palette)
    store.setPalette(PALETTES[(idx + 1) % PALETTES.length].id)
  }

  const t = store.selectedTrack
  const syncLabel =
    store.deviceInfo.mode === 'offline'
      ? store.dirtyOffline
        ? 'DRAFT'
        : 'OFFLINE'
      : store.dirtyOffline
        ? 'UNSYNCED'
        : 'SYNCED'

  const renderMatrix = () => (
    <nav className="neo-fn-grid" aria-label="FM-1 hardware families">
      {MATRIX_KEYS.map((item) => {
        if ('sheet' in item) {
          return (
            <button
              key={item.sheet}
              type="button"
              className="neo-fn-key is-sheet neo-mono"
              onClick={() => {
                triggerHaptic(5)
                setSheet(item.sheet)
              }}
            >
              {item.label}
            </button>
          )
        }
        const active = family === item.id
        const nPages = FM1_FAMILIES[item.id].pages.length
        return (
          <button
            key={item.id}
            type="button"
            className={`neo-fn-key neo-mono ${active ? 'is-active' : ''}`}
            aria-pressed={active}
            onClick={() => onPressFamily(item.id)}
          >
            <span>{item.label}</span>
            {active && nPages > 1 && (
              <span className="neo-fn-badge">
                {(pageIdx % nPages) + 1}/{nPages}
              </span>
            )}
          </button>
        )
      })}
    </nav>
  )

  const renderDials = (compact: boolean) => (
    <div className={`neo-dials ${compact ? 'is-grid2' : ''}`}>
      {curPage.knobs.map((k, idx) => {
        const val = k.get(store)
        return (
          <RotaryDial
            key={`${family}-${pageIdx}-${k.key}`}
            index={idx}
            label={k.label(store)}
            value={val}
            min={k.min}
            max={k.max}
            defaultVal={k.defaultVal}
            display={k.fmt(val, store)}
            compact={compact}
            onChange={(next) => k.set(store, next)}
          />
        )
      })}
    </div>
  )

  return (
    <div className={`neo-shell ${landscape ? 'is-landscape' : 'is-portrait'}`}>
      {/* Compact Neo-OLED Telemetry Top Bar */}
      <header className="neo-topbar neo-mono">
        <span className="neo-brand">
          <span className="neo-brand-dot" aria-hidden="true" />
          <span className="neo-brand-txt">PERSIANBOX</span>
        </span>

        <span
          className={`neo-sync-pill ${store.deviceInfo.mode !== 'offline' && !store.dirtyOffline ? 'is-ok' : store.dirtyOffline ? 'is-warn' : ''}`}
        >
          {syncLabel}
        </span>

        {store.deviceInfo.mode === 'offline' ? (
          <>
            <button
              type="button"
              className="neo-pill is-usb"
              onClick={() => void store.connect('usb')}
            >
              USB
            </button>
            <button
              type="button"
              className="neo-pill"
              onClick={() => void store.connect('mock')}
              title="Launch simulated FM-1"
            >
              DEMO
            </button>
          </>
        ) : (
          <button
            type="button"
            className="neo-pill is-usb"
            onClick={store.disconnect}
            title={`Connected: ${store.deviceInfo.fwVersion}`}
          >
            {store.deviceInfo.mode === 'mock' ? 'DEMO' : 'FM-1'} ×
          </button>
        )}

        <button
          type="button"
          className={`neo-pill ${store.playing ? 'is-play' : ''}`}
          onClick={() => {
            triggerHaptic(5)
            store.togglePlay()
          }}
          aria-label={store.playing ? 'Stop' : 'Play'}
        >
          {store.playing ? '■' : '▶'} {store.project.globals.bpm}
        </button>

        <button
          type="button"
          className="neo-pill"
          onClick={() =>
            store.updateGlobals(
              { bpm: Math.min(220, store.project.globals.bpm + 1) },
              G.BPM,
            )
          }
          title="Tap to nudge BPM +1 (or adjust in SAVE)"
          aria-label="Increase BPM"
        >
          +
        </button>

        <button
          type="button"
          className="neo-pill neo-trk-chip"
          onClick={() => {
            triggerHaptic(4)
            store.selectTrack((t.id + 1) % 8)
          }}
          title="Tap to cycle active track T1–T8"
        >
          T{t.id + 1}
        </button>

        <button
          type="button"
          className="neo-pill"
          onClick={cyclePalette}
          title="Switch Persian AMOLED palette"
          aria-label="Switch color palette"
        >
          <span
            className="neo-swatch"
            style={{
              background:
                PALETTES.find((p) => p.id === store.palette)?.swatch ??
                '#14c8c8',
            }}
          />
        </button>

        <button
          type="button"
          className="neo-pill is-tape"
          onClick={() => {
            triggerHaptic(5)
            setSheet('tape')
          }}
          title="Open OP-1 4-Track Tape & Vinyl Deck"
          aria-label="Open tape deck"
        >
          TAPE
        </button>

        <button
          type="button"
          className={`neo-pill ${stageLocked ? 'is-lock' : ''}`}
          onClick={() => {
            triggerHaptic(8)
            setStageLocked((l) => !l)
          }}
          title="AMOLED Stage-Lock touch guard"
          aria-label={stageLocked ? 'Unlock stage lock' : 'Enable stage lock'}
        >
          🔒
        </button>
      </header>

      {store.progress && (
        <div className="neo-progress-strip">
          <div
            className="pb-progress-fill"
            style={{ width: `${store.progress.pct}%` }}
          />
        </div>
      )}

      {landscape ? (
        <>
          <main className="neo-land-mid">
            <div className="neo-land-left">
              <OledViewport
                store={store}
                page={curPage}
                onExpand={() => setSheet('expand')}
                onOpenTape={() => setSheet('tape')}
                compact
              />
              {renderMatrix()}
            </div>
            <div className="neo-land-center">{renderDials(true)}</div>
            <div className="neo-land-right">
              <XyPad store={store} />
            </div>
          </main>
          <ThumbDeck
            store={store}
            mode={deckMode}
            pinned={deckPinned}
            landscape
            onModeChange={setDeckMode}
            onTogglePin={() => setDeckPinned((p) => !p)}
            onOpenSeqSheet={() => setSheet('seq')}
          />
        </>
      ) : (
        <>
          <OledViewport
            store={store}
            page={curPage}
            onExpand={() => setSheet('expand')}
            onOpenTape={() => setSheet('tape')}
          />
          {renderDials(false)}
          {renderMatrix()}
          <ThumbDeck
            store={store}
            mode={deckMode}
            pinned={deckPinned}
            landscape={false}
            onModeChange={setDeckMode}
            onTogglePin={() => setDeckPinned((p) => !p)}
            onOpenSeqSheet={() => setSheet('seq')}
          />
        </>
      )}

      {/* Full-screen Slide-Up Neo-OLED Sheets */}
      <SlideSheet sheet={sheet} store={store} onClose={() => setSheet(null)} />

      {/* True-Black OLED Stage-Lock Touch Guard */}
      {stageLocked && (
        <div className="neo-stage-lock" role="dialog" aria-label="Stage lock">
          <div className="neo-mono neo-lock-title">STAGE LOCK ACTIVE</div>
          <p className="neo-mono neo-lock-sub">
            AMOLED dimmed · palm touch guard engaged
          </p>
          <button
            type="button"
            className="neo-pill is-lock"
            style={{ padding: '12px 22px', fontSize: '0.85rem' }}
            onClick={() => {
              triggerHaptic(10)
              setStageLocked(false)
            }}
          >
            TAP TO UNLOCK
          </button>
        </div>
      )}

      {/* Safe Sync native modal dialog */}
      <dialog
        ref={syncDialogRef}
        className="pb-dialog"
        {...({ closedby: 'any' } as Record<string, string>)}
        onCancel={() => store.setSyncPromptOpen(false)}
        onClick={(e) => {
          if (e.target === syncDialogRef.current) store.setSyncPromptOpen(false)
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 style={{ margin: 0, fontSize: '1.05rem' }}>
            FM-1 Connected — Offline Draft Found
          </h2>
          <p className="pb-muted">
            You edited <strong>{store.project.name}</strong> while offline.
            Choose how to sync safely with{' '}
            <strong>{store.deviceInfo.name}</strong> (
            {store.deviceInfo.fwVersion}):
          </p>
          <button
            type="button"
            className="pb-btn pb-btn-accent"
            onClick={() => void store.pushToDevice()}
          >
            Push Phone Draft → FM-1
          </button>
          <button
            type="button"
            className="pb-btn"
            onClick={() => void store.pullFromDevice()}
          >
            Pull Live State ← FM-1
          </button>
          <button
            type="button"
            className="pb-btn pb-btn-gold"
            onClick={async () => {
              await store.saveDraftToVault(`${store.project.name} (Backup)`)
              store.setSyncPromptOpen(false)
            }}
          >
            Save Draft to Vault First
          </button>
        </div>
      </dialog>

      {store.toast && (
        <div className="pb-toast" role="status">
          {store.toast}
        </div>
      )}
    </div>
  )
}
