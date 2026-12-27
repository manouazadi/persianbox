/* SPDX-License-Identifier: GPL-3.0-only */
/** Central React state store for PersianBox Companion Studio. */
import { useCallback, useEffect, useRef, useState } from 'react'

import { audioPreview } from './audioPreview'
import { companionDevice } from './device'
import { getDefaultProject } from './presetsLibrary'
import { cloneTrack } from './seqTools'
import { applyPalette, loadSavedPalette } from './themes'
import {
  P,
  type CompanionProject,
  type DeviceInfo,
  type PaletteId,
  type ProgressState,
  type TabId,
  type TrackState,
  type UserSampleSlot,
  type VaultEntry,
} from './types'
import { vaultDelete, vaultList, vaultPut } from './vaultDb'

const DRAFT_KEY = 'persianbox.companion.draft'

function loadInitialProject(initialPalette: PaletteId): CompanionProject {
  try {
    const raw = localStorage.getItem(DRAFT_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as CompanionProject
      if (parsed?.tracks?.length === 8) {
        parsed.globals.palette = initialPalette
        return parsed
      }
    }
  } catch {
    /* ignore */
  }
  const p = getDefaultProject()
  p.globals.palette = initialPalette
  return p
}

export function useCompanionStore() {
  const [palette, setPaletteState] = useState<PaletteId>(() => {
    const pal = loadSavedPalette()
    applyPalette(pal)
    return pal
  })
  const [project, setProject] = useState<CompanionProject>(() =>
    loadInitialProject(loadSavedPalette()),
  )
  const [tab, setTab] = useState<TabId>('play')
  const [deviceInfo, setDeviceInfo] = useState<DeviceInfo>(() =>
    companionDevice.getInfo(),
  )
  const [dirtyOffline, setDirtyOffline] = useState(false)
  const [syncPromptOpen, setSyncPromptOpen] = useState(false)
  const [sampleSlots, setSampleSlots] = useState<UserSampleSlot[]>([
    { slot: 0, name: 'EMPTY', zones: 0, kib: 0, usedBytes: 0, maxBytes: 81408 },
    { slot: 1, name: 'EMPTY', zones: 0, kib: 0, usedBytes: 0, maxBytes: 81408 },
    { slot: 2, name: 'EMPTY', zones: 0, kib: 0, usedBytes: 0, maxBytes: 81408 },
    { slot: 3, name: 'EMPTY', zones: 0, kib: 0, usedBytes: 0, maxBytes: 81408 },
  ])
  const [playing, setPlaying] = useState(false)
  const [playStep, setPlayStep] = useState(0)
  const [progress, setProgress] = useState<ProgressState>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [vaultEntries, setVaultEntries] = useState<VaultEntry[]>([])

  const projectRef = useRef(project)
  projectRef.current = project

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur))
    }, 2800)
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(project))
    } catch {
      /* ignore quota errors */
    }
  }, [project])

  const refreshVault = useCallback(async () => {
    setVaultEntries(await vaultList())
  }, [])

  useEffect(() => {
    void refreshVault()
  }, [refreshVault])

  const setPalette = useCallback((id: PaletteId) => {
    setPaletteState(id)
    applyPalette(id)
    setProject((p) => ({
      ...p,
      globals: { ...p.globals, palette: id },
    }))
  }, [])

  const markEdited = useCallback(() => {
    if (!companionDevice.isConnected()) setDirtyOffline(true)
  }, [])

  const updateGlobals = useCallback(
    (patch: Partial<CompanionProject['globals']>, syncKey?: number) => {
      setProject((prev) => ({
        ...prev,
        updatedAt: Date.now(),
        globals: { ...prev.globals, ...patch },
      }))
      if (companionDevice.isConnected() && syncKey !== undefined) {
        const val = Object.values(patch)[0]
        if (typeof val === 'number' || typeof val === 'boolean') {
          void companionDevice.sendGlobal(syncKey, Number(val))
        }
      } else {
        markEdited()
      }
    },
    [markEdited],
  )

  const updateTrack = useCallback(
    (
      trackId: number,
      updater: (t: TrackState) => TrackState,
      liveParam?: [number, number],
    ) => {
      setProject((prev) => {
        const tracks = prev.tracks.slice()
        tracks[trackId] = updater(cloneTrack(tracks[trackId]))
        return { ...prev, updatedAt: Date.now(), tracks }
      })
      if (companionDevice.isConnected() && liveParam) {
        void companionDevice.sendParam(trackId, liveParam[0], liveParam[1])
      } else {
        markEdited()
      }
    },
    [markEdited],
  )

  const selectTrack = useCallback((trackId: number) => {
    setProject((prev) => ({ ...prev, selectedTrack: trackId }))
  }, [])

  const setScaleForAll = useCallback(
    (scale: number, root: number, tmode: 0 | 1 | 2) => {
      setProject((prev) => ({
        ...prev,
        updatedAt: Date.now(),
        globals: { ...prev.globals, hscl: scale, hkey: root, tmode },
        tracks: prev.tracks.map((t) =>
          t.isDrum ? t : { ...t, scale, root, tmode },
        ),
      }))
      if (companionDevice.isConnected()) {
        for (let tr = 0; tr < 8; tr++) {
          if (!projectRef.current.tracks[tr].isDrum) {
            void companionDevice.sendParam(tr, P.SCALE, scale)
            void companionDevice.sendParam(tr, P.ROOT, root)
            void companionDevice.sendParam(tr, P.TMODE, tmode)
          }
        }
      } else {
        markEdited()
      }
    },
    [markEdited],
  )

  const setInflect = useCallback(
    (trackId: number, cents: number, dem?: boolean) => {
      setProject((prev) => {
        const tracks = prev.tracks.slice()
        const t = { ...tracks[trackId] }
        t.inflect = Math.max(-64, Math.min(63, Math.round(cents)))
        if (dem !== undefined) {
          t.dem = dem
          audioPreview.setDemDrone(t, dem)
        }
        tracks[trackId] = t
        return { ...prev, tracks }
      })
      void companionDevice.sendInflect(trackId, cents, dem)
    },
    [],
  )

  const refreshSampleSlots = useCallback(async () => {
    if (!companionDevice.isConnected()) return
    try {
      setSampleSlots(await companionDevice.pullSampleSlots())
    } catch {
      /* ignore */
    }
  }, [])

  const pullFromDevice = useCallback(async () => {
    try {
      const next = await companionDevice.pullFromDevice(
        projectRef.current,
        setProgress,
      )
      setProject(next)
      setDirtyOffline(false)
      setSyncPromptOpen(false)
      await refreshSampleSlots()
      showToast('Pulled live state from FM-1')
    } catch (e) {
      setProgress(null)
      showToast(e instanceof Error ? e.message : 'Pull failed')
    }
  }, [refreshSampleSlots, showToast])

  const pushToDevice = useCallback(async () => {
    try {
      await companionDevice.pushToDevice(projectRef.current, setProgress)
      setDirtyOffline(false)
      setSyncPromptOpen(false)
      showToast('Pushed project to FM-1')
    } catch (e) {
      setProgress(null)
      showToast(e instanceof Error ? e.message : 'Push failed')
    }
  }, [showToast])

  const saveDraftToVault = useCallback(
    async (nameOverride?: string) => {
      const p = projectRef.current
      const entry: VaultEntry = {
        id: `song-${Date.now()}`,
        kind: 'song',
        name: nameOverride || p.name || 'Untitled Draft',
        subtitle: `${p.globals.bpm} BPM · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
        createdAt: Date.now(),
        data: structuredClone(p),
      }
      await vaultPut(entry)
      await refreshVault()
      showToast(`Saved "${entry.name}" to Vault`)
    },
    [refreshVault, showToast],
  )

  const savePatternToVault = useCallback(
    async (trackId: number) => {
      const t = projectRef.current.tracks[trackId]
      const entry: VaultEntry = {
        id: `pat-${Date.now()}`,
        kind: 'pattern',
        name: `${t.name} Pattern`,
        subtitle: `${t.slen} steps · ${t.locks.length} locks`,
        createdAt: Date.now(),
        data: cloneTrack(t),
      }
      await vaultPut(entry)
      await refreshVault()
      showToast(`Saved pattern "${entry.name}"`)
    },
    [refreshVault, showToast],
  )

  const deleteVaultEntry = useCallback(
    async (id: string) => {
      await vaultDelete(id)
      await refreshVault()
    },
    [refreshVault],
  )

  const loadProject = useCallback(
    (p: CompanionProject) => {
      setProject(structuredClone(p))
      setDirtyOffline(!companionDevice.isConnected())
      showToast(`Loaded "${p.name}"`)
    },
    [showToast],
  )

  const connect = useCallback(
    async (mode: 'usb' | 'mock') => {
      try {
        const info = await companionDevice.connect(mode)
        setDeviceInfo(info)
        await refreshSampleSlots()
        if (dirtyOffline) {
          setSyncPromptOpen(true)
        } else if (mode === 'usb') {
          showToast(`Connected: ${info.name}`)
        } else {
          showToast('Demo FM-1 connected')
        }
      } catch (e) {
        showToast(e instanceof Error ? e.message : 'USB connection failed')
      }
    },
    [dirtyOffline, refreshSampleSlots, showToast],
  )

  const disconnect = useCallback(() => {
    companionDevice.disconnect()
    setDeviceInfo(companionDevice.getInfo())
    showToast('Disconnected (Offline Preview)')
  }, [showToast])

  /* Auto-connect Demo Mode if ?mock=1 is in URL */
  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('mock') === '1'
    ) {
      void connect('mock')
    }
    return (): void => {
      audioPreview.stop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const togglePlay = useCallback(() => {
    if (playing) {
      audioPreview.stop()
      setPlaying(false)
    } else {
      setPlaying(true)
      audioPreview.start(
        () => projectRef.current,
        (s) => setPlayStep(s),
      )
    }
  }, [playing])

  return {
    tab,
    setTab,
    palette,
    setPalette,
    project,
    selectedTrack: project.tracks[project.selectedTrack] || project.tracks[0],
    selectTrack,
    updateGlobals,
    updateTrack,
    setScaleForAll,
    setInflect,
    loadProject,
    dirtyOffline,
    syncPromptOpen,
    setSyncPromptOpen,
    deviceInfo,
    connect,
    disconnect,
    pullFromDevice,
    pushToDevice,
    sampleSlots,
    refreshSampleSlots,
    playing,
    playStep,
    togglePlay,
    progress,
    setProgress,
    toast,
    showToast,
    vaultEntries,
    saveDraftToVault,
    savePatternToVault,
    deleteVaultEntry,
  }
}
