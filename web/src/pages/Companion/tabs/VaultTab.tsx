/* SPDX-License-Identifier: GPL-3.0-only */
/**
 * Vault Tab:
 * - FM-1 Hardware Sections A–D (Load / Save)
 * - 7 Built-in Classical Eastern Sequences (incl. Khoob Shod)
 * - Unlimited IndexedDB Phone Vault (Songs & Track Patterns)
 * - Import / Export (.pbox JSON, .mid SMF) + links to /installer/ and legacy /editor/
 */
import { companionDevice } from '../lib/device'
import { BUILTIN_SEQUENCES } from '../lib/presetsLibrary'
import type { useCompanionStore } from '../lib/store'
import type { CompanionProject, TrackState } from '../lib/types'
import {
  downloadBlob,
  exportProjectMidi,
  exportProjectPbox,
  parseProjectPbox,
} from '../lib/vaultDb'

type Store = ReturnType<typeof useCompanionStore>

export function VaultTab({ store }: { store: Store }) {
  const connected = store.deviceInfo.mode !== 'offline'

  const handleImportPbox = async (file: File): Promise<void> => {
    try {
      const text = await file.text()
      const proj = parseProjectPbox(text)
      store.loadProject(proj)
    } catch {
      store.showToast('Invalid .pbox file')
    }
  }

  return (
    <>
      {/* FM-1 Hardware Sync & Sections A-D */}
      <section className="pb-card">
        <div className="pb-card-head">
          <h2 className="pb-card-title">FM-1 Hardware Sections (A–D)</h2>
          <div className="pb-row">
            <button
              type="button"
              className="pb-btn"
              disabled={!connected}
              onClick={() => void store.pullFromDevice()}
            >
              Pull Live State
            </button>
            <button
              type="button"
              className="pb-btn pb-btn-accent"
              disabled={!connected}
              onClick={() => void store.pushToDevice()}
            >
              Push Draft → FM-1
            </button>
          </div>
        </div>
        <div className="pb-grid-4">
          {['A', 'B', 'C', 'D'].map((label, slot) => (
            <div
              key={label}
              style={{
                padding: 10,
                borderRadius: 12,
                background: 'var(--pb-surface)',
                border: '1px solid var(--pb-border)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <strong>Section {label}</strong>
              <div className="pb-row" style={{ gap: 6 }}>
                <button
                  type="button"
                  className="pb-btn"
                  disabled={!connected}
                  style={{ flex: 1, fontSize: '0.72rem' }}
                  onClick={async () => {
                    try {
                      await companionDevice.sendProjectOp(0, slot)
                      await store.pullFromDevice()
                      store.showToast(`Loaded FM-1 Section ${label}`)
                    } catch {
                      store.showToast(`Could not load Section ${label}`)
                    }
                  }}
                >
                  Load
                </button>
                <button
                  type="button"
                  className="pb-btn pb-btn-gold"
                  disabled={!connected}
                  style={{ flex: 1, fontSize: '0.72rem' }}
                  onClick={async () => {
                    try {
                      await companionDevice.sendProjectOp(1, slot)
                      store.showToast(`Saved to FM-1 Section ${label}`)
                    } catch {
                      store.showToast(`Could not save Section ${label}`)
                    }
                  }}
                >
                  Save
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 7 Built-in Classical Eastern Sequences */}
      <section className="pb-card">
        <div className="pb-card-head">
          <h2 className="pb-card-title">
            Classical Eastern Sequences ({BUILTIN_SEQUENCES.length})
          </h2>
        </div>
        <div className="pb-grid-2">
          {BUILTIN_SEQUENCES.map((seq) => (
            <div
              key={seq.id}
              style={{
                padding: 12,
                borderRadius: 12,
                background: 'var(--pb-surface)',
                border: '1px solid var(--pb-border)',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <div className="pb-card-head">
                <strong>{seq.name}</strong>
                <span className="pb-badge">{seq.tradition}</span>
              </div>
              <p className="pb-muted">{seq.description}</p>
              <div className="pb-row">
                <button
                  type="button"
                  className="pb-btn pb-btn-accent"
                  onClick={() => store.loadProject(seq)}
                >
                  Load Sequence
                </button>
                <button
                  type="button"
                  className="pb-btn"
                  onClick={() => {
                    store.loadProject(seq)
                    if (!store.playing) store.togglePlay()
                  }}
                >
                  Load & Preview
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Offline Phone Vault (IndexedDB) */}
      <section className="pb-card">
        <div className="pb-card-head">
          <h2 className="pb-card-title">
            Offline Phone Vault ({store.vaultEntries.length})
          </h2>
          <div className="pb-row">
            <button
              type="button"
              className="pb-btn pb-btn-accent"
              onClick={() => void store.saveDraftToVault()}
            >
              + Save Current Song
            </button>
            <button
              type="button"
              className="pb-btn"
              onClick={() =>
                void store.savePatternToVault(store.selectedTrack.id)
              }
            >
              + Save T{store.selectedTrack.id + 1} Pattern
            </button>
          </div>
        </div>

        {store.vaultEntries.length === 0 ? (
          <p className="pb-muted">
            No saved drafts yet. Save unlimited songs and patterns offline on
            your device.
          </p>
        ) : (
          <div className="pb-grid-2">
            {store.vaultEntries.map((entry) => (
              <div
                key={entry.id}
                style={{
                  padding: 10,
                  borderRadius: 12,
                  background: 'var(--pb-surface)',
                  border: '1px solid var(--pb-border)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div className="pb-card-head">
                  <strong>{entry.name}</strong>
                  <span className="pb-badge">{entry.kind.toUpperCase()}</span>
                </div>
                <span className="pb-muted">{entry.subtitle}</span>
                <div className="pb-row">
                  <button
                    type="button"
                    className="pb-btn pb-btn-accent"
                    onClick={() => {
                      if (entry.kind === 'song') {
                        store.loadProject(entry.data as CompanionProject)
                      } else if (entry.kind === 'pattern') {
                        const pat = entry.data as TrackState
                        store.updateTrack(store.selectedTrack.id, () => ({
                          ...pat,
                          id: store.selectedTrack.id,
                        }))
                        store.showToast(
                          `Loaded pattern onto T${store.selectedTrack.id + 1}`,
                        )
                      }
                    }}
                  >
                    Load
                  </button>
                  <button
                    type="button"
                    className="pb-btn pb-btn-danger"
                    onClick={() => void store.deleteVaultEntry(entry.id)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Import / Export & Tools */}
      <section className="pb-card">
        <h2 className="pb-card-title">Files, Firmware & Legacy Editor</h2>
        <div className="pb-row">
          <button
            type="button"
            className="pb-btn pb-btn-gold"
            onClick={() => {
              downloadBlob(
                exportProjectPbox(store.project),
                `${store.project.name.toLowerCase().replace(/\s+/g, '-')}.pbox`,
                'application/json',
              )
              store.showToast('Exported .pbox project')
            }}
          >
            Export .pbox
          </button>
          <label className="pb-btn">
            Import .pbox
            <input
              type="file"
              accept=".pbox,.json"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void handleImportPbox(f)
              }}
            />
          </label>
          <button
            type="button"
            className="pb-btn"
            onClick={() => {
              const smf = exportProjectMidi(store.project)
              downloadBlob(
                smf.slice().buffer,
                `${store.project.name.toLowerCase().replace(/\s+/g, '-')}.mid`,
                'audio/midi',
              )
              store.showToast('Exported .mid MIDI file')
            }}
          >
            Export .mid
          </button>
        </div>
        <div className="pb-row">
          <a className="pb-btn pb-btn-accent" href="../installer/">
            Firmware Updater (1.0.3)
          </a>
          <a className="pb-btn" href="../editor/">
            Legacy Desktop Editor
          </a>
          <a className="pb-btn" href="../emu/">
            Browser Emulator
          </a>
        </div>
      </section>
    </>
  )
}
