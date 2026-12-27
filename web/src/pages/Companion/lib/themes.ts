/* SPDX-License-Identifier: GPL-3.0-only */
/** Four Persian art palettes matching the PersianBox FM-1 firmware UI. */
import type { PaletteId } from './types'

export interface PaletteDef {
  id: PaletteId
  label: string
  subtitle: string
  swatch: string
  vars: Record<string, string>
}

export const PALETTES: PaletteDef[] = [
  {
    id: 'isfahan',
    label: 'Isfahan',
    subtitle: 'Lapis & Turquoise',
    swatch: '#00c8c8',
    vars: {
      '--pb-bg': '#070d1e',
      '--pb-bg-elev': '#0e1936',
      '--pb-surface': '#132247',
      '--pb-surface-2': '#1a2f5e',
      '--pb-border': '#254078',
      '--pb-ink': '#f2f6ff',
      '--pb-ink-muted': '#9cb3d9',
      '--pb-accent': '#14c8c8',
      '--pb-accent-2': '#eab308',
      '--pb-accent-3': '#e04f6b',
      '--pb-accent-4': '#22c984',
      '--pb-theme-bar': '#0B1226',
    },
  },
  {
    id: 'shiraz',
    label: 'Shiraz',
    subtitle: 'Rose & Saffron Gold',
    swatch: '#e85d8a',
    vars: {
      '--pb-bg': '#150814',
      '--pb-bg-elev': '#241022',
      '--pb-surface': '#31172f',
      '--pb-surface-2': '#421f3f',
      '--pb-border': '#5d2d57',
      '--pb-ink': '#fff2f7',
      '--pb-ink-muted': '#d3a7bc',
      '--pb-accent': '#e85d8a',
      '--pb-accent-2': '#f5b942',
      '--pb-accent-3': '#14c8c8',
      '--pb-accent-4': '#5dd39e',
      '--pb-theme-bar': '#1c0c1b',
    },
  },
  {
    id: 'persepolis',
    label: 'Persepolis',
    subtitle: 'Terracotta & Stone',
    swatch: '#e87840',
    vars: {
      '--pb-bg': '#140c08',
      '--pb-bg-elev': '#22150e',
      '--pb-surface': '#2f1e14',
      '--pb-surface-2': '#40291b',
      '--pb-border': '#5b3c28',
      '--pb-ink': '#fff6ee',
      '--pb-ink-muted': '#d2b49b',
      '--pb-accent': '#e87840',
      '--pb-accent-2': '#f2c14e',
      '--pb-accent-3': '#2ebfa5',
      '--pb-accent-4': '#d9534f',
      '--pb-theme-bar': '#1b100b',
    },
  },
  {
    id: 'safavid',
    label: 'Safavid',
    subtitle: 'Emerald & Tile Gold',
    swatch: '#22c984',
    vars: {
      '--pb-bg': '#061412',
      '--pb-bg-elev': '#0c231f',
      '--pb-surface': '#12312c',
      '--pb-surface-2': '#1a423b',
      '--pb-border': '#285e54',
      '--pb-ink': '#eefcf8',
      '--pb-ink-muted': '#98cbc0',
      '--pb-accent': '#22c984',
      '--pb-accent-2': '#f0b940',
      '--pb-accent-3': '#4db8ff',
      '--pb-accent-4': '#e86a7a',
      '--pb-theme-bar': '#091c18',
    },
  },
]

const STORAGE_KEY = 'persianbox.companion.palette'

export function loadSavedPalette(): PaletteId {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    if (v && PALETTES.some((p) => p.id === v)) return v as PaletteId
  } catch {
    /* ignore storage errors */
  }
  return 'isfahan'
}

export function applyPalette(id: PaletteId): void {
  const pal = PALETTES.find((p) => p.id === id) || PALETTES[0]
  if (typeof document !== 'undefined') {
    const root = document.documentElement
    for (const [k, v] of Object.entries(pal.vars)) {
      root.style.setProperty(k, v)
    }
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', pal.vars['--pb-theme-bar'])
  }
  try {
    localStorage.setItem(STORAGE_KEY, pal.id)
  } catch {
    /* ignore storage errors */
  }
}
