/* SPDX-License-Identifier: GPL-3.0-only */
/**
 * PersianBox 1.1.0 — Mockup-exact OP-1 pure-#000000 Persian Neon Art Renderer.
 * Renders cleaned razor-thin illustration plates (assets/op1/*.png) seamlessly
 * blended on AMOLED #000000 via 'screen' compositing, layered with crisp 1px
 * zero-blur live vector overlays, musical step notes, and non-clipped arc dials.
 */
import camelImg from '../assets/op1/camel.png'
import drumsImg from '../assets/op1/drums.png'
import kamanchehImg from '../assets/op1/kamancheh.png'
import neyImg from '../assets/op1/ney.png'
import peacockImg from '../assets/op1/peacock.png'
import santurImg from '../assets/op1/santur.png'
import skylineImg from '../assets/op1/skyline.png'
import tarImg from '../assets/op1/tar.png'

import type { Store } from './fm1Pages'
import { MAQAM_SCALES, scaleDegrees } from './scales'

export type Op1Scene =
  'adsr' | 'lfo' | 'fx' | 'dome' | 'inst' | 'steps' | 'tracks' | 'scale' | 'sky'

type PlateKey =
  | 'peacock'
  | 'tar'
  | 'ney'
  | 'santur'
  | 'kamancheh'
  | 'camel'
  | 'drums'
  | 'skyline'

type Pal4 = [string, string, string, string]

const VW = 320
const VH = 164

const PLATE_URLS: Record<PlateKey, string> = {
  peacock: peacockImg,
  tar: tarImg,
  ney: neyImg,
  santur: santurImg,
  kamancheh: kamanchehImg,
  camel: camelImg,
  drums: drumsImg,
  skyline: skylineImg,
}

const PLATE_CACHE: Partial<Record<PlateKey, HTMLImageElement>> = {}

function getPlate(key: PlateKey): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null
  let img = PLATE_CACHE[key]
  if (!img) {
    img = new Image()
    img.decoding = 'async'
    img.src = PLATE_URLS[key]
    PLATE_CACHE[key] = img
  }
  return img.complete && img.naturalWidth > 0 ? img : null
}

function getPalette(): Pal4 {
  if (typeof document === 'undefined') {
    return ['#14c8c8', '#e84c6f', '#f2b830', '#22c984']
  }
  const cs = getComputedStyle(document.documentElement)
  return [
    cs.getPropertyValue('--pb-k1').trim() || '#14c8c8',
    cs.getPropertyValue('--pb-k2').trim() || '#e84c6f',
    cs.getPropertyValue('--pb-k3').trim() || '#f2b830',
    cs.getPropertyValue('--pb-k4').trim() || '#22c984',
  ]
}

function drawPlate(
  ctx: CanvasRenderingContext2D,
  key: PlateKey,
  cx: number,
  topY: number,
  maxW: number,
  maxH: number,
): { x: number; y: number; w: number; h: number } | null {
  const img = getPlate(key)
  if (!img) return null
  const sc = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight)
  const w = img.naturalWidth * sc
  const h = img.naturalHeight * sc
  const x = cx - w * 0.5
  const y = topY + (maxH - h) * 0.5
  ctx.save()
  ctx.globalCompositeOperation = 'screen'
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, x, y, w, h)
  ctx.restore()
  return { x, y, w, h }
}

function drawSpark(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  col: string,
): void {
  ctx.save()
  ctx.strokeStyle = col
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.moveTo(cx - r, cy)
  ctx.lineTo(cx + r, cy)
  ctx.moveTo(cx, cy - r)
  ctx.lineTo(cx, cy + r)
  ctx.stroke()
  ctx.restore()
}

