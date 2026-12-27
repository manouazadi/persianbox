/* SPDX-License-Identifier: GPL-3.0-only */
/**
 * Full-screen slide-up native <dialog> Neo-OLED sheet with overscroll
 * containment and closedby="any" + backdrop fallback.
 */
import { useEffect, useRef } from 'react'

import type { Store } from '../lib/fm1Pages'
import { SamplesTab } from '../tabs/SamplesTab'
import { SeqTab } from '../tabs/SeqTab'
import { SoundTab } from '../tabs/SoundTab'
import { TapeTab } from '../tabs/TapeTab'
import { VaultTab } from '../tabs/VaultTab'

export type SheetId = 'seq' | 'smp' | 'vault' | 'tape' | 'expand' | null

const TITLES: Record<Exclude<SheetId, null>, string> = {
  seq: 'SEQ & AUTOMATION',
  smp: 'SAMPLE STUDIO (USR1–USR4)',
  vault: 'VAULT & FM-1 SECTIONS (A–D)',
  tape: 'OP-1 4-TRACK TAPE & VINYL DECK',
  expand: 'EXPAND ALL — SOUNDS, FX & SETTINGS',
}

export function SlideSheet({
  sheet,
  store,
  onClose,
}: {
  sheet: SheetId
  store: Store
  onClose: () => void
}) {
  const dlgRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dlg = dlgRef.current
    if (!dlg) return
    if (sheet && !dlg.open) dlg.showModal()
    else if (!sheet && dlg.open) dlg.close()
  }, [sheet])

  return (
    <dialog
      ref={dlgRef}
      className="neo-sheet"
      {...({ closedby: 'any' } as Record<string, string>)}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === dlgRef.current) onClose()
      }}
    >
      {sheet === 'tape' ? (
        <div className="neo-sheet-inner is-fullbleed">
          <TapeTab store={store} onClose={onClose} />
        </div>
      ) : (
        sheet && (
          <div className="neo-sheet-inner">
            <div className="neo-sheet-grab" aria-hidden="true" />
            <header className="neo-sheet-head neo-mono">
              <span className="neo-sheet-title">{TITLES[sheet]}</span>
              <button
                type="button"
                className="neo-pill"
                onClick={onClose}
                aria-label="Close sheet"
              >
                ✕ CLOSE
              </button>
            </header>
            <div className="neo-sheet-body">
              <div className="pb-content">
                {sheet === 'seq' && <SeqTab store={store} />}
                {sheet === 'smp' && <SamplesTab store={store} />}
                {sheet === 'vault' && <VaultTab store={store} />}
                {sheet === 'expand' && <SoundTab store={store} />}
              </div>
            </div>
          </div>
        )
      )}
    </dialog>
  )
}
