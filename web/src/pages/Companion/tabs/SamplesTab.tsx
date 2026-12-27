/* SPDX-License-Identifier: GPL-3.0-only */
/**
 * Samples Tab:
 * - USR1–USR4 80 KB slot status cards & Erase
 * - Audio file importer (WAV/MP3/M4A) + live Android/Desktop mic MediaRecorder
 * - Touch waveform trim (Start/End), Loop, Normalize, Auto-pitch root, ADPCM byte gauge
 * - 16-Pad Custom Drum Kit Builder (reusing proto.ts KIT/kitFit/kitZones)
 */
import { useEffect, useMemo, useRef, useState } from 'react'

import { rootFromName, SMP } from '../../Editor/lib/proto'
import { Slider } from '../components/Slider'
import { audioPreview } from '../lib/audioPreview'
import { companionDevice } from '../lib/device'
import { DRUM_LANE_NAMES } from '../lib/presetsLibrary'
import { NOTE_LABELS } from '../lib/scales'
import type { useCompanionStore } from '../lib/store'

type Store = ReturnType<typeof useCompanionStore>

interface PadSample {
  name: string
  pcm: Float32Array
  sampleRate: number
}

export function SamplesTab({ store }: { store: Store }) {
  const [targetSlot, setTargetSlot] = useState(0)
  const [smpName, setSmpName] = useState('MY SAMPLE')
  const [audioBuf, setAudioBuf] = useState<AudioBuffer | null>(null)
  const [trimStart, setTrimStart] = useState(0)
  const [trimEnd, setTrimEnd] = useState(1)
  const [rootNote, setRootNote] = useState(60)
  const [loopOn, setLoopOn] = useState(false)
  const [normOn, setNormOn] = useState(true)
  const [recording, setRecording] = useState(false)
  const [kitPads, setKitPads] = useState<(PadSample | null)[]>(() =>
    new Array<PadSample | null>(16).fill(null),
  )

  const recRef = useRef<MediaRecorder | null>(null)
  const waveRef = useRef<HTMLCanvasElement>(null)

  const estAdpcmBytes = useMemo(() => {
    if (!audioBuf) return 0
    const dur = Math.max(0, (trimEnd - trimStart) * audioBuf.duration)
    return Math.ceil((dur * SMP.RATE) / 2)
  }, [audioBuf, trimStart, trimEnd])

  const maxSlotBytes = SMP.MAX_DATA
  const overBudget = estAdpcmBytes > maxSlotBytes

  /* Draw waveform with trim region */
  useEffect(() => {
    const cvs = waveRef.current
    if (!cvs) return
    const ctx = cvs.getContext('2d')
    if (!ctx) return
    const w = cvs.width
    const h = cvs.height
    ctx.clearRect(0, 0, w, h)

    if (!audioBuf) {
      ctx.fillStyle = 'rgba(156,179,217,0.45)'
      ctx.font = '14px DM Sans, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(
        'Import an audio file or record with microphone',
        w / 2,
        h / 2 + 5,
      )
      return
    }

    const ch = audioBuf.getChannelData(0)
    const sx = trimStart * w
    const ex = trimEnd * w
    ctx.fillStyle = 'rgba(20,200,200,0.12)'
    ctx.fillRect(sx, 0, Math.max(2, ex - sx), h)

    ctx.strokeStyle = '#14c8c8'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    const step = Math.max(1, Math.floor(ch.length / w))
    for (let x = 0; x < w; x++) {
      const start = Math.floor((x / w) * ch.length)
      let peak = 0
      for (let i = 0; i < step && start + i < ch.length; i++) {
        const a = Math.abs(ch[start + i])
        if (a > peak) peak = a
      }
      const y = peak * (h * 0.44)
      ctx.moveTo(x, h / 2 - y)
      ctx.lineTo(x, h / 2 + y)
    }
    ctx.stroke()

    ctx.strokeStyle = '#eab308'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(sx, 0)
    ctx.lineTo(sx, h)
    ctx.moveTo(ex, 0)
    ctx.lineTo(ex, h)
    ctx.stroke()
  }, [audioBuf, trimStart, trimEnd])

  const handleFile = async (file: File): Promise<void> => {
    try {
      const buf = await audioPreview.decodeAudioFile(file)
      setAudioBuf(buf)
      setTrimStart(0)
      setTrimEnd(1)
      const baseName = file.name
        .replace(/\.[^.]+$/, '')
        .slice(0, 12)
        .toUpperCase()
      setSmpName(baseName || 'SAMPLE')
      const guessed = rootFromName(file.name)
      if (guessed != null) setRootNote(guessed)
      store.showToast(`Loaded ${file.name} (${buf.duration.toFixed(2)}s)`)
    } catch {
      store.showToast('Could not decode audio file')
    }
  }

  const toggleRecord = async (): Promise<void> => {
    if (recording && recRef.current) {
      recRef.current.stop()
      setRecording(false)
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const chunks: BlobPart[] = []
      const mr = new MediaRecorder(stream)
      mr.ondataavailable = (ev): void => {
        if (ev.data.size > 0) chunks.push(ev.data)
      }
      mr.onstop = async (): Promise<void> => {
        stream.getTracks().forEach((tr) => tr.stop())
        const blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' })
        try {
          const buf = await audioPreview.decodeAudioFile(blob)
          setAudioBuf(buf)
          setTrimStart(0)
          setTrimEnd(1)
          setSmpName('MIC TAKE')
          store.showToast(`Recorded ${buf.duration.toFixed(2)}s`)
        } catch {
          store.showToast('Recording decode failed')
        }
      }
      recRef.current = mr
      mr.start()
      setRecording(true)
    } catch {
      store.showToast('Microphone access denied')
    }
  }

  const pushMelodic = async (): Promise<void> => {
    if (!audioBuf) {
      store.showToast('Load or record a sample first')
      return
    }
    if (!companionDevice.isConnected()) {
      store.showToast('Connect FM-1 over USB (or Demo) to push samples')
      return
    }
    const ch = audioBuf.getChannelData(0)
    const i0 = Math.floor(trimStart * ch.length)
    const i1 = Math.max(i0 + 16, Math.floor(trimEnd * ch.length))
    const slice = ch.slice(i0, i1)
    try {
      const res = await companionDevice.uploadSampleSlot(
        targetSlot,
        smpName,
        slice,
        audioBuf.sampleRate,
        { root: rootNote, loop: loopOn, normalizeAudio: normOn },
        store.setProgress,
      )
      await store.refreshSampleSlots()
      store.showToast(
        `Pushed "${smpName}" to USR${targetSlot + 1} (${Math.round(res.bytes / 1024)} KB)`,
      )
    } catch (e) {
      store.setProgress(null)
      store.showToast(e instanceof Error ? e.message : 'Sample upload failed')
    }
  }

  const loadPadFile = async (padIdx: number, file: File): Promise<void> => {
    try {
      const buf = await audioPreview.decodeAudioFile(file)
      const pcm = buf
        .getChannelData(0)
        .slice(0, Math.min(buf.length, buf.sampleRate * 1.2))
      setKitPads((prev) => {
        const next = prev.slice()
        next[padIdx] = {
          name: file.name.replace(/\.[^.]+$/, '').slice(0, 8),
          pcm,
          sampleRate: buf.sampleRate,
        }
        return next
      })
    } catch {
      store.showToast('Pad decode failed')
    }
  }

  return (
    <>
      {/* USR1-USR4 Slot Cards */}
      <section className="pb-card">
        <div className="pb-card-head">
          <h2 className="pb-card-title">FM-1 User Sample Slots (USR1–USR4)</h2>
          <button
            type="button"
            className="pb-btn"
            onClick={() => void store.refreshSampleSlots()}
          >
            Refresh
          </button>
        </div>
        <div className="pb-grid-4">
          {store.sampleSlots.map((s) => (
            <div
              key={s.slot}
              onClick={() => setTargetSlot(s.slot)}
              style={{
                padding: 10,
                borderRadius: 12,
                cursor: 'pointer',
                background: 'var(--pb-surface)',
                border: `1px solid ${targetSlot === s.slot ? 'var(--pb-accent)' : 'var(--pb-border)'}`,
                display: 'flex',
                flexDirection: 'column',
                gap: 5,
              }}
            >
              <div className="pb-card-head">
                <strong style={{ fontSize: '0.82rem' }}>USR{s.slot + 1}</strong>
                <span className="pb-muted" style={{ fontSize: '0.7rem' }}>
                  {s.kib} / 80 KB
                </span>
              </div>
              <span style={{ fontSize: '0.76rem' }}>{s.name}</span>
              <span className="pb-muted" style={{ fontSize: '0.68rem' }}>
                {s.zones} zone{s.zones === 1 ? '' : 's'}
              </span>
              {store.deviceInfo.mode !== 'offline' && s.zones > 0 && (
                <button
                  type="button"
                  className="pb-btn pb-btn-danger"
                  style={{ padding: '4px 8px', fontSize: '0.7rem' }}
                  onClick={async (e) => {
                    e.stopPropagation()
                    await companionDevice.eraseSampleSlot(s.slot)
                    await store.refreshSampleSlots()
                    store.showToast(`Erased USR${s.slot + 1}`)
                  }}
                >
                  Erase
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Melodic Sample Studio */}
      <section className="pb-card">
        <div className="pb-card-head">
          <h2 className="pb-card-title">Sample Studio → USR{targetSlot + 1}</h2>
          <span
            className={`pb-badge ${overBudget ? 'pb-badge-warn' : 'pb-badge-ok'}`}
          >
            {Math.round(estAdpcmBytes / 1024)} /{' '}
            {Math.round(maxSlotBytes / 1024)} KB ADPCM
          </span>
        </div>

        <div className="pb-row">
          <label className="pb-btn pb-btn-accent">
            Import WAV/MP3/M4A
            <input
              type="file"
              accept="audio/*"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void handleFile(f)
              }}
            />
          </label>
          <button
            type="button"
            className={`pb-btn ${recording ? 'pb-btn-danger' : 'pb-btn-gold'}`}
            onClick={() => void toggleRecord()}
          >
            {recording ? '■ Stop Mic' : '● Record Mic'}
          </button>
          <button
            type="button"
            className="pb-btn"
            disabled={!audioBuf}
            onClick={() => {
              if (audioBuf)
                audioPreview.playBuffer(audioBuf, trimStart, trimEnd)
            }}
          >
            ▶ Audition
          </button>
        </div>

        <canvas
          ref={waveRef}
          width={640}
          height={130}
          className="pb-wave-canvas"
        />

        <div className="pb-grid-2">
          <Slider
            label="Trim Start"
            min={0}
            max={Math.max(0, Math.round((trimEnd - 0.02) * 100))}
            value={Math.round(trimStart * 100)}
            display={`${Math.round(trimStart * 100)}%`}
            onChange={(v) => setTrimStart(v / 100)}
          />
          <Slider
            label="Trim End"
            min={Math.min(100, Math.round((trimStart + 0.02) * 100))}
            max={100}
            value={Math.round(trimEnd * 100)}
            display={`${Math.round(trimEnd * 100)}%`}
            onChange={(v) => setTrimEnd(v / 100)}
          />
        </div>

        <div className="pb-row">
          <input
            type="text"
            className="pb-input"
            maxLength={12}
            value={smpName}
            aria-label="Sample name"
            onChange={(e) => setSmpName(e.target.value.toUpperCase())}
          />
          <select
            className="pb-select"
            value={rootNote}
            aria-label="Root note"
            onChange={(e) => setRootNote(Number(e.target.value))}
          >
            {[36, 48, 50, 52, 53, 55, 57, 60, 62, 64, 65, 67, 69, 72].map(
              (m) => (
                <option key={m} value={m}>
                  Root {NOTE_LABELS[m % 12]}
                  {Math.floor(m / 12) - 1}
                </option>
              ),
            )}
          </select>
          <button
            type="button"
            className={`pb-btn ${loopOn ? 'pb-btn-active' : ''}`}
            onClick={() => setLoopOn((l) => !l)}
          >
            Loop: {loopOn ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            className={`pb-btn ${normOn ? 'pb-btn-active' : ''}`}
            onClick={() => setNormOn((n) => !n)}
          >
            Normalize: {normOn ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            className="pb-btn pb-btn-accent"
            onClick={() => void pushMelodic()}
          >
            Push → USR{targetSlot + 1}
          </button>
        </div>
      </section>

      {/* 16-Pad Custom Drum Kit Builder */}
      <section className="pb-card">
        <div className="pb-card-head">
          <h2 className="pb-card-title">16-Pad Custom Drum Kit Builder</h2>
          <span className="pb-muted">
            {kitPads.filter(Boolean).length} / 16 pads loaded
          </span>
        </div>
        <div className="pb-pad-grid">
          {DRUM_LANE_NAMES.map((laneName, idx) => {
            const loaded = kitPads[idx]
            return (
              <label
                key={laneName}
                className={`pb-pad ${loaded ? 'is-loaded' : ''}`}
              >
                <span
                  style={{ fontSize: '0.68rem', color: 'var(--pb-accent-2)' }}
                >
                  {laneName}
                </span>
                <span style={{ fontSize: '0.68rem' }}>
                  {loaded ? loaded.name : '+ Load'}
                </span>
                <input
                  type="file"
                  accept="audio/*"
                  hidden
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) void loadPadFile(idx, f)
                  }}
                />
              </label>
            )
          })}
        </div>
        <p className="pb-muted">
          Tip: Load WAV/MP3 hits onto pads above, then use the legacy desktop
          kit tool or USR{targetSlot + 1} melodic push for multi-slot kits.
        </p>
      </section>
    </>
  )
}
