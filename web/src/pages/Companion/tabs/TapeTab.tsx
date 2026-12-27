/* SPDX-License-Identifier: GPL-3.0-only */
/**
 * PersianBox 1.1.0 — OP-1 4-Track Stereo Tape Deck & Vinyl Album Mastering Deck.
 * Pure #000000 Neo-OLED UI for Galaxy S26 Ultra with dual-source recording
 * (Built-in Digital Engine or FM-1 USB Audio / Mic), splice tools (SPLIT/LIFT/DROP),
 * 0.5x/1x/2x varispeed, REV reverse, Vinyl Side A/B mastering, 16-bit WAV export,
 * IndexedDB Vault save/load, and FM-1 hardware USR1–4 bridge.
 */
import { useEffect, useRef, useState } from 'react'

import { audioPreview } from '../lib/audioPreview'
import { companionDevice, type Fm1TapeStatus } from '../lib/device'
import { triggerHaptic, type Store } from '../lib/fm1Pages'
import {
  computeClipPeaks,
  createInitialTapeTracks,
  downmixClipMono,
  dropClipAt,
  encodeWav16Stereo,
  findTapeEndSec,
  formatTapeTime,
  liftClipAt,
  listTapeSessions,
  loadTapeSession,
  mixTapeToStereo,
  saveTapeSession,
  splitClipAt,
  TAPE_MAX_SEC,
  type TapeClip,
  type TapeSessionMeta,
  type TapeTrackState,
} from '../lib/tapeEngine'

