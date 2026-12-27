/* SPDX-License-Identifier: GPL-3.0-only */
/**
 * Offline Phone Vault backed by IndexedDB (persianbox-vault-v1) with automatic
 * in-memory fallback (for tests/private mode), plus .pbox JSON & .mid SMF export/import.
 */
import type { CompanionProject, VaultEntry } from './types'

const DB_NAME = 'persianbox-vault-v1'
const DB_VERSION = 1
const STORE = 'entries'

const memStore = new Map<string, VaultEntry>()

function hasIndexedDB(): boolean {
  return typeof indexedDB !== 'undefined' && indexedDB !== null
}

async function openDb(): Promise<IDBDatabase | null> {
  if (!hasIndexedDB()) return Promise.resolve(null)
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION)
      req.onupgradeneeded = (): void => {
        const db = req.result
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE, { keyPath: 'id' })
        }
      }
      req.onsuccess = (): void => resolve(req.result)
      req.onerror = (): void => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

export async function vaultList(): Promise<VaultEntry[]> {
  const db = await openDb()
  if (!db) {
    return [...memStore.values()].sort((a, b) => b.createdAt - a.createdAt)
  }
  return new Promise((resolve) => {
    const tx = db.transaction(STORE, 'readonly')
    const req = tx.objectStore(STORE).getAll()
    req.onsuccess = (): void => {
      const rows = (req.result as VaultEntry[]) || []
      resolve(rows.sort((a, b) => b.createdAt - a.createdAt))
    }
    req.onerror = (): void => resolve([])
  })
}

export async function vaultPut(entry: VaultEntry): Promise<void> {
  const db = await openDb()
  if (!db) {
    memStore.set(entry.id, entry)
    return
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put(entry)
    tx.oncomplete = (): void => resolve()
    tx.onerror = (): void => reject(tx.error || new Error('Vault save failed'))
  })
}

export async function vaultDelete(id: string): Promise<void> {
  const db = await openDb()
  if (!db) {
    memStore.delete(id)
    return
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).delete(id)
    tx.oncomplete = (): void => resolve()
    tx.onerror = (): void =>
      reject(tx.error || new Error('Vault delete failed'))
  })
}

export function exportProjectPbox(proj: CompanionProject): string {
  return JSON.stringify(
    { format: 'persianbox-project-v1', exportedAt: Date.now(), project: proj },
    null,
    2,
  )
}

export function parseProjectPbox(text: string): CompanionProject {
  const parsed = JSON.parse(text) as {
    format?: string
    project?: CompanionProject
  }
  if (parsed?.format === 'persianbox-project-v1' && parsed.project?.tracks) {
    return {
      ...parsed.project,
      id: `imp-${Date.now()}`,
      updatedAt: Date.now(),
    }
  }
  throw new Error('Not a valid .pbox project file')
}

/** Write a variable-length MIDI delta time. */
function vlq(n: number): number[] {
  const v = Math.max(0, Math.round(n))
  const out = [v & 0x7f]
  let rem = v >>> 7
  while (rem > 0) {
    out.unshift((rem & 0x7f) | 0x80)
    rem >>>= 7
  }
  return out
}

function u32be(n: number): number[] {
  return [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff]
}

/** Lightweight Standard MIDI File (SMF type 1) exporter for mobile & DAW sharing. */
export function exportProjectMidi(proj: CompanionProject): Uint8Array {
  const ppq = 96
  const stepTicks = ppq / 4 /* 16th note = 24 ticks */
  const tracksOut: number[][] = []

  /* Tempo meta track */
  const mpqn = Math.round(
    60_000_000 / Math.max(30, Math.min(240, proj.globals.bpm)),
  )
  const meta: number[] = [
    0x00,
    0xff,
    0x51,
    0x03,
    (mpqn >>> 16) & 0xff,
    (mpqn >>> 8) & 0xff,
    mpqn & 0xff,
    0x00,
    0xff,
    0x2f,
    0x00,
  ]
  tracksOut.push(meta)

  for (const t of proj.tracks) {
    const ch = t.isDrum ? 9 : t.id % 9
    const ev: { tick: number; bytes: number[] }[] = []
    if (t.isDrum) {
      for (let s = 0; s < t.slen; s++) {
        const d = t.dsteps[s]
        for (let l = 0; l < 16; l++) {
          if ((d.on >> l) & 1) {
            const note = 36 + l
            const vel = [52, 76, 100, 120][d.lvl[l] & 3]
            ev.push({ tick: s * stepTicks, bytes: [0x90 | ch, note, vel] })
            ev.push({ tick: s * stepTicks + 10, bytes: [0x80 | ch, note, 0] })
          }
        }
      }
    } else {
      for (let s = 0; s < t.slen; s++) {
        const st = t.steps[s]
        if (st.time === 1 && st.notes.length) {
          let hold = 1
          while (s + hold < t.slen && t.steps[s + hold].time === 2) hold++
          const dur = Math.max(10, hold * stepTicks - 2)
          for (const n of st.notes) {
            ev.push({
              tick: s * stepTicks,
              bytes: [0x90 | ch, n & 0x7f, st.vel & 0x7f],
            })
            ev.push({
              tick: s * stepTicks + dur,
              bytes: [0x80 | ch, n & 0x7f, 0],
            })
          }
        }
      }
    }
    ev.sort((a, b) => a.tick - b.tick)
    const body: number[] = []
    let prev = 0
    for (const e of ev) {
      body.push(...vlq(e.tick - prev), ...e.bytes)
      prev = e.tick
    }
    body.push(0x00, 0xff, 0x2f, 0x00)
    tracksOut.push(body)
  }

  const hdr = [
    0x4d,
    0x54,
    0x68,
    0x64,
    ...u32be(6),
    0x00,
    0x01,
    (tracksOut.length >>> 8) & 0xff,
    tracksOut.length & 0xff,
    (ppq >>> 8) & 0xff,
    ppq & 0xff,
  ]
  const bytes: number[] = [...hdr]
  for (const tr of tracksOut) {
    bytes.push(0x4d, 0x54, 0x72, 0x6b, ...u32be(tr.length), ...tr)
  }
  return new Uint8Array(bytes)
}

export function downloadBlob(
  data: BlobPart,
  filename: string,
  mime: string,
): void {
  const blob = new Blob([data], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
