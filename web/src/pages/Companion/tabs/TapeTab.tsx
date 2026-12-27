/* SPDX-License-Identifier: GPL-3.0-only */
/**
 * PersianBox 1.1.0 — OP-1 4-Track Stereo Tape Deck & Vinyl Album Mastering Deck.
 * Faithful 1:1 pure-#000000 Neo-OLED build matching 52dc5c92-cf27-4e29-93b0-6f9d2dc63bd4.jpeg
 * and panel 9 of op1_persian_screens_grid_1798352141232.jpg.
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

function fmtTimecode(sec: number): string {
  const s = Math.max(0, Math.min(TAPE_MAX_SEC, sec))
  const m = Math.floor(s / 60)
  const r = Math.floor(s % 60)
  const c = Math.floor((s - Math.floor(s)) * 100)
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}:${String(c).padStart(2, '0')}`
}

function fmtMMSS(sec: number): string {
  const s = Math.max(0, Math.min(TAPE_MAX_SEC, sec))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`
}

function getPal(): [string, string, string, string] {
  const cs = getComputedStyle(document.documentElement)
  return [
    cs.getPropertyValue('--pb-k1').trim() || '#14c8c8',
    cs.getPropertyValue('--pb-k2').trim() || '#e84c6f',
    cs.getPropertyValue('--pb-k3').trim() || '#f2b830',
    cs.getPropertyValue('--pb-k4').trim() || '#22c984',
  ]
}

export function TapeTab({
  store,
  onClose,
}: {
  store: Store
  onClose: () => void
}) {
  const reelCvsRef = useRef<HTMLCanvasElement>(null)
  const waveCvsRef = useRef<HTMLCanvasElement>(null)
  const playSrcRef = useRef<AudioBufferSourceNode | null>(null)
  const playTimerRef = useRef<number | null>(null)
  const playStartWallRef = useRef<number>(0)
  const recRef = useRef<MediaRecorder | null>(null)
  const recChunksRef = useRef<Blob[]>([])
  const recStreamRef = useRef<MediaStream | null>(null)
  const recOwnsStreamRef = useRef<boolean>(false)
  const recStartHeadRef = useRef<number>(0)
  const recTrackIdRef = useRef<number>(0)

  const [mode, setMode] = useState<'tape' | 'album'>('tape')
  const [waveSize, setWaveSize] = useState<{ w: number; h: number }>({
    w: 316,
    h: 300,
  })
  const [tracks, setTracks] = useState<TapeTrackState[]>(() => {
    const base = createInitialTapeTracks()
    const names = store.project.tracks.slice(0, 4).map((tr) => tr.name)
    return base.map((t, i) => ({
      ...t,
      label: names[i] ? names[i].slice(0, 10).toUpperCase() : `TRK ${i + 1}`,
    }))
  })
  const [playheadSec, setPlayheadSec] = useState<number>(3.0)
  const [viewSpanSec, setViewSpanSec] = useState<number>(8.5)
  const [inSec, setInSec] = useState<number>(1.0)
  const [outSec, setOutSec] = useState<number>(6.7)
  const [loopOn, setLoopOn] = useState<boolean>(true)
  const [speed, setSpeed] = useState<0.5 | 1 | 2>(1)
  const [rev, setRev] = useState<boolean>(false)
  const [srcMode, setSrcMode] = useState<'engine' | 'mic'>('engine')
  const [playing, setPlaying] = useState<boolean>(false)
  const [recording, setRecording] = useState<boolean>(false)
  const [clipboard, setClipboard] = useState<TapeClip | null>(null)
  const [bridgeOpen, setBridgeOpen] = useState<boolean>(false)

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
    const cvs = waveCvsRef.current
    let ro: ResizeObserver | null = null
    if (cvs && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver((entries) => {
        const r = entries[0]?.contentRect
        if (r && r.width > 40 && r.height > 40) {
          setWaveSize({ w: Math.round(r.width), h: Math.round(r.height) })
        }
      })
      ro.observe(cvs)
    }
    return (): void => {
      ro?.disconnect()
      stopPlayback()
      if (recRef.current && recRef.current.state !== 'inactive') {
        recRef.current.stop()
      }
    }
  }, [])

  /* Hero OP-1 Dual Concentric Reels / Vinyl Turntable Canvas */
  useEffect(() => {
    const cvs = reelCvsRef.current
    if (!cvs) return
    const ctx = cvs.getContext('2d')
    if (!ctx) return

    let rafId = 0
    let spin = 0.35
    let last = performance.now()

    const paint = (now: number): void => {
      const rect = cvs.getBoundingClientRect()
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const w = Math.max(300, Math.round(rect.width * dpr))
      const h = Math.max(170, Math.round(rect.height * dpr))
      if (cvs.width !== w || cvs.height !== h) {
        cvs.width = w
        cvs.height = h
      }
      const dt = (now - last) / 1000
      last = now
      if (playing || recording) {
        spin += dt * speed * (rev ? -1 : 1) * 2.1
      }

      const [k1, k2, k3, k4] = getPal()
      ctx.fillStyle = '#000000'
      ctx.fillRect(0, 0, w, h)

      const vw = 380
      const vh = 200
      const sc = Math.min(w / vw, h / vh)
      ctx.save()
      ctx.translate((w - vw * sc) * 0.5, (h - vh * sc) * 0.5)
      ctx.scale(sc, sc)
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'

      if (mode === 'tape') {
        /* Top status line inside hero viewport */
        ctx.fillStyle = recording ? k2 : 'rgba(232,76,111,0.75)'
        ctx.beginPath()
        ctx.arc(16, 14, 4.5, 0, Math.PI * 2)
        ctx.fill()
        ctx.font = '700 10px ui-monospace, monospace'
        ctx.textAlign = 'left'
        ctx.fillText('REC', 26, 17.5)

        ctx.fillStyle = k1
        ctx.textAlign = 'center'
        ctx.fillText(
          `${speed.toFixed(1)}x HI-FI · ${store.project.globals.bpm} BPM${rev ? ' · REV' : ''}`,
          190,
          17.5,
        )

        const lcx = 86
        const rcx = 294
        const cy = 94
        const outerR = 54

        /* Central tape bridge / head trapezoid */
        ctx.strokeStyle = 'rgba(255,255,255,0.28)'
        ctx.lineWidth = 1.4
        ctx.beginPath()
        ctx.moveTo(148, 198)
        ctx.lineTo(156, 152)
        ctx.lineTo(224, 152)
        ctx.lineTo(232, 198)
        ctx.stroke()

        /* Taut white tape ribbon over 4 circular rollers */
        const rollers: [number, number, number][] = [
          [116, 170, 8.5],
          [154, 160, 5.8],
          [226, 160, 5.8],
          [264, 170, 8.5],
        ]
        ctx.strokeStyle = '#ffffff'
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.moveTo(lcx - 22, cy + 49)
        ctx.lineTo(110, 177)
        ctx.lineTo(150, 164)
        ctx.lineTo(230, 164)
        ctx.lineTo(270, 177)
        ctx.lineTo(rcx + 22, cy + 49)
        ctx.stroke()

        rollers.forEach(([rx, ry, rr]) => {
          ctx.fillStyle = '#000000'
          ctx.strokeStyle = '#ffffff'
          ctx.lineWidth = 1.4
          ctx.beginPath()
          ctx.arc(rx, ry, rr, 0, Math.PI * 2)
          ctx.fill()
          ctx.stroke()
          ctx.strokeStyle = k1
          ctx.lineWidth = 1.2
          ctx.beginPath()
          ctx.arc(rx, ry, rr * 0.48, 0, Math.PI * 2)
          ctx.stroke()
        })

        /* Two Large Concentric-Groove Reels with OP-1 Hub Windows + Shamseh Rosette */
        ;[lcx, rcx].forEach((cx, rIdx) => {
          const fillFrac = rIdx === 0 ? 0.85 : 0.72
          ctx.strokeStyle = '#e8f1ff'
          ctx.lineWidth = 1.9
          ctx.beginPath()
          ctx.arc(cx, cy, outerR, 0, Math.PI * 2)
          ctx.stroke()
          /* Concentric wound tape rings */
          ctx.strokeStyle = 'rgba(255,255,255,0.28)'
          ctx.lineWidth = 0.9
          for (let g = 34; g < outerR * fillFrac; g += 4.2) {
            ctx.beginPath()
            ctx.arc(cx, cy, g, 0, Math.PI * 2)
            ctx.stroke()
          }
          /* Glowing cyan inner hub ring */
          ctx.save()
          ctx.strokeStyle = recording ? k2 : k1
          ctx.shadowColor = recording ? k2 : k1
          ctx.shadowBlur = 7
          ctx.lineWidth = 1.8
          ctx.beginPath()
          ctx.arc(cx, cy, 27, 0, Math.PI * 2)
          ctx.stroke()
          ctx.restore()

          ctx.strokeStyle = '#ffffff'
          ctx.lineWidth = 1.5
          ctx.beginPath()
          ctx.arc(cx, cy, 23, 0, Math.PI * 2)
          ctx.stroke()

          /* Spinning 3 OP-1 hub teeth + 8-petal Persian Shamseh rosette */
          ctx.save()
          ctx.translate(cx, cy)
          ctx.rotate(spin)
          for (let i = 0; i < 3; i++) {
            const a = (i * Math.PI * 2) / 3
            ctx.strokeStyle = '#e8f1ff'
            ctx.lineWidth = 1.3
            ctx.beginPath()
            ctx.arc(0, 0, 19, a - 0.35, a + 0.35)
            ctx.arc(0, 0, 13, a + 0.35, a - 0.35, true)
            ctx.closePath()
            ctx.stroke()
          }
          /* 8-petal Shamseh star center */
          ctx.strokeStyle = k1
          ctx.lineWidth = 1.0
          for (let i = 0; i < 8; i++) {
            const a = (i * Math.PI) / 4
            ctx.beginPath()
            ctx.moveTo(Math.cos(a) * 4, Math.sin(a) * 4)
            ctx.lineTo(Math.cos(a) * 11, Math.sin(a) * 11)
            ctx.stroke()
          }
          ctx.fillStyle = '#000000'
          ctx.strokeStyle = '#ffffff'
          ctx.lineWidth = 1.2
          ctx.beginPath()
          ctx.arc(0, 0, 4.5, 0, Math.PI * 2)
          ctx.fill()
          ctx.stroke()
          ctx.restore()
        })

        /* Center Reel Metadata + Progress Bar */
        ctx.fillStyle = 'rgba(255,255,255,0.68)'
        ctx.font = '700 8px ui-monospace, monospace'
        ctx.textAlign = 'center'
        ctx.fillText('TAPE REEL A / B', 190, 118)
        ctx.fillStyle = '#e8f1ff'
        ctx.fillText(`${fmtMMSS(playheadSec)} / 06:00`, 190, 130)
        ctx.strokeStyle = 'rgba(255,255,255,0.35)'
        ctx.lineWidth = 1
        ctx.strokeRect(162, 137, 56, 4.5)
        ctx.fillStyle = k1
        const progW = Math.max(
          4,
          Math.min(54, (playheadSec / TAPE_MAX_SEC) * 54),
        )
        ctx.fillRect(163, 138, progW, 2.5)
      } else {
        /* Authentic OP-1 Vinyl Album Turntable (matches panel 9 of op1_persian_screens_grid) */
        const cx = 170
        const cy = 100
        const r = 74

        /* Concentric vinyl grooves */
        ctx.strokeStyle = 'rgba(255,255,255,0.22)'
        ctx.lineWidth = 1.0
        for (let g = 34; g <= r - 4; g += 4.5) {
          ctx.beginPath()
          ctx.arc(cx, cy, g, 0, Math.PI * 2)
          ctx.stroke()
        }
        /* Outer glowing platter rim */
        ctx.save()
        ctx.strokeStyle = k3
        ctx.shadowColor = k3
        ctx.shadowBlur = 7
        ctx.lineWidth = 2.0
        ctx.beginPath()
        ctx.arc(cx, cy, r, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()

        /* Gold center label & spinning Shamseh marker */
        ctx.save()
        ctx.translate(cx, cy)
        ctx.rotate(spin)
        ctx.strokeStyle = k1
        ctx.lineWidth = 1.8
        ctx.beginPath()
        ctx.arc(0, 0, 26, 0, Math.PI * 2)
        ctx.stroke()
        ctx.strokeStyle = k3
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4
          ctx.beginPath()
          ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 6)
          ctx.lineTo(Math.cos(a) * 18, Math.sin(a) * 18)
          ctx.stroke()
        }
        ctx.fillStyle = '#000000'
        ctx.strokeStyle = '#ffffff'
        ctx.beginPath()
        ctx.arc(0, 0, 4.5, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
        ctx.restore()

        /* S-Shaped curved Tonearm + headshell */
        ctx.save()
        ctx.strokeStyle = k3
        ctx.shadowColor = k3
        ctx.shadowBlur = 5
        ctx.lineWidth = 2.2
        ctx.beginPath()
        ctx.arc(268, 32, 8, 0, Math.PI * 2)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(266, 39)
        ctx.bezierCurveTo(
          258,
          68,
          248,
          96,
          playing ? 216 : 254,
          playing ? 124 : 138,
        )
        ctx.stroke()
        /* Headshell */
        ctx.strokeStyle = k1
        ctx.strokeRect(playing ? 208 : 247, playing ? 122 : 136, 14, 7)
        ctx.restore()

        /* Right-side Pitch / Drive vertical fader */
        ctx.strokeStyle = 'rgba(255,255,255,0.28)'
        ctx.lineWidth = 1.4
        ctx.beginPath()
        ctx.moveTo(318, 42)
        ctx.lineTo(318, 162)
        ctx.stroke()
        const fy = 158 - vinylDrive * 108
        ctx.fillStyle = k3
        ctx.fillRect(309, fy - 4, 18, 8)

        /* Left-side strobe & LED indicators */
        ctx.strokeStyle = k1
        ctx.lineWidth = 1.4
        ctx.beginPath()
        ctx.arc(62, 52, 8, 0, Math.PI * 2)
        ctx.stroke()
        ctx.beginPath()
        ctx.arc(62, 148, 8, 0, Math.PI * 2)
        ctx.stroke()
        ctx.fillStyle = k4
        ctx.beginPath()
        ctx.arc(62, 52, 2.5, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = k3
        ctx.strokeRect(50, 162, 24, 10)
        ctx.fillStyle = k1
        ctx.font = '700 10px ui-monospace, monospace'
        ctx.textAlign = 'left'
        ctx.fillText(`ALBUM SIDE ${side}`, 16, 20)
        ctx.fillStyle = k3
        ctx.fillText(`DRV ${Math.round(vinylDrive * 100)}%`, 288, 182)
      }

      ctx.restore()
      rafId = requestAnimationFrame(paint)
    }

    rafId = requestAnimationFrame(paint)
    return (): void => cancelAnimationFrame(rafId)
  }, [
    mode,
    playing,
    recording,
    speed,
    rev,
    playheadSec,
    side,
    vinylDrive,
    store.project.globals.bpm,
  ])

  /* 4-Track Mirrored Filled Neon Waveform Timeline Canvas */
  useEffect(() => {
    const cvs = waveCvsRef.current
    if (!cvs) return
    const ctx = cvs.getContext('2d')
    if (!ctx) return
    const rect = cvs.getBoundingClientRect()
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const cssW = Math.max(waveSize.w, rect.width || 0)
    const cssH = Math.max(waveSize.h, rect.height || 0)
    const w = Math.max(200, Math.round(cssW * dpr))
    const h = Math.max(200, Math.round(cssH * dpr))
    if (cvs.width !== w || cvs.height !== h) {
      cvs.width = w
      cvs.height = h
    }

    const [k1, k2, k3, k4] = getPal()
    const colors = [k1, k2, k3, k4]
    const rulerH = 20 * dpr
    const laneH = (h - rulerH) / 4

    ctx.fillStyle = '#000000'
    ctx.fillRect(0, 0, w, h)

    /* Vertical second gridlines & ruler ticks */
    ctx.font = `700 ${Math.round(9 * dpr)}px ui-monospace, monospace`
    ctx.textAlign = 'center'
    for (let s = 0; s <= Math.ceil(viewSpanSec); s++) {
      const x = (s / viewSpanSec) * w
      ctx.strokeStyle = 'rgba(255,255,255,0.06)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(x, rulerH)
      ctx.lineTo(x, h)
      ctx.stroke()
      ctx.strokeStyle = 'rgba(255,255,255,0.28)'
      ctx.beginPath()
      ctx.moveTo(x, rulerH - (s % 2 === 0 ? 7 : 4) * dpr)
      ctx.lineTo(x, rulerH)
      ctx.stroke()
      if (s > 0 && s % 2 === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.48)'
        ctx.fillText(String(s).padStart(2, '0'), x, rulerH - 9 * dpr)
      }
    }

    /* Lane dividers & mirrored waveforms */
    tracks.forEach((tr, ti) => {
      const y0 = rulerH + ti * laneH
      const cy = y0 + laneH * 0.5
      const col = colors[ti]
      ctx.strokeStyle = 'rgba(255,255,255,0.09)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(0, y0)
      ctx.lineTo(w, y0)
      ctx.stroke()

      /* Faint centerline */
      ctx.strokeStyle = 'rgba(255,255,255,0.08)'
      ctx.beginPath()
      ctx.moveTo(0, cy)
      ctx.lineTo(w, cy)
      ctx.stroke()

      ctx.save()
      ctx.globalAlpha = tr.mute ? 0.22 : 1
      if (tr.clips.length > 0) {
        /* Real recorded clips */
        tr.clips.forEach((clip) => {
          const xStart = (clip.startSec / viewSpanSec) * w
          const clipW = Math.max(4 * dpr, (clip.durationSec / viewSpanSec) * w)
          const bins = Math.max(
            24,
            Math.min(180, Math.round(clipW / (2.2 * dpr))),
          )
          const peaks = computeClipPeaks(clip, bins)
          const ampMax = laneH * 0.42
          ctx.beginPath()
          peaks.forEach((pk, idx) => {
            const x = xStart + (idx / Math.max(1, bins - 1)) * clipW
            const y = cy - Math.max(0.06, pk) * ampMax
            if (idx === 0) ctx.moveTo(x, y)
            else ctx.lineTo(x, y)
          })
          for (let idx = peaks.length - 1; idx >= 0; idx--) {
            const x = xStart + (idx / Math.max(1, bins - 1)) * clipW
            const y = cy + Math.max(0.06, peaks[idx]) * ampMax
            ctx.lineTo(x, y)
          }
          ctx.closePath()
          ctx.fillStyle = col
          ctx.globalAlpha = tr.mute ? 0.1 : 0.26
          ctx.fill()
          ctx.globalAlpha = tr.mute ? 0.25 : 0.95
          ctx.strokeStyle = col
          ctx.lineWidth = 1.2 * dpr
          ctx.stroke()
        })
      } else {
        /* Subtle armed guide groove when empty (never fake recorded audio!) */
        ctx.strokeStyle = col
        ctx.globalAlpha = tr.armed ? 0.4 : 0.16
        ctx.lineWidth = 1.0 * dpr
        ctx.setLineDash([4 * dpr, 6 * dpr])
        ctx.beginPath()
        ctx.moveTo(0, cy)
        ctx.lineTo(w, cy)
        ctx.stroke()
        ctx.setLineDash([])
        if (tr.armed) {
          ctx.globalAlpha = 0.65
          ctx.fillStyle = col
          ctx.textAlign = 'left'
          ctx.font = `700 ${Math.round(8.5 * dpr)}px ui-monospace, monospace`
          ctx.fillText('ARMED — TAP ● REC TO CAPTURE', 8 * dpr, cy - 5 * dpr)
        }
      }
      ctx.restore()
    })

    /* Gold IN / OUT loop bracket rails + badges */
    const inX = Math.max(
      2 * dpr,
      Math.min(w - 2 * dpr, (inSec / viewSpanSec) * w),
    )
    const outX = Math.max(
      inX + 8 * dpr,
      Math.min(w - 2 * dpr, (outSec / viewSpanSec) * w),
    )
    if (loopOn) {
      ctx.fillStyle = 'rgba(242,184,48,0.06)'
      ctx.fillRect(inX, rulerH, outX - inX, h - rulerH)
    }
    ctx.strokeStyle = k3
    ctx.lineWidth = 1.8 * dpr
    ctx.beginPath()
    ctx.moveTo(inX, rulerH)
    ctx.lineTo(inX, h)
    ctx.moveTo(outX, rulerH)
    ctx.lineTo(outX, h)
    ctx.stroke()

    const drawBadge = (bx: number, by: number, txt: string): void => {
      const bw = (txt === 'IN' ? 20 : 26) * dpr
      const bh = 13 * dpr
      ctx.fillStyle = k3
      ctx.fillRect(bx - bw * 0.5, by, bw, bh)
      ctx.fillStyle = '#000000'
      ctx.font = `800 ${Math.round(8.5 * dpr)}px ui-monospace, monospace`
      ctx.textAlign = 'center'
      ctx.fillText(txt, bx, by + 9.5 * dpr)
    }
    drawBadge(Math.max(12 * dpr, inX), 3 * dpr, 'IN')
    drawBadge(Math.min(w - 15 * dpr, outX), 3 * dpr, 'OUT')
    drawBadge(Math.max(12 * dpr, inX), h - 15 * dpr, 'IN')
    drawBadge(Math.min(w - 15 * dpr, outX), h - 15 * dpr, 'OUT')

    /* Crisp 2px White Playhead Needle + Triangle Cap */
    const px = Math.max(
      1 * dpr,
      Math.min(w - 1 * dpr, (playheadSec / viewSpanSec) * w),
    )
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 2 * dpr
    ctx.beginPath()
    ctx.moveTo(px, rulerH)
    ctx.lineTo(px, h - 16 * dpr)
    ctx.stroke()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.moveTo(px - 5 * dpr, rulerH - 5 * dpr)
    ctx.lineTo(px + 5 * dpr, rulerH - 5 * dpr)
    ctx.lineTo(px, rulerH + 2 * dpr)
    ctx.closePath()
    ctx.fill()
  }, [
    tracks,
    viewSpanSec,
    inSec,
    outSec,
    loopOn,
    playheadSec,
    waveSize,
    store.palette,
  ])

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
    src.start(0)
    setPlaying(true)
    const span = endSec - startSec
    playTimerRef.current = window.setInterval(() => {
      const elapsed =
        ((performance.now() - playStartWallRef.current) / 1000) * speed
      setPlayheadSec(
        loopOn
          ? startSec + (elapsed % span)
          : Math.min(endSec, startSec + elapsed),
      )
    }, 50)
  }

  const stopRecording = (): void => {
    if (recRef.current && recRef.current.state !== 'inactive') {
      recRef.current.stop()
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
        store.showToast('Engine stream unavailable')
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
          if (nextEnd > viewSpanSec) {
            setViewSpanSec(Math.min(TAPE_MAX_SEC, Math.ceil(nextEnd * 1.15)))
          }
          store.showToast(
            `Recorded ${decoded.duration.toFixed(1)}s → ${armed.label}`,
          )
        } catch {
          store.showToast('Decode failed')
        }
      })()
    }
    recRef.current = recorder
    recorder.start(120)
    setRecording(true)
  }

  const armedTrack = tracks.find((t) => t.armed) ?? tracks[0]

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

  const onFm1Op = async (op: number, val = 0, msg = ''): Promise<void> => {
    if (store.deviceInfo.mode === 'offline') {
      store.showToast('Connect FM-1 USB or DEMO first')
      return
    }
    try {
      const st = await companionDevice.sendTapeOp(op, val)
      setFm1Status(st)
      if (msg) store.showToast(msg)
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
      store.showToast(`No clip on ${armedTrack.label}`)
      return
    }
    try {
      await companionDevice.uploadSampleSlot(
        slot,
        `TAPE${slot + 1}`,
        downmixClipMono(clip),
        clip.sampleRate,
        { root: 60, loop: false, normalizeAudio: true },
        store.setProgress,
      )
      store.showToast(`Pushed → FM-1 USR${slot + 1}`)
    } catch {
      store.showToast('Upload failed')
    }
  }

  const cycleSpeed = (): void => {
    setSpeed((s) => (s === 0.5 ? 1 : s === 1 ? 2 : 0.5))
  }

  return (
    <div className="op1-tape neo-mono">
      {/* 1. Authentic OP-1 Header Bar */}
      <header className="op1-tape-head">
        <span className="op1-tape-title">▸ TAPE · 4-TRACK RECORDER</span>
        <div className="op1-tape-seg">
          <button
            type="button"
            className={mode === 'tape' ? 'is-on' : ''}
            onClick={() => setMode('tape')}
          >
            TAPE
          </button>
          <button
            type="button"
            className={mode === 'album' ? 'is-on' : ''}
            onClick={() => setMode('album')}
          >
            ALBUM VINYL
          </button>
        </div>
        <button
          type="button"
          className="op1-tape-close"
          onClick={onClose}
          aria-label="Close tape deck"
        >
          ×
        </button>
      </header>

      {/* 2. Giant Timecode + Source Capsule */}
      <div className="op1-tape-sub">
        <div className="op1-tape-clock">{fmtTimecode(playheadSec)}</div>
        <button
          type="button"
          className="op1-tape-src"
          onClick={() => setSrcMode((s) => (s === 'engine' ? 'mic' : 'engine'))}
        >
          SRC:{' '}
          <strong className={srcMode === 'engine' ? 'is-hi' : ''}>
            ENGINE
          </strong>{' '}
          / <strong className={srcMode === 'mic' ? 'is-hi' : ''}>MIC</strong>
        </button>
      </div>

      {/* 3. Hero Dual-Reel / Vinyl Turntable Canvas */}
      <div className="op1-tape-hero">
        <canvas ref={reelCvsRef} className="op1-tape-canvas" />
      </div>

      {/* Compact Vinyl Mastering EQ strip when in ALBUM mode */}
      {mode === 'album' && (
        <div className="op1-vinyl-bar">
          <button
            type="button"
            className={`op1-chip ${side === 'A' ? 'is-on' : ''}`}
            onClick={() => setSide('A')}
          >
            SIDE A
          </button>
          <button
            type="button"
            className={`op1-chip ${side === 'B' ? 'is-on' : ''}`}
            onClick={() => setSide('B')}
          >
            SIDE B
          </button>
          <label className="op1-mini-fader">
            <span>DRV {Math.round(vinylDrive * 100)}</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={vinylDrive}
              onChange={(e) => setVinylDrive(Number(e.target.value))}
            />
          </label>
          <label className="op1-mini-fader">
            <span>LO {eqLow}</span>
            <input
              type="range"
              min={-12}
              max={12}
              step={1}
              value={eqLow}
              onChange={(e) => setEqLow(Number(e.target.value))}
            />
          </label>
          <label className="op1-mini-fader">
            <span>MID {eqMid}</span>
            <input
              type="range"
              min={-12}
              max={12}
              step={1}
              value={eqMid}
              onChange={(e) => setEqMid(Number(e.target.value))}
            />
          </label>
          <label className="op1-mini-fader">
            <span>HI {eqHigh}</span>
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
      )}

      {/* 4. Tall 4-Track Waveform Timeline */}
      <div className="op1-tl">
        <div className="op1-tl-hdrs">
          <div className="op1-tl-ruler-pad" />
          {tracks.map((tr) => (
            <div
              key={tr.id}
              className={`op1-tl-hdr ${tr.mute ? 'is-muted' : ''}`}
              style={{ borderLeftColor: tr.color }}
            >
              <div className="op1-tl-name" style={{ color: tr.color }}>
                <span>T{tr.id + 1}</span>
                <small>{tr.label}</small>
              </div>
              <div className="op1-tl-btns">
                <button
                  type="button"
                  className={tr.mute ? 'is-mute' : ''}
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
                  className={tr.solo ? 'is-solo' : ''}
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
                <button
                  type="button"
                  className={`op1-arm-pill ${tr.armed ? 'is-arm' : ''}`}
                  onClick={() =>
                    setTracks((prev) =>
                      prev.map((x) => ({ ...x, armed: x.id === tr.id })),
                    )
                  }
                >
                  ARM
                </button>
              </div>
            </div>
          ))}
        </div>
        <div
          className="op1-tl-waves"
          onPointerDown={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            const frac = Math.max(
              0,
              Math.min(1, (e.clientX - r.left) / r.width),
            )
            setPlayheadSec(frac * viewSpanSec)
          }}
        >
          <canvas ref={waveCvsRef} className="op1-tape-canvas" />
        </div>
      </div>

      {/* 5. Single Razor-Sharp Transport & Splice Strip */}
      <div className="op1-transport">
        <button
          type="button"
          className={`op1-tbtn is-rec ${recording ? 'is-active' : ''}`}
          onClick={() => void startRecording()}
        >
          ● REC
        </button>
        <button
          type="button"
          className={`op1-tbtn is-play ${playing ? 'is-active' : ''}`}
          onClick={() => startPlayback()}
        >
          ▶ PLAY
        </button>
        <button
          type="button"
          className="op1-tbtn is-stop"
          onClick={() => {
            stopPlayback()
            stopRecording()
          }}
        >
          ■ STOP
        </button>
        <button
          type="button"
          className="op1-tbtn"
          onClick={() => {
            triggerHaptic(5)
            const res = liftClipAt(armedTrack.clips, playheadSec)
            if (!res.lifted) {
              store.showToast('No clip under playhead')
              return
            }
            setClipboard(res.lifted)
            setTracks((prev) =>
              prev.map((x) =>
                x.id === armedTrack.id ? { ...x, clips: res.clips } : x,
              ),
            )
          }}
        >
          LIFT
        </button>
        <button
          type="button"
          className="op1-tbtn"
          onClick={() => {
            triggerHaptic(5)
            if (!clipboard) {
              store.showToast('Clipboard empty — LIFT first')
              return
            }
            setTracks((prev) =>
              prev.map((x) =>
                x.id === armedTrack.id
                  ? { ...x, clips: dropClipAt(x.clips, clipboard, playheadSec) }
                  : x,
              ),
            )
          }}
        >
          DROP
        </button>
        <button
          type="button"
          className="op1-tbtn"
          onClick={() => {
            triggerHaptic(5)
            setTracks((prev) =>
              prev.map((x) =>
                x.id === armedTrack.id
                  ? { ...x, clips: splitClipAt(x.clips, playheadSec) }
                  : x,
              ),
            )
          }}
        >
          SPLIT
        </button>
        <button
          type="button"
          className={`op1-tbtn ${speed !== 1 ? 'is-gold' : ''}`}
          onClick={cycleSpeed}
        >
          {speed}x
        </button>
        <button
          type="button"
          className={`op1-tbtn ${rev ? 'is-gold' : ''}`}
          onClick={() => setRev((r) => !r)}
        >
          REV
        </button>
      </div>

      {/* Collapsible FM-1 Hardware Bridge + Loop + Vault drawer */}
      {bridgeOpen && (
        <div className="op1-bridge-drawer">
          <div className="op1-bridge-row">
            <button
              type="button"
              className="op1-chip"
              onClick={() => setInSec(playheadSec)}
            >
              SET IN
            </button>
            <button
              type="button"
              className="op1-chip"
              onClick={() => setOutSec(Math.max(inSec + 0.25, playheadSec))}
            >
              SET OUT
            </button>
            <button
              type="button"
              className={`op1-chip ${loopOn ? 'is-on' : ''}`}
              onClick={() => setLoopOn((l) => !l)}
            >
              LOOP {loopOn ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              className="op1-chip"
              onClick={() =>
                void onFm1Op(1, fm1Status?.play ? 0 : 1, 'Toggled FM-1 tape')
              }
            >
              FM-1 {fm1Status?.play ? 'STOP' : 'PLAY'}
            </button>
            <button
              type="button"
              className="op1-chip"
              onClick={() =>
                void onFm1Op(3, fm1Status?.half ? 0 : 1, 'Toggled FM-1 0.5×')
              }
            >
              0.5×
            </button>
            <button
              type="button"
              className="op1-chip"
              onClick={() =>
                void onFm1Op(4, fm1Status?.rev ? 0 : 1, 'Toggled FM-1 REV')
              }
            >
              REV
            </button>
          </div>
          <div className="op1-bridge-row">
            {[0, 1, 2, 3].map((slot) => (
              <button
                key={`b_${slot}`}
                type="button"
                className="op1-chip"
                onClick={() =>
                  void onFm1Op(6, slot, `Bounce → FM-1 USR${slot + 1}`)
                }
              >
                BNC U{slot + 1}
              </button>
            ))}
            {[0, 1, 2, 3].map((slot) => (
              <button
                key={`p_${slot}`}
                type="button"
                className="op1-chip is-on"
                onClick={() => void onPushToUsr(slot)}
              >
                PUSH U{slot + 1}
              </button>
            ))}
          </div>
          <div className="op1-bridge-row">
            <input
              type="text"
              className="neo-tape-input"
              value={sessionName}
              onChange={(e) => setSessionName(e.target.value)}
            />
            <button
              type="button"
              className="op1-chip is-on"
              onClick={() => {
                void saveTapeSession(sessionName, side, tracks).then(
                  async () => {
                    setSessions(await listTapeSessions())
                    store.showToast(`Saved "${sessionName}"`)
                  },
                )
              }}
            >
              SAVE
            </button>
            {sessions.slice(0, 3).map((s) => (
              <button
                key={s.id}
                type="button"
                className="op1-chip"
                onClick={() => {
                  void loadTapeSession(s.id).then((rec) => {
                    if (!rec) return
                    setTracks(rec.tracks)
                    setSessionName(rec.meta.name)
                    setSide(rec.meta.side)
                  })
                }}
              >
                {s.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 6. Two-Capsule Footer matching mockup 1:1 */}
      <footer className="op1-tape-foot">
        <button
          type="button"
          className={`op1-foot-btn ${bridgeOpen ? 'is-active' : ''}`}
          onClick={() => setBridgeOpen((o) => !o)}
        >
          PULL FM-1 USR1–4
        </button>
        <button
          type="button"
          className="op1-foot-btn is-primary"
          onClick={() => {
            if (mode === 'tape') setMode('album')
            else onExportWav()
          }}
        >
          {mode === 'tape' ? 'MASTER TO ALBUM WAV ↗' : 'EXPORT 16-BIT WAV ↓'}
        </button>
      </footer>
      <div className="op1-tape-meta">
        44.1 KHZ / 16-BIT · PERSIANBOX TAPE v1.1 · NEO-OLED
      </div>
    </div>
  )
}