export function TapeTab({ store }: { store: Store }) {
  const cvsRef = useRef<HTMLCanvasElement>(null)
  const playSrcRef = useRef<AudioBufferSourceNode | null>(null)
  const playTimerRef = useRef<number | null>(null)
  const playStartWallRef = useRef<number>(0)
  const playStartHeadRef = useRef<number>(0)
  const recRef = useRef<MediaRecorder | null>(null)
  const recChunksRef = useRef<Blob[]>([])
  const recStreamRef = useRef<MediaStream | null>(null)
  const recOwnsStreamRef = useRef<boolean>(false)
  const recStartHeadRef = useRef<number>(0)
  const recTrackIdRef = useRef<number>(0)

  const [mode, setMode] = useState<'tape' | 'album'>('tape')
  const [tracks, setTracks] = useState<TapeTrackState[]>(() =>
    createInitialTapeTracks(),
  )
  const [playheadSec, setPlayheadSec] = useState<number>(0)
  const [viewSpanSec, setViewSpanSec] = useState<number>(16)
  const [inSec, setInSec] = useState<number>(0)
  const [outSec, setOutSec] = useState<number>(8)
  const [loopOn, setLoopOn] = useState<boolean>(true)
  const [speed, setSpeed] = useState<0.5 | 1 | 2>(1)
  const [rev, setRev] = useState<boolean>(false)
  const [srcMode, setSrcMode] = useState<'engine' | 'mic'>('engine')
  const [playing, setPlaying] = useState<boolean>(false)
  const [recording, setRecording] = useState<boolean>(false)
  const [clipboard, setClipboard] = useState<TapeClip | null>(null)

  /* Vinyl Album mastering */
  const [side, setSide] = useState<'A' | 'B'>('A')
  const [vinylDrive, setVinylDrive] = useState<number>(0.22)
  const [eqLow, setEqLow] = useState<number>(0)
  const [eqMid, setEqMid] = useState<number>(0)
  const [eqHigh, setEqHigh] = useState<number>(0)
  const [sessionName, setSessionName] = useState<string>('Isfahan Session')
  const [sessions, setSessions] = useState<TapeSessionMeta[]>([])
  const [fm1Status, setFm1Status] = useState<Fm1TapeStatus | null>(null)

  useEffect(() => {
    void listTapeSessions()
      .then(setSessions)
      .catch(() => {})
    return (): void => {
      stopPlayback()
      if (recRef.current && recRef.current.state !== 'inactive') {
        recRef.current.stop()
      }
    }
  }, [])

  /* Animate OP-1 dual spinning Shamseh cassette reels OR Vinyl Turntable */
  useEffect(() => {
    const cvs = cvsRef.current
    if (!cvs) return
    const ctx = cvs.getContext('2d')
    if (!ctx) return

    let rafId = 0
    let spin = 0
    let last = performance.now()

    const render = (now: number): void => {
      const rect = cvs.getBoundingClientRect()
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const w = Math.max(220, Math.round(rect.width * dpr))
      const h = Math.max(100, Math.round(rect.height * dpr))
      if (cvs.width !== w || cvs.height !== h) {
        cvs.width = w
        cvs.height = h
      }
      const dt = (now - last) / 1000
      last = now
      if (playing || recording) {
        spin += dt * speed * (rev ? -1 : 1) * 2.4
      }

      const cs = getComputedStyle(document.documentElement)
      const k1 = cs.getPropertyValue('--pb-k1').trim() || '#14c8c8'
      const k2 = cs.getPropertyValue('--pb-k2').trim() || '#e84c6f'
      const k3 = cs.getPropertyValue('--pb-k3').trim() || '#f2b830'
      const k4 = cs.getPropertyValue('--pb-k4').trim() || '#22c984'

      ctx.fillStyle = '#000000'
      ctx.fillRect(0, 0, w, h)

      if (mode === 'tape') {
        const cy = h * 0.52
        const r = Math.min(h * 0.36, w * 0.14)
        const lcx = w * 0.25
        const rcx = w * 0.75
        /* Cassette window outline */
        ctx.strokeStyle = 'rgba(255,255,255,0.16)'
        ctx.lineWidth = 1.4 * dpr
        ctx.strokeRect(10 * dpr, 8 * dpr, w - 20 * dpr, h - 16 * dpr)
        /* Ribbon path */
        ctx.strokeStyle = k3
        ctx.beginPath()
        ctx.moveTo(lcx + r * 0.7, cy + r * 0.65)
        ctx.lineTo(rcx - r * 0.7, cy + r * 0.65)
        ctx.stroke()
        ;[lcx, rcx].forEach((cx) => {
          ctx.strokeStyle = recording ? k2 : k1
          ctx.lineWidth = 2 * dpr
          ctx.beginPath()
          ctx.arc(cx, cy, r, 0, Math.PI * 2)
          ctx.stroke()
          ctx.strokeStyle = '#ffffff'
          ctx.beginPath()
          ctx.arc(cx, cy, r * 0.4, 0, Math.PI * 2)
          ctx.stroke()
          /* 6-point Shamseh spokes */
          ctx.strokeStyle = k3
          ctx.lineWidth = 1.6 * dpr
          for (let i = 0; i < 6; i++) {
            const a = spin + (i * Math.PI) / 3
            ctx.beginPath()
            ctx.moveTo(cx + Math.cos(a) * r * 0.42, cy + Math.sin(a) * r * 0.42)
            ctx.lineTo(cx + Math.cos(a) * r * 0.88, cy + Math.sin(a) * r * 0.88)
            ctx.stroke()
          }
        })
        ctx.fillStyle = recording ? k2 : playing ? k4 : '#ffffff'
        ctx.font = `700 ${Math.round(13 * dpr)}px ui-monospace, monospace`
        ctx.textAlign = 'center'
        ctx.fillText(formatTapeTime(playheadSec), w * 0.5, cy - 2 * dpr)
        ctx.font = `700 ${Math.round(9.5 * dpr)}px ui-monospace, monospace`
        ctx.fillStyle = k3
        ctx.fillText(
          `${speed}× ${rev ? 'REV' : 'FWD'} · ${recording ? 'REC' : playing ? 'PLAY' : 'STOP'}`,
          w * 0.5,
          cy + 14 * dpr,
        )
      } else {
        /* Vinyl Album Turntable */
        const cx = w * 0.42
        const cy = h * 0.5
        const r = Math.min(h * 0.42, w * 0.24)
        ctx.strokeStyle = 'rgba(255,255,255,0.18)'
        ctx.lineWidth = 1.5 * dpr
        for (let g = 0.55; g <= 0.98; g += 0.1) {
          ctx.beginPath()
          ctx.arc(cx, cy, r * g, 0, Math.PI * 2)
          ctx.stroke()
        }
        /* Center Persian label */
        ctx.fillStyle = side === 'A' ? k1 : k2
        ctx.beginPath()
        ctx.arc(cx, cy, r * 0.36, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = k3
        ctx.lineWidth = 1.8 * dpr
        ctx.beginPath()
        ctx.moveTo(cx + Math.cos(spin) * r * 0.1, cy + Math.sin(spin) * r * 0.1)
        ctx.lineTo(
          cx + Math.cos(spin) * r * 0.34,
          cy + Math.sin(spin) * r * 0.34,
        )
        ctx.stroke()
        ctx.fillStyle = '#000000'
        ctx.beginPath()
        ctx.arc(cx, cy, r * 0.08, 0, Math.PI * 2)
        ctx.fill()
        /* Tonearm */
        const armBaseX = w * 0.78
        const armBaseY = h * 0.22
        ctx.strokeStyle = '#e8f1ff'
        ctx.lineWidth = 2.4 * dpr
        ctx.beginPath()
        ctx.arc(armBaseX, armBaseY, 6 * dpr, 0, Math.PI * 2)
        ctx.moveTo(armBaseX, armBaseY)
        ctx.lineTo(
          playing ? cx + r * 0.58 : w * 0.84,
          playing ? cy + r * 0.25 : h * 0.72,
        )
        ctx.stroke()
        ctx.fillStyle = k3
        ctx.font = `700 ${Math.round(11 * dpr)}px ui-monospace, monospace`
        ctx.textAlign = 'left'
        ctx.fillText(`SIDE ${side}`, w * 0.65, h * 0.82)
        ctx.fillStyle = '#9bb0d0'
        ctx.font = `700 ${Math.round(9.5 * dpr)}px ui-monospace, monospace`
        ctx.fillText(`DRV ${Math.round(vinylDrive * 100)}%`, w * 0.65, h * 0.92)
      }
      rafId = requestAnimationFrame(render)
    }
    rafId = requestAnimationFrame(render)
    return (): void => cancelAnimationFrame(rafId)
  }, [mode, playing, recording, speed, rev, playheadSec, side, vinylDrive])

  const stopPlayback = (): void => {
    if (playSrcRef.current) {
      try {
        playSrcRef.current.stop()
      } catch {
        /* ignore */
      }
      playSrcRef.current = null
    }
    if (playTimerRef.current !== null) {
      window.clearInterval(playTimerRef.current)
      playTimerRef.current = null
    }
    setPlaying(false)
  }

  const startPlayback = (): void => {
    stopPlayback()
    const ctx = audioPreview.getAudioContext()
    if (!ctx) {
      store.showToast('WebAudio unavailable')
      return
    }
    const startSec = loopOn ? inSec : playheadSec
    const endSec = loopOn
      ? Math.max(startSec + 0.2, outSec)
      : Math.max(startSec + 1, findTapeEndSec(tracks))
    const mixed = mixTapeToStereo(tracks, {
      sampleRate: ctx.sampleRate,
      startSec,
      endSec,
      speed,
      reverse: rev,
      vinylDrive,
      eqLow,
      eqMid,
      eqHigh,
    })
    const buf = ctx.createBuffer(2, mixed.left.length, mixed.sampleRate)
    buf.getChannelData(0).set(mixed.left)
    buf.getChannelData(1).set(mixed.right)

    const src = ctx.createBufferSource()
    src.buffer = buf
    src.loop = loopOn
    src.connect(ctx.destination)
    src.onended = (): void => {
      if (!loopOn) stopPlayback()
    }
    playSrcRef.current = src
    playStartWallRef.current = performance.now()
    playStartHeadRef.current = startSec
    src.start(0)
    setPlaying(true)
    const span = endSec - startSec
    playTimerRef.current = window.setInterval(() => {
      const elapsed =
        ((performance.now() - playStartWallRef.current) / 1000) * speed
      const next = loopOn
        ? startSec + (elapsed % span)
        : Math.min(endSec, startSec + elapsed)
      setPlayheadSec(next)
    }, 60)
  }

  const stopRecording = (): void => {
    const rec = recRef.current
    if (rec && rec.state !== 'inactive') {
      rec.stop()
    }
    setRecording(false)
  }

  const startRecording = async (): Promise<void> => {
    if (recording) {
      stopRecording()
      return
    }
    const armed = tracks.find((t) => t.armed) ?? tracks[0]
    let stream: MediaStream | null = null
    let owns = false
    if (srcMode === 'engine') {
      stream = audioPreview.getMasterStream()
      if (!stream) {
        store.showToast('Engine audio stream unavailable')
        return
      }
      if (!store.playing) store.togglePlay()
    } else {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true })
        owns = true
      } catch {
        store.showToast('USB Audio / Mic permission denied')
        return
      }
    }
    recStreamRef.current = stream
    recOwnsStreamRef.current = owns
    recChunksRef.current = []
    recStartHeadRef.current = playheadSec
    recTrackIdRef.current = armed.id

    const recorder = new MediaRecorder(stream)
    recorder.ondataavailable = (ev: BlobEvent): void => {
      if (ev.data.size > 0) recChunksRef.current.push(ev.data)
    }
    recorder.onstop = (): void => {
      const chunks = recChunksRef.current
      const startAt = recStartHeadRef.current
      const tid = recTrackIdRef.current
      if (recOwnsStreamRef.current && recStreamRef.current) {
        recStreamRef.current.getTracks().forEach((tr) => tr.stop())
      }
      recStreamRef.current = null
      if (!chunks.length) return
      void (async (): Promise<void> => {
        try {
          const blob = new Blob(chunks, {
            type: recorder.mimeType || 'audio/webm',
          })
          const decoded = await audioPreview.decodeAudioFile(blob)
          const left = decoded.getChannelData(0).slice()
          const right =
            decoded.numberOfChannels > 1
              ? decoded.getChannelData(1).slice()
              : left.slice()
          const clip: TapeClip = {
            id: `clip_${Date.now()}`,
            startSec: startAt,
            durationSec: decoded.duration,
            sampleRate: decoded.sampleRate,
            left,
            right,
          }
          setTracks((prev) =>
            prev.map((tr) =>
              tr.id === tid ? { ...tr, clips: [...tr.clips, clip] } : tr,
            ),
          )
          const nextEnd = Math.min(TAPE_MAX_SEC, startAt + decoded.duration)
          if (nextEnd > outSec) setOutSec(nextEnd)
          if (nextEnd > viewSpanSec)
            setViewSpanSec(Math.min(TAPE_MAX_SEC, Math.ceil(nextEnd * 1.2)))
          store.showToast(
            `Recorded ${decoded.duration.toFixed(1)}s to ${armed.label}`,
          )
        } catch {
          store.showToast('Failed to decode recorded take')
        }
      })()
    }
    recRef.current = recorder
    recorder.start(120)
    setRecording(true)
    store.showToast(
      `Recording ${srcMode === 'engine' ? 'Engine' : 'USB/Mic'} → ${armed.label}`,
    )
  }

  const armedTrack = tracks.find((t) => t.armed) ?? tracks[0]

  const onSplit = (): void => {
    triggerHaptic(5)
    setTracks((prev) =>
      prev.map((tr) =>
        tr.id === armedTrack.id
          ? { ...tr, clips: splitClipAt(tr.clips, playheadSec) }
          : tr,
      ),
    )
    store.showToast(
      `SPLIT ${armedTrack.label} @ ${formatTapeTime(playheadSec)}`,
    )
  }

  const onLift = (): void => {
    triggerHaptic(5)
    const res = liftClipAt(armedTrack.clips, playheadSec)
    if (!res.lifted) {
      store.showToast('No clip under playhead')
      return
    }
    setClipboard(res.lifted)
    setTracks((prev) =>
      prev.map((tr) =>
        tr.id === armedTrack.id ? { ...tr, clips: res.clips } : tr,
      ),
    )
    store.showToast(`LIFTED from ${armedTrack.label}`)
  }

  const onDrop = (): void => {
    triggerHaptic(5)
    if (!clipboard) {
      store.showToast('Clipboard empty — LIFT first')
      return
    }
    setTracks((prev) =>
      prev.map((tr) =>
        tr.id === armedTrack.id
          ? { ...tr, clips: dropClipAt(tr.clips, clipboard, playheadSec) }
          : tr,
      ),
    )
    store.showToast(
      `DROPPED → ${armedTrack.label} @ ${formatTapeTime(playheadSec)}`,
    )
  }

  const onExportWav = (): void => {
    triggerHaptic(8)
    const end = Math.max(inSec + 0.5, findTapeEndSec(tracks))
    const sr = 44100
    const mixed = mixTapeToStereo(tracks, {
      sampleRate: sr,
      startSec: loopOn ? inSec : 0,
      endSec: loopOn ? Math.max(inSec + 0.5, outSec) : end,
      speed,
      reverse: rev,
      vinylDrive,
      eqLow,
      eqMid,
      eqHigh,
    })
    const wav = encodeWav16Stereo(mixed.left, mixed.right, sr)
    const blob = new Blob([wav as unknown as BlobPart], { type: 'audio/wav' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${sessionName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_side_${side}.wav`
    a.click()
    URL.revokeObjectURL(url)
    store.showToast(`Exported 16-bit WAV (Side ${side})`)
  }

  const onSaveSession = async (): Promise<void> => {
    try {
      await saveTapeSession(sessionName, side, tracks)
      const list = await listTapeSessions()
      setSessions(list)
      store.showToast(`Saved "${sessionName}" to Tape Vault`)
    } catch {
      store.showToast('Tape save failed')
    }
  }

  const onLoadSession = async (id: string): Promise<void> => {
    try {
      const rec = await loadTapeSession(id)
      if (!rec) return
      setTracks(rec.tracks)
      setSessionName(rec.meta.name)
      setSide(rec.meta.side)
      setViewSpanSec(
        Math.max(8, Math.min(TAPE_MAX_SEC, rec.meta.durationSec * 1.1)),
      )
      store.showToast(`Loaded "${rec.meta.name}"`)
    } catch {
      store.showToast('Tape load failed')
    }
  }

  const onFm1Op = async (op: number, val = 0, label = ''): Promise<void> => {
    if (store.deviceInfo.mode === 'offline') {
      store.showToast('Connect FM-1 USB or DEMO first')
      return
    }
    try {
      const st = await companionDevice.sendTapeOp(op, val)
      setFm1Status(st)
      if (label) store.showToast(label)
    } catch {
      store.showToast('FM-1 tape command failed')
    }
  }

  const onPushToUsr = async (slot: number): Promise<void> => {
    if (store.deviceInfo.mode === 'offline') {
      store.showToast('Connect FM-1 USB or DEMO first')
      return
    }
    const clip = armedTrack.clips[0]
    if (!clip) {
      store.showToast(`No audio clip on ${armedTrack.label}`)
      return
    }
    try {
      const mono = downmixClipMono(clip)
      await companionDevice.uploadSampleSlot(
        slot,
        `TAPE${slot + 1}`,
        mono,
        clip.sampleRate,
        { root: 60, loop: false, normalizeAudio: true },
        store.setProgress,
      )
      store.showToast(`Pushed ${armedTrack.label} → FM-1 USR${slot + 1}`)
    } catch {
      store.showToast('Upload to FM-1 failed')
    }
  }

  return (
    <div className="neo-tape-deck neo-mono">
      {/* Mode switch */}
      <div className="neo-tape-row">
        <button
          type="button"
          className={`neo-pill ${mode === 'tape' ? 'is-play' : ''}`}
          onClick={() => setMode('tape')}
        >
          TAPE (4-TRK)
        </button>
        <button
          type="button"
          className={`neo-pill ${mode === 'album' ? 'is-lock' : ''}`}
          onClick={() => setMode('album')}
        >
          ALBUM (VINYL A/B)
        </button>
        <button
          type="button"
          className={`neo-pill ${srcMode === 'engine' ? 'is-usb' : 'is-lock'}`}
          onClick={() => setSrcMode((s) => (s === 'engine' ? 'mic' : 'engine'))}
        >
          SRC: {srcMode === 'engine' ? 'ENGINE' : 'USB MIC'}
        </button>
      </div>

      {/* Animated OP-1 Reel / Vinyl Turntable Canvas */}
      <div className="neo-tape-canvas-wrap">
        <canvas ref={cvsRef} className="neo-tape-canvas" />
      </div>

      {/* 4 Horizontal Stereo Track Lanes */}
      <div
        className="neo-tape-lanes"
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          const frac = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))
          setPlayheadSec(frac * viewSpanSec)
        }}
      >
        {tracks.map((tr) => (
          <div
            key={tr.id}
            className={`neo-tape-lane ${tr.armed ? 'is-armed' : ''} ${tr.mute ? 'is-muted' : ''}`}
          >
            <span className="neo-tape-lane-lbl" style={{ color: tr.color }}>
              {tr.label}
            </span>
            <div className="neo-tape-lane-bar">
              {tr.clips.map((c) => {
                const leftPct = (c.startSec / viewSpanSec) * 100
                const widthPct = Math.max(
                  1.5,
                  (c.durationSec / viewSpanSec) * 100,
                )
                const peaks = computeClipPeaks(c, 32)
                return (
                  <div
                    key={c.id}
                    className="neo-tape-clip"
                    style={{
                      left: `${leftPct}%`,
                      width: `${widthPct}%`,
                      borderColor: tr.color,
                    }}
                  >
                    <div className="neo-tape-peaks">
                      {peaks.map((pk, idx) => (
                        <span
                          key={idx}
                          style={{
                            height: `${Math.max(12, Math.round(pk * 100))}%`,
                            background: tr.color,
                          }}
                        />
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        ))}
        {/* IN / OUT loop range & playhead needle */}
        <div
          className="neo-tape-loop"
          style={{
            left: `${(inSec / viewSpanSec) * 100}%`,
            width: `${Math.max(0, ((outSec - inSec) / viewSpanSec) * 100)}%`,
          }}
        />
        <div
          className="neo-tape-head"
          style={{
            left: `${Math.min(100, (playheadSec / viewSpanSec) * 100)}%`,
          }}
        />
      </div>

      {/* Transport & Loop Controls */}
      <div className="neo-tape-row">
        <button
          type="button"
          className={`neo-pill ${recording ? 'is-rec' : ''}`}
          onClick={() => void startRecording()}
        >
          {recording ? '● STOP REC' : '● REC'}
        </button>
        <button
          type="button"
          className={`neo-pill ${playing ? 'is-play' : ''}`}
          onClick={() => (playing ? stopPlayback() : startPlayback())}
        >
          {playing ? '■ STOP' : '▶ PLAY'}
        </button>
        <button
          type="button"
          className="neo-pill"
          onClick={() => setInSec(playheadSec)}
        >
          IN
        </button>
        <button
          type="button"
          className="neo-pill"
          onClick={() => setOutSec(Math.max(inSec + 0.25, playheadSec))}
        >
          OUT
        </button>
        <button
          type="button"
          className={`neo-pill ${loopOn ? 'is-usb' : ''}`}
          onClick={() => setLoopOn((l) => !l)}
        >
          LOOP {loopOn ? 'ON' : 'OFF'}
        </button>
      </div>

      {/* Splice + Varispeed + Reverse */}
      <div className="neo-tape-row">
        <button type="button" className="neo-pill" onClick={onSplit}>
          SPLIT
        </button>
        <button type="button" className="neo-pill" onClick={onLift}>
          LIFT
        </button>
        <button
          type="button"
          className="neo-pill"
          disabled={!clipboard}
          onClick={onDrop}
        >
          DROP
        </button>
        {([0.5, 1, 2] as const).map((sp) => (
          <button
            key={sp}
            type="button"
            className={`neo-pill ${speed === sp ? 'is-usb' : ''}`}
            onClick={() => setSpeed(sp)}
          >
            {sp}×
          </button>
        ))}
        <button
          type="button"
          className={`neo-pill ${rev ? 'is-lock' : ''}`}
          onClick={() => setRev((r) => !r)}
        >
          REV
        </button>
      </div>

      {/* Track Arm / Mute / Solo / Gain Matrix */}
      <div className="neo-tape-mixer">
        {tracks.map((tr) => (
          <div
            key={tr.id}
            className="neo-tape-strip"
            style={{ borderTopColor: tr.color }}
          >
            <div className="neo-tape-strip-top">
              <strong style={{ color: tr.color }}>{tr.label}</strong>
              <span>{tr.clips.length}c</span>
            </div>
            <div className="neo-tape-strip-btns">
              <button
                type="button"
                className={`neo-mini-btn ${tr.armed ? 'is-rec' : ''}`}
                onClick={() =>
                  setTracks((prev) =>
                    prev.map((x) => ({ ...x, armed: x.id === tr.id })),
                  )
                }
              >
                R
              </button>
              <button
                type="button"
                className={`neo-mini-btn ${tr.mute ? 'is-lock' : ''}`}
                onClick={() =>
                  setTracks((prev) =>
                    prev.map((x) =>
                      x.id === tr.id ? { ...x, mute: !x.mute } : x,
                    ),
                  )
                }
              >
                M
              </button>
              <button
                type="button"
                className={`neo-mini-btn ${tr.solo ? 'is-usb' : ''}`}
                onClick={() =>
                  setTracks((prev) =>
                    prev.map((x) =>
                      x.id === tr.id ? { ...x, solo: !x.solo } : x,
                    ),
                  )
                }
              >
                S
              </button>
            </div>
            <input
              type="range"
              min={0}
              max={1.5}
              step={0.05}
              value={tr.gain}
              aria-label={`${tr.label} gain`}
              onChange={(e) => {
                const g = Number(e.target.value)
                setTracks((prev) =>
                  prev.map((x) => (x.id === tr.id ? { ...x, gain: g } : x)),
                )
              }}
            />
          </div>
        ))}
      </div>

      {/* Vinyl Mastering Section */}
      {mode === 'album' && (
        <div className="neo-tape-album">
          <div className="neo-tape-row">
            <button
              type="button"
              className={`neo-pill ${side === 'A' ? 'is-usb' : ''}`}
              onClick={() => setSide('A')}
            >
              SIDE A
            </button>
            <button
              type="button"
              className={`neo-pill ${side === 'B' ? 'is-lock' : ''}`}
              onClick={() => setSide('B')}
            >
              SIDE B
            </button>
            <button
              type="button"
              className="neo-pill is-play"
              onClick={onExportWav}
            >
              EXPORT 16-BIT WAV
            </button>
          </div>
          <label className="neo-tape-slider">
            <span>DRIVE {Math.round(vinylDrive * 100)}%</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={vinylDrive}
              onChange={(e) => setVinylDrive(Number(e.target.value))}
            />
          </label>
          <div className="neo-tape-eq">
            <label className="neo-tape-slider">
              <span>LOW {eqLow > 0 ? `+${eqLow}` : eqLow}dB</span>
              <input
                type="range"
                min={-12}
                max={12}
                step={1}
                value={eqLow}
                onChange={(e) => setEqLow(Number(e.target.value))}
              />
            </label>
            <label className="neo-tape-slider">
              <span>MID {eqMid > 0 ? `+${eqMid}` : eqMid}dB</span>
              <input
                type="range"
                min={-12}
                max={12}
                step={1}
                value={eqMid}
                onChange={(e) => setEqMid(Number(e.target.value))}
              />
            </label>
            <label className="neo-tape-slider">
              <span>HI {eqHigh > 0 ? `+${eqHigh}` : eqHigh}dB</span>
              <input
                type="range"
                min={-12}
                max={12}
                step={1}
                value={eqHigh}
                onChange={(e) => setEqHigh(Number(e.target.value))}
              />
            </label>
          </div>
        </div>
      )}

      {/* FM-1 Hardware Bridge */}
      <div className="neo-tape-bridge">
        <span className="neo-tape-sec-lbl">
          FM-1 FLASH TAPE BRIDGE{' '}
          {fm1Status
            ? `(${fm1Status.play ? 'PLAY' : 'STOP'} · USR:${fm1Status.has.toString(2).padStart(4, '0')})`
            : ''}
        </span>
        <div className="neo-tape-row">
          <button
            type="button"
            className="neo-pill"
            onClick={() =>
              void onFm1Op(1, fm1Status?.play ? 0 : 1, 'Toggled FM-1 tape')
            }
          >
            FM-1 {fm1Status?.play ? 'STOP' : 'PLAY'}
          </button>
          <button
            type="button"
            className="neo-pill"
            onClick={() =>
              void onFm1Op(3, fm1Status?.half ? 0 : 1, 'Toggled FM-1 0.5×')
            }
          >
            0.5×
          </button>
          <button
            type="button"
            className="neo-pill"
            onClick={() =>
              void onFm1Op(4, fm1Status?.rev ? 0 : 1, 'Toggled FM-1 REV')
            }
          >
            REV
          </button>
        </div>
        <div className="neo-tape-row">
          {[0, 1, 2, 3].map((slot) => (
            <button
              key={`b_${slot}`}
              type="button"
              className="neo-pill"
              onClick={() =>
                void onFm1Op(6, slot, `Bounce requested → FM-1 USR${slot + 1}`)
              }
            >
              BNC USR{slot + 1}
            </button>
          ))}
        </div>
        <div className="neo-tape-row">
          {[0, 1, 2, 3].map((slot) => (
            <button
              key={`p_${slot}`}
              type="button"
              className="neo-pill is-usb"
              onClick={() => void onPushToUsr(slot)}
            >
              PUSH → USR{slot + 1}
            </button>
          ))}
        </div>
      </div>

      {/* Vault Save / Load */}
      <div className="neo-tape-vault">
        <div className="neo-tape-row">
          <input
            type="text"
            className="neo-tape-input"
            value={sessionName}
            onChange={(e) => setSessionName(e.target.value)}
            placeholder="Session name"
          />
          <button
            type="button"
            className="neo-pill"
            onClick={() => void onSaveSession()}
          >
            SAVE VAULT
          </button>
          <button type="button" className="neo-pill" onClick={onExportWav}>
            WAV ↓
          </button>
        </div>
        {sessions.length > 0 && (
          <div className="neo-tape-sessions">
            {sessions.slice(0, 4).map((s) => (
              <button
                key={s.id}
                type="button"
                className="neo-pill"
                onClick={() => void onLoadSession(s.id)}
              >
                {s.name} ({s.side})
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