function drawMiniArc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  ratio: number,
  col: string,
): void {
  const clamped = Math.max(0, Math.min(1, ratio))
  const a0 = Math.PI * 0.95
  const a1 = Math.PI * 2.05
  const ae = a0 + (a1 - a0) * clamped
  ctx.save()
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'
  ctx.lineWidth = 1.15
  ctx.beginPath()
  ctx.arc(cx, cy, r, a0, a1)
  ctx.stroke()
  ctx.strokeStyle = col
  ctx.lineWidth = 1.35
  ctx.beginPath()
  ctx.arc(cx, cy, r, a0, ae)
  ctx.stroke()
  const nx = cx + Math.cos(ae) * r
  const ny = cy + Math.sin(ae) * r
  ctx.beginPath()
  ctx.moveTo(cx, cy + 0.5)
  ctx.lineTo(nx, ny)
  ctx.stroke()
  ctx.fillStyle = col
  ctx.beginPath()
  ctx.arc(nx, ny, 1.3, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function drawReadout(
  ctx: CanvasRenderingContext2D,
  parts: string[],
  y: number,
  size = 9.5,
): void {
  ctx.save()
  ctx.font = `600 ${size}px ui-monospace, SFMono-Regular, Menlo, monospace`
  ctx.textAlign = 'center'
  ctx.fillStyle = 'rgba(236,244,255,0.92)'
  ctx.fillText(parts.join('  /  '), VW * 0.5, y)
  ctx.restore()
}

/* 1. ADSR Envelope (matches Panel 5 of op1_persian_screens_grid) */
function drawAdsr(
  ctx: CanvasRenderingContext2D,
  store: Store,
  pal: Pal4,
  phase: number,
): void {
  const t = store.selectedTrack
  const xL = 18
  const xR = 302
  const yT = 10
  const yB = 110
  const gw = xR - xL
  const gh = yB - yT

  /* Crisp framed 8×4 dotted grid (ONLY on ADSR screen, matching mockup!) */
  ctx.save()
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'
  ctx.lineWidth = 0.8
  ctx.strokeRect(xL, yT, gw, gh)
  ctx.setLineDash([1.5, 3.5])
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'
  for (let i = 1; i < 8; i++) {
    const gx = xL + (gw * i) / 8
    ctx.beginPath()
    ctx.moveTo(gx, yT)
    ctx.lineTo(gx, yB)
    ctx.stroke()
  }
  for (let j = 1; j < 4; j++) {
    const gy = yT + (gh * j) / 4
    ctx.beginPath()
    ctx.moveTo(xL, gy)
    ctx.lineTo(xR, gy)
    ctx.stroke()
  }
  ctx.restore()

  const a = 24 + (t.atk / 127) * 62
  const d = 22 + (t.dec / 127) * 56
  const r = 24 + (t.rel / 127) * 70
  const sus = t.sus / 127
  const x0 = xL
  const x1 = x0 + a
  const x2 = Math.min(xR - r - 28, x1 + d)
  const x3 = xR - r
  const ySus = yB - sus * (gh - 4)

  ctx.save()
  ctx.lineWidth = 1.65
  ctx.lineCap = 'round'
  /* Attack — cyan subtle ease-out curve */
  ctx.strokeStyle = pal[0]
  ctx.beginPath()
  ctx.moveTo(x0, yB)
  ctx.quadraticCurveTo(x0 + a * 0.42, yT + gh * 0.25, x1, yT)
  ctx.stroke()
  /* Decay — coral exponential curve */
  ctx.strokeStyle = pal[1]
  ctx.beginPath()
  ctx.moveTo(x1, yT)
  ctx.quadraticCurveTo(x1 + (x2 - x1) * 0.28, ySus, x2, ySus)
  ctx.stroke()
  /* Sustain — gold flat hold */
  ctx.strokeStyle = pal[2]
  ctx.beginPath()
  ctx.moveTo(x2, ySus)
  ctx.lineTo(x3, ySus)
  ctx.stroke()
  /* Release — mint exponential tail */
  ctx.strokeStyle = pal[3]
  ctx.beginPath()
  ctx.moveTo(x3, ySus)
  ctx.quadraticCurveTo(x3 + r * 0.28, yB - 2, xR, yB)
  ctx.stroke()
  ctx.restore()

  /* Crisp solid vertex nodes */
  const pts: [number, number, string][] = [
    [x0, yB, pal[0]],
    [x1, yT, pal[1]],
    [x2, ySus, pal[1]],
    [x3, ySus, pal[2]],
    [xR, yB, pal[3]],
  ]
  for (const [px, py, col] of pts) {
    ctx.fillStyle = col
    ctx.beginPath()
    ctx.arc(px, py, 3.0, 0, Math.PI * 2)
    ctx.fill()
  }

  /* Subtle traveling dot when playing */
  if (store.playing) {
    const u = (phase * 1.1) % 1
    let dx = x0
    let dy = yB
    if (u < 0.2) {
      const s = u / 0.2
      dx = x0 + (x1 - x0) * s
      dy = yB + (yT - yB) * s
    } else if (u < 0.45) {
      const s = (u - 0.2) / 0.25
      dx = x1 + (x2 - x1) * s
      dy = yT + (ySus - yT) * s
    } else if (u < 0.75) {
      const s = (u - 0.45) / 0.3
      dx = x2 + (x3 - x2) * s
      dy = ySus
    } else {
      const s = (u - 0.75) / 0.25
      dx = x3 + (xR - x3) * s
      dy = ySus + (yB - ySus) * s
    }
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.arc(dx, dy, 4.5, 0, Math.PI * 2)
    ctx.stroke()
  }

  const atkMs = Math.round(1 + (t.atk / 127) * 420)
  const decMs = Math.round(8 + (t.dec / 127) * 900)
  const susDb = sus < 0.01 ? '-∞' : `${Math.round(20 * Math.log10(sus))}dB`
  const relMs = Math.round(10 + (t.rel / 127) * 1400)
  const xs = [54, 125, 196, 266]
  const lbls = [
    ['A', `${atkMs}ms`, pal[0], t.atk / 127],
    ['D', `${decMs}ms`, pal[1], t.dec / 127],
    ['S', susDb, pal[2], sus],
    ['R', `${relMs}ms`, pal[3], t.rel / 127],
  ] as const
  ctx.font = '600 8.5px ui-monospace, SFMono-Regular, Menlo, monospace'
  ctx.textAlign = 'center'
  lbls.forEach(([k, val, col, ratio], idx) => {
    const cx = xs[idx]
    ctx.fillStyle = col
    ctx.fillText(k, cx - 18, 130)
    ctx.fillStyle = 'rgba(238,244,255,0.92)'
    ctx.fillText(val, cx + 6, 130)
    drawMiniArc(ctx, cx, 152, 8.5, ratio, col)
  })
}

/* 2. Peacock FX (Panel 2 of mockup — cleaned plate + live sparkle + non-clipped dials) */
function drawFx(
  ctx: CanvasRenderingContext2D,
  store: Store,
  pal: Pal4,
  phase: number,
): void {
  const t = store.selectedTrack
  const fdbk = store.project.globals.dfdbk
  drawPlate(ctx, 'peacock', 160, 2, 224, 114)
  /* Subtle live shimmer sparks responding to delay/reverb sends */
  if (t.dly > 8 || t.rev > 8) {
    const tw = 0.5 + 0.5 * Math.sin(phase * 3.5)
    drawSpark(ctx, 74, 24 + tw * 3, 2.5 + tw * 1.5, pal[0])
    drawSpark(ctx, 246, 26 - tw * 3, 2.5 + (1 - tw) * 1.5, pal[2])
  }
  drawReadout(ctx, [`DELAY ${t.dly}`, `FDBK ${fdbk}`, `REV ${t.rev}`], 130)
  drawMiniArc(ctx, 96, 152, 9, t.dly / 127, pal[0])
  drawMiniArc(ctx, 160, 152, 9, fdbk / 127, pal[1])
  drawMiniArc(ctx, 224, 152, 9, t.rev / 127, pal[2])
}

/* 3. 3D Isometric Wireframe Filter/EQ (Panel 3 of mockup — dashed hidden back edges) */
function drawDome(
  ctx: CanvasRenderingContext2D,
  store: Store,
  pal: Pal4,
): void {
  const t = store.selectedTrack
  const lowH = 38 + Math.max(0, -t.tflt) * 0.25
  const midH = 44 + (t.chor / 127) * 20
  const hiH = 48 + Math.max(0, t.tflt) * 0.25
  const by = 104

  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  /* LEFT: 3D Extruded Pointed Persian Iwan Arch (cyan) */
  const ax = 48
  const aw = 24
  const depthX = 18
  const depthY = -12
  ctx.strokeStyle = pal[0]
  ctx.lineWidth = 1.25
  /* Front arch profile */
  ctx.beginPath()
  ctx.moveTo(ax, by)
  ctx.lineTo(ax, by - lowH)
  ctx.quadraticCurveTo(ax + 4, by - lowH - 22, ax + aw, by - lowH - 26)
  ctx.quadraticCurveTo(ax + aw * 2 - 4, by - lowH - 22, ax + aw * 2, by - lowH)
  ctx.lineTo(ax + aw * 2, by)
  ctx.lineTo(ax + aw + 11, by)
  ctx.lineTo(ax + aw + 11, by - 26)
  ctx.quadraticCurveTo(ax + aw + 9, by - 40, ax + aw, by - 44)
  ctx.quadraticCurveTo(ax + aw - 9, by - 40, ax + aw - 11, by - 26)
  ctx.lineTo(ax + aw - 11, by)
  ctx.closePath()
  ctx.stroke()
  /* Extruded back arch outer contour */
  ctx.beginPath()
  ctx.moveTo(ax + aw * 2, by)
  ctx.lineTo(ax + aw * 2 + depthX, by + depthY)
  ctx.lineTo(ax + aw * 2 + depthX, by - lowH + depthY)
  ctx.quadraticCurveTo(
    ax + aw * 2 + depthX - 4,
    by - lowH - 22 + depthY,
    ax + aw + depthX,
    by - lowH - 26 + depthY,
  )
  ctx.lineTo(ax + aw, by - lowH - 26)
  ctx.moveTo(ax + aw * 2, by - lowH)
  ctx.lineTo(ax + aw * 2 + depthX, by - lowH + depthY)
  ctx.stroke()
  ctx.setLineDash([2.5, 3])
  ctx.globalAlpha = 0.55
  ctx.beginPath()
  ctx.moveTo(ax + aw - 11, by)
  ctx.lineTo(ax + aw - 11 + depthX, by + depthY)
  ctx.lineTo(ax + aw - 11 + depthX, by - 26 + depthY)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.globalAlpha = 1

  /* CENTER: 3D Hexagonal Prism (coral) */
  const px = 160
  const rx = 24
  const ry = 9
  const hex = (y: number): [number, number][] => [
    [px - rx, y],
    [px - rx * 0.5, y + ry],
    [px + rx * 0.5, y + ry],
    [px + rx, y],
    [px + rx * 0.5, y - ry],
    [px - rx * 0.5, y - ry],
  ]
  const bot = hex(by - 4)
  const top = hex(by - 4 - midH)
  ctx.strokeStyle = pal[1]
  /* Top face solid */
  ctx.beginPath()
  top.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
  ctx.closePath()
  ctx.stroke()
  /* Front bottom edges solid */
  ctx.beginPath()
  ctx.moveTo(bot[0][0], bot[0][1])
  ctx.lineTo(bot[1][0], bot[1][1])
  ctx.lineTo(bot[2][0], bot[2][1])
  ctx.lineTo(bot[3][0], bot[3][1])
  ctx.stroke()
  /* Front verticals solid */
  for (let i = 0; i <= 3; i++) {
    ctx.beginPath()
    ctx.moveTo(top[i][0], top[i][1])
    ctx.lineTo(bot[i][0], bot[i][1])
    ctx.stroke()
  }
  /* Back hidden edges dashed */
  ctx.setLineDash([2.5, 3])
  ctx.globalAlpha = 0.55
  ctx.beginPath()
  ctx.moveTo(bot[3][0], bot[3][1])
  ctx.lineTo(bot[4][0], bot[4][1])
  ctx.lineTo(bot[5][0], bot[5][1])
  ctx.lineTo(bot[0][0], bot[0][1])
  ctx.moveTo(top[4][0], top[4][1])
  ctx.lineTo(bot[4][0], bot[4][1])
  ctx.moveTo(top[5][0], top[5][1])
  ctx.lineTo(bot[5][0], bot[5][1])
  ctx.stroke()
  ctx.setLineDash([])
  ctx.globalAlpha = 1

  /* RIGHT: 3D Square Pyramid (mint) */
  const qx = 248
  const qApex: [number, number] = [qx + 2, by - hiH - 22]
  const qF: [number, number] = [qx - 26, by - 4]
  const qM: [number, number] = [qx + 6, by + 6]
  const qR: [number, number] = [qx + 30, by - 8]
  const qB: [number, number] = [qx - 2, by - 16]
  ctx.strokeStyle = pal[3]
  ctx.beginPath()
  ctx.moveTo(qF[0], qF[1])
  ctx.lineTo(qM[0], qM[1])
  ctx.lineTo(qR[0], qR[1])
  ctx.moveTo(qF[0], qF[1])
  ctx.lineTo(qApex[0], qApex[1])
  ctx.moveTo(qM[0], qM[1])
  ctx.lineTo(qApex[0], qApex[1])
  ctx.moveTo(qR[0], qR[1])
  ctx.lineTo(qApex[0], qApex[1])
  ctx.stroke()
  ctx.setLineDash([2.5, 3])
  ctx.globalAlpha = 0.55
  ctx.beginPath()
  ctx.moveTo(qF[0], qF[1])
  ctx.lineTo(qB[0], qB[1])
  ctx.lineTo(qR[0], qR[1])
  ctx.moveTo(qB[0], qB[1])
  ctx.lineTo(qApex[0], qApex[1])
  ctx.stroke()
  ctx.restore()

  drawReadout(ctx, ['LOW', 'MID', 'HIGH FILTER EQ'], 128)
  /* 3 crisp translucent mini bell curves + dB readouts */
  const lowDb = Math.round((-t.tflt / 64) * 6)
  const midDb = Math.round((t.chor / 127) * 6)
  const hiDb = Math.round((t.tflt / 64) * 8)
  const bands: [number, number, string, string][] = [
    [68, lowDb, `${lowDb}dB`, pal[0]],
    [160, midDb, `${midDb}dB`, pal[1]],
    [252, hiDb, `${hiDb}dB`, pal[3]],
  ]
  bands.forEach(([bx, db, lbl, col]) => {
    const h = 4 + Math.max(0, Math.min(12, db + 4)) * 0.9
    ctx.save()
    ctx.fillStyle = col
    ctx.globalAlpha = 0.2
    ctx.beginPath()
    ctx.moveTo(bx - 24, 155)
    ctx.quadraticCurveTo(bx - 8, 155 - h, bx, 155 - h)
    ctx.quadraticCurveTo(bx + 8, 155 - h, bx + 24, 155)
    ctx.closePath()
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.strokeStyle = col
    ctx.lineWidth = 1.25
    ctx.beginPath()
    ctx.moveTo(bx - 24, 155)
    ctx.quadraticCurveTo(bx - 8, 155 - h, bx, 155 - h)
    ctx.quadraticCurveTo(bx + 8, 155 - h, bx + 24, 155)
    ctx.stroke()
    ctx.font = '600 8px ui-monospace, SFMono-Regular, Menlo, monospace'
    ctx.fillStyle = 'rgba(220,232,248,0.8)'
    ctx.textAlign = 'left'
    ctx.fillText(lbl, bx + 22, 155)
    ctx.restore()
  })
}

/* 4. Persian Instrument Plates (Tar / Ney / Santur / Kamancheh) */
function pickInstPlate(store: Store): PlateKey {
  const n = store.selectedTrack.name.toUpperCase()
  if (/NEY|FLUTE|WIND|SORNA/.test(n)) return 'ney'
  if (/SANTUR|QANUN|DULC|CIMB|FM6/.test(n)) return 'santur'
  if (/KAMAN|BOW|VIOL|KEMEN|RABAB/.test(n)) return 'kamancheh'
  return 'tar'
}

function drawInst(
  ctx: CanvasRenderingContext2D,
  store: Store,
  pal: Pal4,
  phase: number,
): void {
  const t = store.selectedTrack
  const key = pickInstPlate(store)
  drawPlate(ctx, key, 160, 4, 260, 114)
  if (store.playing) {
    const tw = 0.5 + 0.5 * Math.sin(phase * 6)
    drawSpark(ctx, 274, 18, 2 + tw * 2, pal[2])
  }
  const vals = [t.e[0] ?? 0, t.e[1] ?? 0, t.e[2] ?? 0, t.e[3] ?? 0]
  const names = ['TUNE', 'RES', 'MOD', 'DRV']
  const xs = [64, 128, 192, 256]
  ctx.font = '600 8px ui-monospace, SFMono-Regular, Menlo, monospace'
  ctx.textAlign = 'center'
  names.forEach((lbl, i) => {
    drawMiniArc(ctx, xs[i], 144, 9.5, vals[i] / 127, pal[i])
    ctx.fillStyle = 'rgba(220,232,248,0.82)'
    ctx.fillText(lbl, xs[i], 161)
  })
}

/* 5. Caravan Camel LFO (Panel 6 of mockup — cleaned plate + waveform icons + mini-dials) */
function drawLfo(
  ctx: CanvasRenderingContext2D,
  store: Store,
  pal: Pal4,
  phase: number,
): void {
  const t = store.selectedTrack
  const bob = store.playing
    ? Math.sin(phase * (1.2 + (t.lrate / 127) * 3.5)) * 1.6
    : 0
  drawPlate(ctx, 'camel', 160, 2 + bob, 286, 110)
  if (store.playing) {
    drawSpark(ctx, 256, 14, 2.2 + Math.sin(phase * 4) * 1.2, pal[2])
  }
  drawReadout(
    ctx,
    ['LFO', `ARP RATE ${Math.max(1, Math.round(t.lrate / 8))}/16`],
    128,
  )

  /* 4 crisp 1px waveform icons on left */
  const waveIdx = Math.min(3, Math.floor(t.lrate / 32) % 4)
  const wxs = [38, 72, 106, 140]
  const wy = 150
  wxs.forEach((wx, wi) => {
    const active = wi === waveIdx
    ctx.save()
    ctx.strokeStyle = active ? pal[0] : 'rgba(255,255,255,0.28)'
    ctx.lineWidth = active ? 1.5 : 1.0
    ctx.beginPath()
    if (wi === 0) {
      for (let i = 0; i <= 20; i++) {
        const x = wx - 11 + (i / 20) * 22
        const y = wy - Math.sin((i / 20) * Math.PI * 2) * 5.5
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
    } else if (wi === 1) {
      ctx.moveTo(wx - 11, wy)
      ctx.lineTo(wx - 5.5, wy - 5.5)
      ctx.lineTo(wx + 5.5, wy + 5.5)
      ctx.lineTo(wx + 11, wy)
    } else if (wi === 2) {
      ctx.moveTo(wx - 11, wy + 5)
      ctx.lineTo(wx - 11, wy - 5)
      ctx.lineTo(wx, wy - 5)
      ctx.lineTo(wx, wy + 5)
      ctx.lineTo(wx + 11, wy + 5)
      ctx.lineTo(wx + 11, wy - 5)
    } else {
      ctx.moveTo(wx - 11, wy + 5)
      ctx.lineTo(wx, wy - 5)
      ctx.lineTo(wx, wy + 5)
      ctx.lineTo(wx + 11, wy - 5)
    }
    ctx.stroke()
    ctx.restore()
  })

  /* 3 non-clipped mini arc dials on right */
  drawMiniArc(ctx, 194, 152, 9, t.lrate / 127, pal[0])
  drawMiniArc(ctx, 238, 152, 9, (t.ldFlt + 64) / 127, pal[2])
  drawMiniArc(ctx, 282, 152, 9, (t.ldPit + 64) / 127, pal[1])
}

/* 6. Tombak & Daf Sequencer (Panel 7 of mockup — cleaned plate + 16 musical eighth notes!) */
function drawSteps(
  ctx: CanvasRenderingContext2D,
  store: Store,
  pal: Pal4,
  phase: number,
): void {
  const t = store.selectedTrack
  const shake = store.playing ? Math.sin(phase * 14) * 0.8 : 0
  drawPlate(ctx, 'drums', 160 + shake, 2, 240, 114)

  const cur = store.playing ? Math.floor(phase * 4) % 16 : -1
  for (let i = 0; i < 16; i++) {
    const x = 18 + i * 18.8
    const on = t.isDrum
      ? Boolean(t.dsteps[i]?.on)
      : Boolean(t.steps[i]?.notes.length)
    const isCur = i === cur
    const col = on ? pal[i % 4] : 'rgba(255,255,255,0.22)'
    /* Crisp musical eighth-note stem + flag */
    ctx.strokeStyle = isCur ? '#ffffff' : col
    ctx.lineWidth = isCur ? 1.5 : 1.0
    ctx.beginPath()
    ctx.moveTo(x + 2, 138)
    ctx.lineTo(x + 2, 126)
    ctx.quadraticCurveTo(x + 7, 128, x + 6, 133)
    ctx.stroke()
    /* Note head */
    ctx.fillStyle = isCur ? '#ffffff' : col
    ctx.beginPath()
    ctx.ellipse(x, 139, 2.8, 2.0, -0.3, 0, Math.PI * 2)
    ctx.fill()
    /* Step indicator circle underneath (matches mockup!) */
    ctx.fillStyle = isCur ? '#ffffff' : on ? col : 'rgba(255,255,255,0.16)'
    ctx.beginPath()
    ctx.arc(x, 152, isCur ? 4.2 : on ? 3.2 : 2.3, 0, Math.PI * 2)
    ctx.fill()
  }
}

/* 7. Isfahan Naqsh-e Jahan Skyline (Panel 8 of mockup — cleaned plate + playhead ruler) */
function drawSky(
  ctx: CanvasRenderingContext2D,
  store: Store,
  pal: Pal4,
  phase: number,
): void {
  drawPlate(ctx, 'skyline', 160, 2, 276, 114)
  if (store.playing) {
    const tw = 0.5 + 0.5 * Math.sin(phase * 3.8)
    drawSpark(ctx, 50, 20, 2 + tw * 2, pal[3])
    drawSpark(ctx, 266, 22, 2 + (1 - tw) * 2, pal[0])
  }
  drawReadout(ctx, [`BPM ${store.project.globals.bpm}`, 'KHOOB SHOD'], 132)
  /* Bottom OP-1 tape ruler with colored beat ticks */
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(16, 150)
  ctx.lineTo(304, 150)
  ctx.stroke()
  for (let i = 0; i < 16; i++) {
    const tx = 16 + (i / 15) * 288
    ctx.strokeStyle =
      i % 4 === 0 ? pal[Math.floor(i / 4)] : 'rgba(255,255,255,0.28)'
    ctx.lineWidth = i % 4 === 0 ? 1.5 : 0.9
    ctx.beginPath()
    ctx.moveTo(tx, 146)
    ctx.lineTo(tx, 154)
    ctx.stroke()
  }
  const ph = store.playing ? 16 + ((phase * 48) % 288) : 78
  ctx.fillStyle = pal[0]
  ctx.fillRect(ph - 1.5, 143, 3, 14)
}

/* 8. Tracks Overview Bars (crisp 1px, zero blur) */
function drawTracks(
  ctx: CanvasRenderingContext2D,
  store: Store,
  pal: Pal4,
): void {
  const tracks = store.project.tracks
  const gap = 8
  const bw = (VW - 36 - gap * 7) / 8
  tracks.forEach((tr, i) => {
    const x = 18 + i * (bw + gap)
    const h = 16 + (tr.level / 127) * 92
    const sel = i === store.project.selectedTrack
    const col = pal[i % 4]
    ctx.strokeStyle = tr.mute ? 'rgba(255,255,255,0.16)' : col
    ctx.lineWidth = sel ? 1.6 : 1.0
    ctx.strokeRect(x, 126 - h, bw, h)
    ctx.fillStyle = col
    ctx.globalAlpha = tr.mute ? 0.08 : sel ? 0.3 : 0.14
    ctx.fillRect(x, 126 - h, bw, h)
    ctx.globalAlpha = 1
    ctx.font = '600 8px ui-monospace, SFMono-Regular, Menlo, monospace'
    ctx.fillStyle = sel ? '#ffffff' : 'rgba(220,232,248,0.75)'
    ctx.textAlign = 'center'
    ctx.fillText(`T${i + 1}`, x + bw * 0.5, 146)
  })
}

/* 9. Maqam Scale Rosette (crisp 1px, zero blur) */
function drawScale(
  ctx: CanvasRenderingContext2D,
  store: Store,
  pal: Pal4,
): void {
  const t = store.selectedTrack
  const sc = MAQAM_SCALES[t.scale] || MAQAM_SCALES[0]
  const degs = scaleDegrees(t.scale, t.root, t.tmode)
  const cx = 160
  const cy = 78
  const r = 52
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'
  ctx.lineWidth = 1.0
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.stroke()
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 - Math.PI * 0.5
    const hit = degs.some(
      (d) => (((d.pc * 2 + Math.round(d.cents / 50)) % 24) + 24) % 24 === i,
    )
    ctx.strokeStyle = hit ? pal[i % 4] : 'rgba(255,255,255,0.16)'
    ctx.lineWidth = hit ? 1.5 : 0.8
    ctx.beginPath()
    ctx.moveTo(
      cx + Math.cos(a) * (r - (hit ? 9 : 4)),
      cy + Math.sin(a) * (r - (hit ? 9 : 4)),
    )
    ctx.lineTo(
      cx + Math.cos(a) * (r + (hit ? 3 : 0)),
      cy + Math.sin(a) * (r + (hit ? 3 : 0)),
    )
    ctx.stroke()
  }
  ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace'
  ctx.fillStyle = pal[2]
  ctx.textAlign = 'center'
  ctx.fillText(sc.name, cx, cy + 3)
  drawReadout(ctx, [`${degs.length} DEGREES`, '24-TET MICROTONAL'], 150, 8.5)
}

export function drawOp1Scene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  _dpr: number,
  phase: number,
  scene: Op1Scene,
  store: Store,
): void {
  const pal = getPalette()
  ctx.save()
  ctx.shadowBlur = 0
  ctx.fillStyle = '#000000'
  ctx.fillRect(0, 0, w, h)

  const sc = Math.min(w / VW, h / VH)
  ctx.translate((w - VW * sc) * 0.5, (h - VH * sc) * 0.5)
  ctx.scale(sc, sc)

  switch (scene) {
    case 'adsr':
      drawAdsr(ctx, store, pal, phase)
      break
    case 'fx':
      drawFx(ctx, store, pal, phase)
      break
    case 'dome':
      drawDome(ctx, store, pal)
      break
    case 'inst':
      drawInst(ctx, store, pal, phase)
      break
    case 'lfo':
      drawLfo(ctx, store, pal, phase)
      break
    case 'steps':
      drawSteps(ctx, store, pal, phase)
      break
    case 'sky':
      drawSky(ctx, store, pal, phase)
      break
    case 'tracks':
      drawTracks(ctx, store, pal)
      break
    case 'scale':
      drawScale(ctx, store, pal)
      break
  }
  ctx.restore()
}
