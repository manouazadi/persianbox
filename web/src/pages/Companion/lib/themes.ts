/* SPDX-License-Identifier: GPL-3.0-only */
/** Four Persian AMOLED palettes matching the PersianBox FM-1 firmware UI on pure #000000 black. */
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
    subtitle: 'AMOLED Turquoise & Gold',
    swatch: '#14c8c8',
    vars: {
      '--pb-bg': '#000000',
      '--pb-bg-elev': '#05080f',
      '--pb-surface': '#0a101c',
      '--pb-surface-2': '#111a2c',
      '--pb-border': '#1e2a40',
      '--pb-ink': '#f2f7ff',
      '--pb-ink-muted': '#8498b8',
      '--pb-k1': '#14c8c8',
      '--pb-k2': '#e84c6f',
      '--pb-k3': '#f2b830',
      '--pb-k4': '#22c984',
      '--pb-accent': '#14c8c8',
      '--pb-accent-2': '#f2b830',
      '--pb-accent-3': '#e84c6f',
      '--pb-accent-4': '#22c984',
      '--pb-theme-bar': '#000000',
    },
  },
  {
    id: 'shiraz',
    label: 'Shiraz',
    subtitle: 'AMOLED Rose & Saffron',
    swatch: '#e85d8a',
    vars: {
      '--pb-bg': '#000000',
      '--pb-bg-elev': '#080408',
      '--pb-surface': '#130b13',
      '--pb-surface-2': '#1d111e',
      '--pb-border': '#332036',
      '--pb-ink': '#fff2f7',
      '--pb-ink-muted': '#b894ab',
      '--pb-k1': '#e85d8a',
      '--pb-k2': '#f5b942',
      '--pb-k3': '#14c8c8',
      '--pb-k4': '#5dd39e',
      '--pb-accent': '#e85d8a',
      '--pb-accent-2': '#f5b942',
      '--pb-accent-3': '#14c8c8',
      '--pb-accent-4': '#5dd39e',
      '--pb-theme-bar': '#000000',
    },
  },
  {
    id: 'persepolis',
    label: 'Persepolis',
    subtitle: 'AMOLED Terracotta & Gold',
    swatch: '#e87840',
    vars: {
      '--pb-bg': '#000000',
      '--pb-bg-elev': '#080503',
      '--pb-surface': '#120c08',
      '--pb-surface-2': '#1c130d',
      '--pb-border': '#332419',
      '--pb-ink': '#fff6ee',
      '--pb-ink-muted': '#b89e88',
      '--pb-k1': '#e87840',
      '--pb-k2': '#f2c14e',
      '--pb-k3': '#2ebfa5',
      '--pb-k4': '#e05a5a',
      '--pb-accent': '#e87840',
      '--pb-accent-2': '#f2c14e',
      '--pb-accent-3': '#2ebfa5',
      '--pb-accent-4': '#e05a5a',
      '--pb-theme-bar': '#000000',
    },
  },
  {
    id: 'safavid',
    label: 'Safavid',
    subtitle: 'AMOLED Emerald & Tile Gold',
    swatch: '#22c984',
    vars: {
      '--pb-bg': '#000000',
      '--pb-bg-elev': '#030807',
      '--pb-surface': '#071210',
      '--pb-surface-2': '#0d1d1a',
      '--pb-border': '#1a3630',
      '--pb-ink': '#eefcf8',
      '--pb-ink-muted': '#86b5aa',
      '--pb-k1': '#22c984',
      '--pb-k2': '#f0b940',
      '--pb-k3': '#4db8ff',
      '--pb-k4': '#e86a7a',
      '--pb-accent': '#22c984',
      '--pb-accent-2': '#f0b940',
      '--pb-accent-3': '#4db8ff',
      '--pb-accent-4': '#e86a7a',
      '--pb-theme-bar': '#000000',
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
