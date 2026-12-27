/* SPDX-License-Identifier: GPL-3.0-only */
/** Root shell for PersianBox Companion Studio (5-tab touch PWA). */
import { useEffect, useRef } from 'react'

import { useCompanionStore } from './lib/store'
import { PALETTES } from './lib/themes'
import { G, type TabId } from './lib/types'
import { PlayTab } from './tabs/PlayTab'
import { SamplesTab } from './tabs/SamplesTab'
import { SeqTab } from './tabs/SeqTab'
import { SoundTab } from './tabs/SoundTab'
import { VaultTab } from './tabs/VaultTab'

const TABS: { id: TabId; label: string; icon: string }[] = [
  { id: 'play', label: 'Play', icon: '♫' },
  { id: 'seq', label: 'Seq', icon: '▦' },
  { id: 'sound', label: 'Sound', icon: '◈' },
  { id: 'samples', label: 'Samples', icon: '◉' },
  { id: 'vault', label: 'Vault', icon: '❖' },
]

export function CompanionApp() {
  const store = useCompanionStore()
  const syncDialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dlg = syncDialogRef.current
    if (!dlg) return
    if (store.syncPromptOpen && !dlg.open) {
      dlg.showModal()
    } else if (!store.syncPromptOpen && dlg.open) {
      dlg.close()
    }
  }, [store.syncPromptOpen])

  const cyclePalette = (): void => {
    const idx = PALETTES.findIndex((p) => p.id === store.palette)
    const next = PALETTES[(idx + 1) % PALETTES.length]
    store.setPalette(next.id)
  }

  const syncLabel =
    store.deviceInfo.mode === 'offline'
      ? store.dirtyOffline
        ? 'Draft (Offline)'
        : 'Offline'
      : store.dirtyOffline
        ? 'Unsynced Draft'
        : 'Synced'

  const syncCls =
    store.deviceInfo.mode !== 'offline' && !store.dirtyOffline
      ? 'pb-badge pb-badge-ok'
      : store.dirtyOffline
        ? 'pb-badge pb-badge-warn'
        : 'pb-badge'

  return (
    <div className="pb-shell">
      <header className="pb-topbar">
        <div className="pb-top-row">
          <div className="pb-brand">
            <span className="pb-brand-dot" aria-hidden="true" />
            <span>PersianBox Studio</span>
          </div>

          <span className={syncCls}>{syncLabel}</span>

          {store.deviceInfo.mode === 'offline' ? (
            <>
              <button
                type="button"
                className="pb-btn pb-btn-accent"
                onClick={() => void store.connect('usb')}
              >
                USB Connect
              </button>
              <button
                type="button"
                className="pb-btn"
                onClick={() => void store.connect('mock')}
                title="Try simulated FM-1"
              >
                Demo
              </button>
            </>
          ) : (
            <button
              type="button"
              className="pb-btn pb-badge-usb"
              onClick={store.disconnect}
              title={`Connected: ${store.deviceInfo.fwVersion}`}
            >
              {store.deviceInfo.mode === 'mock' ? 'Demo FM-1' : 'USB FM-1'} ×
            </button>
          )}

          <button
            type="button"
            className={`pb-btn ${store.playing ? 'pb-btn-gold' : 'pb-btn-accent'}`}
            onClick={store.togglePlay}
            aria-label={store.playing ? 'Stop preview' : 'Play preview'}
          >
            {store.playing ? '■ Stop' : '▶ Play'}
          </button>

          <div className="pb-bpm-box">
            <button
              type="button"
              aria-label="Decrease BPM"
              onClick={() =>
                store.updateGlobals(
                  { bpm: Math.max(40, store.project.globals.bpm - 1) },
                  G.BPM,
                )
              }
            >
              −
            </button>
            <span className="pb-bpm-val">{store.project.globals.bpm} BPM</span>
            <button
              type="button"
              aria-label="Increase BPM"
              onClick={() =>
                store.updateGlobals(
                  { bpm: Math.min(220, store.project.globals.bpm + 1) },
                  G.BPM,
                )
              }
            >
              +
            </button>
          </div>

          <button
            type="button"
            className="pb-btn"
            onClick={cyclePalette}
            title="Switch Persian color palette"
          >
            {PALETTES.find((p) => p.id === store.palette)?.label}
          </button>
        </div>

        <div className="pb-track-strip" role="tablist" aria-label="Tracks">
          {store.project.tracks.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={store.project.selectedTrack === t.id}
              className={`pb-track-pill ${store.project.selectedTrack === t.id ? 'is-selected' : ''} ${t.mute ? 'is-muted' : ''}`}
              onClick={() => store.selectTrack(t.id)}
            >
              <span>T{t.id + 1}</span>
              <span>{t.name}</span>
            </button>
          ))}
        </div>

        {store.progress && (
          <div>
            <div className="pb-slider-head">
              <span>{store.progress.label}</span>
              <span>{store.progress.pct}%</span>
            </div>
            <div className="pb-progress-bar">
              <div
                className="pb-progress-fill"
                style={{ width: `${store.progress.pct}%` }}
              />
            </div>
          </div>
        )}
      </header>

      <main className="pb-main">
        <div className="pb-content">
          {store.tab === 'play' && <PlayTab store={store} />}
          {store.tab === 'seq' && <SeqTab store={store} />}
          {store.tab === 'sound' && <SoundTab store={store} />}
          {store.tab === 'samples' && <SamplesTab store={store} />}
          {store.tab === 'vault' && <VaultTab store={store} />}
        </div>
      </main>

      <nav className="pb-nav" aria-label="Studio sections">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            className="pb-nav-btn"
            aria-current={store.tab === item.id ? 'page' : undefined}
            onClick={() => store.setTab(item.id)}
          >
            <span className="pb-nav-icon" aria-hidden="true">
              {item.icon}
            </span>
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      {/* Safe Sync native modal dialog (closedby="any" with backdrop fallback) */}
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
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>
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
