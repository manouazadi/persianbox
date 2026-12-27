/* SPDX-License-Identifier: GPL-3.0-only */
/**
 * HiDPI Canvas 2D whimsical OP-1 Persian vector art renderer for the S26 Ultra
 * Companion OLED Viewport. Pure line-art on #000000 with 4-color FM-1 palette.
 */
import type { Store } from './fm1Pages'
import { MAQAM_SCALES, scaleDegrees } from './scales'

export type Op1Scene =
  'adsr' | 'lfo' | 'fx' | 'dome' | 'inst' | 'steps' | 'tracks' | 'scale' | 'sky'

function getPalette(): [string, string, string, string] {
  const cs = getComputedStyle(document.documentElement)
  return [
    cs.getPropertyValue('--pb-k1').trim() || '#14c8c8',
    cs.getPropertyValue('--pb-k2').trim() || '#e84c6f',
    cs.getPropertyValue('--pb-k3').trim() || '#f2b830',
    cs.getPropertyValue('--pb-k4').trim() || '#22c984',
  ]
}

function drawGrid(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  dpr: number,
): void {
  ctx.strokeStyle = 'rgba(255,255,255,0.055)'
  ctx.lineWidth = 1
  const step = 28 * dpr
  for (let x = step; x < w; x += step) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, h)
    ctx.stroke()
  }
  for (let y = step; y < h; y += step) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(w, y)
    ctx.stroke()
  }
}

function drawPomegranate(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  drive: number,
  phase: number,
  cols: [string, string, string, string],
): void {
  ctx.save()
  ctx.strokeStyle = cols[1]
  ctx.lineWidth = Math.max(1.5, r * 0.14)
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.stroke()
  /* Crown */
  ctx.strokeStyle = cols[2]
  ctx.beginPath()
  ctx.moveTo(cx - r * 0.35, cy - r * 0.9)
  ctx.lineTo(cx - r * 0.5, cy - r * 1.45)
  ctx.lineTo(cx, cy - r * 1.15)
  ctx.lineTo(cx + r * 0.5, cy - r * 1.45)
  ctx.lineTo(cx + r * 0.35, cy - r * 0.9)
  ctx.stroke()
  /* Seeds */
  ctx.fillStyle = cols[1]
  ;[
    [-0.28, -0.15],
    [0.25, -0.1],
    [0, 0.3],
    [-0.1, 0.12],
  ].forEach(([ox, oy]) => {
    ctx.beginPath()
    ctx.arc(cx + ox * r, cy + oy * r, r * 0.12, 0, Math.PI * 2)
    ctx.fill()
  })
  /* Sparks proportional to drive */
  if (drive > 8) {
    const n = 2 + Math.floor(drive / 28)
    ctx.fillStyle = cols[2]
    for (let i = 0; i < n; i++) {
      const ang = phase * 1.6 + (i * Math.PI * 2) / n
      ctx.beginPath()
      ctx.arc(
        cx + Math.cos(ang) * r * 1.45,
        cy + Math.sin(ang) * r * 1.45,
        r * 0.1,
        0,
        Math.PI * 2,
      )
      ctx.fill()
    }
  }
  ctx.restore()
}

export function drawOp1Scene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  dpr: number,
  phase: number,
  scene: Op1Scene,
  store: Store,
): void {
  const cols = getPalette()
  const [k1, k2, k3, k4] = cols
  const t = store.selectedTrack
  ctx.clearRect(0, 0, w, h)
  drawGrid(ctx, w, h, dpr)

  const font = (px: number): string =>
    `700 ${Math.round(px * dpr)}px ui-monospace, monospace`

  if (scene === 'scale') {
    const degs = scaleDegrees(t.scale, t.root, t.tmode)
    const padX = 24 * dpr
    const midY = h * 0.56
    /* Spinning mini Shamseh emblem */
    const sx = w - 26 * dpr
    const sy = 22 * dpr
    ctx.save()
    ctx.translate(sx, sy)
    ctx.rotate(phase * 0.25)
    ctx.strokeStyle = k3
    ctx.lineWidth = 1.2 * dpr
    ctx.strokeRect(-7 * dpr, -7 * dpr, 14 * dpr, 14 * dpr)
    ctx.rotate(Math.PI / 4)
    ctx.strokeRect(-7 * dpr, -7 * dpr, 14 * dpr, 14 * dpr)
    ctx.restore()

    ctx.strokeStyle = 'rgba(255,255,255,0.16)'
    ctx.beginPath()
    ctx.moveTo(padX, midY)
    ctx.lineTo(w - padX, midY)
    ctx.stroke()

    ctx.strokeStyle = k1
    ctx.lineWidth = 2.4 * dpr
    ctx.beginPath()
    degs.forEach((d, idx) => {
      const x = padX + (idx / Math.max(1, degs.length - 1)) * (w - padX * 2)
      const y = midY - (d.cents / 75) * (h * 0.28)
      if (idx === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    })
    ctx.stroke()

    ctx.font = font(10)
    ctx.textAlign = 'center'
    degs.forEach((d, idx) => {
      const x = padX + (idx / Math.max(1, degs.length - 1)) * (w - padX * 2)
      const y = midY - (d.cents / 75) * (h * 0.28)
      if (d.isShahid) {
        ctx.strokeStyle = k3
        ctx.lineWidth = 1.1 * dpr
        ctx.beginPath()
        ctx.moveTo(x, 14 * dpr)
        ctx.lineTo(x, h - 18 * dpr)
        ctx.stroke()
        ctx.fillStyle = k3
        ctx.fillText('SHĀHID', x, 18 * dpr)
      }
      ctx.fillStyle = d.isShahid ? k3 : d.cents < 0 ? k2 : k1
      ctx.beginPath()
      ctx.arc(x, y, (d.isShahid ? 5 : 3.8) * dpr, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#e8f1ff'
      ctx.fillText(d.noteName, x, h - 8 * dpr)
      if (d.cents !== 0) {
        ctx.fillStyle = d.cents < 0 ? k2 : k4
        ctx.fillText(
          `${d.cents > 0 ? '+' : ''}${d.cents}¢`,
          x,
          y + (d.cents < 0 ? 14 * dpr : -8 * dpr),
        )
      }
    })
    return
  }

  if (scene === 'adsr') {
    const a = t.atk / 127
    const d = t.dec / 127
    const s = t.sus / 127
    const r = t.rel / 127
    const x0 = 18 * dpr
    const x1 = x0 + 18 * dpr + a * (w * 0.22)
    const x2 = x1 + 18 * dpr + d * (w * 0.22)
    const x3 = x2 + w * 0.16
    const x4 = Math.min(w - 18 * dpr, x3 + 18 * dpr + r * (w * 0.24))
    const yTop = 18 * dpr
    const yBot = h - 22 * dpr
    const ySus = yBot - s * (yBot - yTop)
    ctx.lineWidth = 2.6 * dpr
    const segs: [number, number, number, number, string, string][] = [
      [x0, yBot, x1, yTop, k1, 'A'],
      [x1, yTop, x2, ySus, k2, 'D'],
      [x2, ySus, x3, ySus, k3, 'S'],
      [x3, ySus, x4, yBot, k4, 'R'],
    ]
    ctx.font = font(10)
    ctx.textAlign = 'center'
    segs.forEach(([sx, sy, ex, ey, col, lbl]) => {
      ctx.strokeStyle = col
      ctx.beginPath()
      ctx.moveTo(sx, sy)
      if (lbl === 'D' || lbl === 'R') {
        ctx.quadraticCurveTo(sx + (ex - sx) * 0.28, ey, ex, ey)
      } else {
        ctx.lineTo(ex, ey)
      }
      ctx.stroke()
      ctx.fillStyle = col
      ctx.beginPath()
      ctx.arc(ex, ey, 4 * dpr, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillText(lbl, (sx + ex) / 2, h - 7 * dpr)
    })
    return
  }

  if (scene === 'lfo') {
    /* Whimsical Caravan Camel walking on a glowing sine-wave dune */
    const freq = 1.2 + (t.lrate / 127) * 3.8
    const midY = h * 0.64
    const amp = h * 0.17
    /* Moon/sun & stars */
    ctx.strokeStyle = k3
    ctx.lineWidth = 1.6 * dpr
    ctx.beginPath()
    ctx.arc(w - 34 * dpr, 24 * dpr, 10 * dpr, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = k1
    ctx.fillRect(w * 0.18, 18 * dpr, 2 * dpr, 2 * dpr)
    ctx.fillStyle = k3
    ctx.fillRect(w * 0.42, 12 * dpr, 2.5 * dpr, 2.5 * dpr)
    ctx.fillStyle = k4
    ctx.fillRect(w * 0.64, 22 * dpr, 2 * dpr, 2 * dpr)

    /* Sine dune */
    ctx.strokeStyle = k3
    ctx.lineWidth = 2.4 * dpr
    ctx.beginPath()
    for (let x = 10 * dpr; x < w - 10 * dpr; x += 2 * dpr) {
      const ph = ((x - 10 * dpr) / (w - 20 * dpr)) * Math.PI * 2 * freq + phase
      const y = midY + Math.sin(ph) * amp
      if (x === 10 * dpr) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()

    /* Camel silhouette riding the wave */
    const cx = 36 * dpr + ((phase * 18 * dpr) % Math.max(40, w - 72 * dpr))
    const cph = ((cx - 10 * dpr) / (w - 20 * dpr)) * Math.PI * 2 * freq + phase
    const gy = midY + Math.sin(cph) * amp
    const bob = Math.sin(phase * 8) * 2 * dpr
    ctx.strokeStyle = k1
    ctx.fillStyle = k1
    ctx.lineWidth = 2.2 * dpr
    ctx.beginPath()
    ctx.arc(cx, gy - 17 * dpr - bob, 6 * dpr, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(cx - 11 * dpr, gy - 13 * dpr)
    ctx.lineTo(cx + 11 * dpr, gy - 13 * dpr)
    ctx.lineTo(cx + 18 * dpr, gy - 25 * dpr)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(cx + 20 * dpr, gy - 26 * dpr, 3.5 * dpr, 0, Math.PI * 2)
    ctx.fill()
    ;[-8, -3, 5, 9].forEach((ox, idx) => {
      const swing = (idx % 2 === 0 ? 1 : -1) * bob * 1.4
      ctx.beginPath()
      ctx.moveTo(cx + ox * dpr, gy - 12 * dpr)
      ctx.lineTo(cx + ox * dpr + swing, gy - 1 * dpr)
      ctx.stroke()
    })
    ctx.font = font(10)
    ctx.textAlign = 'left'
    ctx.fillStyle = k1
    ctx.fillText('CARAVAN LFO', 12 * dpr, 18 * dpr)
    return
  }

  if (scene === 'fx') {
    /* Simurgh / Persian Peacock + Pomegranate Drive */
    const cx = w * 0.5
    const cy = h * 0.64
    const fan =
      Math.min(w, h) *
      (0.28 + ((store.project.globals.rsize + t.rev) / 254) * 0.22)
    const swayAmt = 0.04 + (store.project.globals.dfdbk / 127) * 0.08
    for (let i = 0; i < 9; i++) {
      const ang =
        Math.PI + (i / 8) * Math.PI + Math.sin(phase * 2.2 + i * 0.7) * swayAmt
      const r = fan * (i === 4 ? 1.12 : i === 3 || i === 5 ? 1.04 : 0.92)
      const fx = cx + Math.cos(ang) * r
      const fy = cy + Math.sin(ang) * r
      ctx.strokeStyle = i % 2 === 0 ? k4 : k1
      ctx.lineWidth = 1.6 * dpr
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.lineTo(fx, fy)
      ctx.stroke()
      ctx.strokeStyle = k3
      ctx.beginPath()
      ctx.arc(fx, fy, 4.5 * dpr, 0, Math.PI * 2)
      ctx.stroke()
      ctx.fillStyle = i % 2 === 0 ? k1 : k2
      ctx.beginPath()
      ctx.arc(fx, fy, 2 * dpr, 0, Math.PI * 2)
      ctx.fill()
    }
    /* Body, neck, crown */
    ctx.fillStyle = k1
    ctx.beginPath()
    ctx.arc(cx, cy + 4 * dpr, 9 * dpr, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = k3
    ctx.lineWidth = 1.6 * dpr
    ctx.stroke()
    ctx.strokeStyle = k1
    ctx.lineWidth = 3 * dpr
    ctx.beginPath()
    ctx.moveTo(cx, cy - 3 * dpr)
    ctx.lineTo(cx, cy - 20 * dpr)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(cx, cy - 22 * dpr, 5 * dpr, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = k3
    ctx.lineWidth = 1.5 * dpr
    ctx.beginPath()
    ctx.moveTo(cx + 4 * dpr, cy - 22 * dpr)
    ctx.lineTo(cx + 10 * dpr, cy - 19 * dpr)
    ctx.stroke()
    ;[-4, 0, 4].forEach((ox) => {
      ctx.beginPath()
      ctx.moveTo(cx, cy - 27 * dpr)
      ctx.lineTo(cx + ox * dpr, cy - 35 * dpr)
      ctx.stroke()
    })
    ctx.font = font(10)
    ctx.textAlign = 'left'
    ctx.fillStyle = k1
    ctx.fillText('SIMURGH FX', 12 * dpr, 18 * dpr)
    ctx.fillStyle = k3
    ctx.fillText(`DLY ${t.dly}`, 12 * dpr, h - 10 * dpr)
    ctx.textAlign = 'right'
    ctx.fillStyle = k4
    ctx.fillText(`REV ${t.rev}`, w - 12 * dpr, h - 10 * dpr)
    if (t.dist > 6) {
      drawPomegranate(
        ctx,
        w - 34 * dpr,
        32 * dpr,
        11 * dpr,
        t.dist,
        phase,
        cols,
      )
    }
    return
  }

  if (scene === 'dome') {
    /* 3D Wireframe Persian Iwan Arch (LOW) + Hexagonal Prism (MID) + Pyramid (HIGH) */
    const by = h - 24 * dpr
    const lowH = (t.tflt < 0 ? 28 - t.tflt * 0.45 : 26) * dpr
    const midH = (30 + t.chor * 0.25) * dpr
    const highH = (t.tflt > 0 ? 28 + t.tflt * 0.45 : 26) * dpr
    const tilt = Math.sin(phase * 0.9) * 5 * dpr

    ctx.lineWidth = 1.8 * dpr
    ctx.font = font(10)
    ctx.textAlign = 'center'

    /* LOW: Pointed Iwan Arch */
    const lx = w * 0.2
    ctx.strokeStyle = k1
    ctx.beginPath()
    ctx.moveTo(lx - 22 * dpr, by)
    ctx.lineTo(lx - 22 * dpr, by - lowH)
    ctx.lineTo(lx, by - lowH - 22 * dpr)
    ctx.lineTo(lx + 22 * dpr, by - lowH)
    ctx.lineTo(lx + 22 * dpr, by)
    ctx.moveTo(lx - 11 * dpr, by)
    ctx.lineTo(lx - 11 * dpr, by - 16 * dpr)
    ctx.lineTo(lx, by - 28 * dpr)
    ctx.lineTo(lx + 11 * dpr, by - 16 * dpr)
    ctx.lineTo(lx + 11 * dpr, by)
    ctx.stroke()
    ctx.fillStyle = k1
    ctx.fillText('LOW', lx, h - 8 * dpr)

    /* MID: Rotating Hex Prism */
    const mx = w * 0.5
    ctx.strokeStyle = k2
    ctx.beginPath()
    ctx.strokeRect(mx - 18 * dpr + tilt * 0.2, by - midH, 36 * dpr, midH)
    ctx.strokeRect(
      mx - 24 * dpr - tilt * 0.2,
      by - midH - 8 * dpr,
      48 * dpr,
      midH,
    )
    ctx.fillStyle = k2
    ctx.fillText('MID', mx, h - 8 * dpr)

    /* HIGH: Wireframe Pyramid */
    const hx = w * 0.8
    ctx.strokeStyle = k4
    ctx.beginPath()
    ctx.moveTo(hx - 24 * dpr, by)
    ctx.lineTo(hx + 24 * dpr, by)
    ctx.lineTo(hx + tilt * 0.5, by - highH - 26 * dpr)
    ctx.closePath()
    ctx.moveTo(hx + tilt * 0.5, by - highH - 26 * dpr)
    ctx.lineTo(hx - 6 * dpr - tilt * 0.3, by - 10 * dpr)
    ctx.lineTo(hx - 24 * dpr, by)
    ctx.moveTo(hx - 6 * dpr - tilt * 0.3, by - 10 * dpr)
    ctx.lineTo(hx + 24 * dpr, by)
    ctx.stroke()
    ctx.fillStyle = k4
    ctx.fillText('HIGH', hx, h - 8 * dpr)

    drawPomegranate(ctx, w - 28 * dpr, 26 * dpr, 10 * dpr, t.dist, phase, cols)
    ctx.textAlign = 'left'
    ctx.fillStyle = k1
    ctx.fillText('IWAN EQ / FILTER', 12 * dpr, 18 * dpr)
    return
  }

  if (scene === 'inst') {
    const nm = t.name.toUpperCase()
    const isNey = nm.includes('NEY') || t.engine === 5
    const isSantur = nm.includes('SANTUR') || t.engine === 9
    const isBow = nm.includes('KAMAN')
    const vib = store.playing ? Math.sin(phase * 14) * 3.5 * dpr : 0
    ctx.lineWidth = 2 * dpr
    ctx.font = font(10)
    ctx.textAlign = 'left'

    if (isNey) {
      ctx.fillStyle = k3
      ctx.fillText('NEY WIND', 12 * dpr, 18 * dpr)
      ctx.strokeStyle = k3
      ctx.beginPath()
      ctx.moveTo(w * 0.12, h * 0.72)
      ctx.lineTo(w * 0.82, h * 0.28)
      ctx.moveTo(w * 0.14, h * 0.79)
      ctx.lineTo(w * 0.84, h * 0.35)
      ctx.stroke()
      ctx.strokeStyle = k1
      for (let i = 0; i < 6; i++) {
        const fx = w * (0.28 + i * 0.08)
        const fy = h * (0.65 - i * 0.055)
        ctx.beginPath()
        ctx.arc(fx, fy, 3 * dpr, 0, Math.PI * 2)
        ctx.stroke()
      }
      for (let i = 0; i < 3; i++) {
        const r = (8 + ((phase * 22 + i * 10) % 28)) * dpr
        ctx.strokeStyle = i % 2 === 0 ? k1 : k4
        ctx.beginPath()
        ctx.arc(w * 0.86, h * 0.31, r, -0.7, 0.7)
        ctx.stroke()
      }
    } else if (isSantur) {
      ctx.fillStyle = k3
      ctx.fillText('SANTUR', 12 * dpr, 18 * dpr)
      ctx.strokeStyle = k3
      ctx.beginPath()
      ctx.moveTo(w * 0.15, h * 0.76)
      ctx.lineTo(w * 0.85, h * 0.76)
      ctx.lineTo(w * 0.72, h * 0.3)
      ctx.lineTo(w * 0.28, h * 0.3)
      ctx.closePath()
      ctx.stroke()
      for (let i = 0; i < 7; i++) {
        const y = h * (0.35 + i * 0.058)
        ctx.strokeStyle = i % 2 === 0 ? k1 : 'rgba(20,200,200,0.45)'
        ctx.beginPath()
        ctx.moveTo(w * (0.27 - i * 0.018), y)
        ctx.lineTo(w * (0.73 + i * 0.018), y)
        ctx.stroke()
      }
      const mx = w * 0.5 + Math.sin(phase * 4.5) * w * 0.18
      const my = h * 0.44 - Math.abs(Math.cos(phase * 4.5)) * h * 0.16
      ctx.strokeStyle = k2
      ctx.beginPath()
      ctx.moveTo(mx - 22 * dpr, my + 24 * dpr)
      ctx.lineTo(mx, my)
      ctx.stroke()
      ctx.fillStyle = k3
      ctx.beginPath()
      ctx.arc(mx, my, 4 * dpr, 0, Math.PI * 2)
      ctx.fill()
    } else if (isBow) {
      ctx.fillStyle = k1
      ctx.fillText('KAMANCHEH', 12 * dpr, 18 * dpr)
      ctx.strokeStyle = k3
      ctx.beginPath()
      ctx.arc(w * 0.5, h * 0.62, h * 0.2, 0, Math.PI * 2)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(w * 0.5, h * 0.14)
      ctx.lineTo(w * 0.5, h * 0.9)
      ctx.stroke()
      ctx.strokeStyle = k1
      ;[-4, 4].forEach((ox) => {
        ctx.beginPath()
        ctx.moveTo(w * 0.5 + ox * dpr, h * 0.18)
        ctx.lineTo(w * 0.5 + ox * dpr, h * 0.78)
        ctx.stroke()
      })
      const bx = w * 0.5 + Math.sin(phase * 3.5) * w * 0.16
      ctx.strokeStyle = k2
      ctx.beginPath()
      ctx.moveTo(bx - 42 * dpr, h * 0.46)
      ctx.lineTo(bx + 42 * dpr, h * 0.42)
      ctx.stroke()
    } else {
      ctx.fillStyle = k1
      ctx.fillText(`PERSIAN TAR · ${t.name}`, 12 * dpr, 18 * dpr)
      ctx.strokeStyle = k1
      ctx.beginPath()
      ctx.arc(w * 0.24, h * 0.56, h * 0.21, 0, Math.PI * 2)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(w * 0.4, h * 0.53, h * 0.15, 0, Math.PI * 2)
      ctx.stroke()
      ctx.strokeStyle = k3
      ctx.beginPath()
      ctx.moveTo(w * 0.44, h * 0.46)
      ctx.lineTo(w * 0.84, h * 0.34)
      ctx.moveTo(w * 0.45, h * 0.56)
      ctx.lineTo(w * 0.85, h * 0.44)
      ctx.stroke()
      ctx.strokeRect(w * 0.84, h * 0.31, 22 * dpr, 16 * dpr)
      for (let i = 0; i < 3; i++) {
        const y0 = h * (0.5 + i * 0.03)
        const y1 = h * (0.36 + i * 0.03)
        ctx.strokeStyle = i === 1 ? k3 : k1
        ctx.beginPath()
        ctx.moveTo(w * 0.18, y0)
        ctx.quadraticCurveTo(
          w * 0.52,
          (y0 + y1) / 2 + vib * (i - 1),
          w * 0.84,
          y1,
        )
        ctx.stroke()
      }
    }
    return
  }

  if (scene === 'steps') {
    /* Shaking Tombak & Daf above 16 LED step indicators */
    const shake = store.playing && store.playStep % 2 === 0 ? 3 * dpr : 0
    const tx = w * 0.32 + shake
    const dx = w * 0.68 - shake
    ctx.font = font(10)
    ctx.textAlign = 'left'
    ctx.fillStyle = k3
    ctx.fillText('TOMBAK / DAF', 12 * dpr, 18 * dpr)

    /* Tombak */
    ctx.strokeStyle = k3
    ctx.lineWidth = 2 * dpr
    ctx.beginPath()
    ctx.arc(tx, h * 0.3, 14 * dpr, 0, Math.PI * 2)
    ctx.moveTo(tx - 14 * dpr, h * 0.3)
    ctx.lineTo(tx - 8 * dpr, h * 0.56)
    ctx.lineTo(tx - 14 * dpr, h * 0.68)
    ctx.lineTo(tx + 14 * dpr, h * 0.68)
    ctx.lineTo(tx + 8 * dpr, h * 0.56)
    ctx.lineTo(tx + 14 * dpr, h * 0.3)
    ctx.stroke()

    /* Daf */
    ctx.strokeStyle = k1
    ctx.beginPath()
    ctx.arc(dx, h * 0.44, 22 * dpr, 0, Math.PI * 2)
    ctx.stroke()
    ctx.strokeStyle = k3
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + shake * 0.08
      ctx.beginPath()
      ctx.arc(
        dx + Math.cos(a) * 19 * dpr,
        h * 0.44 + Math.sin(a) * 19 * dpr,
        2.5 * dpr,
        0,
        Math.PI * 2,
      )
      ctx.stroke()
    }

    const gap = 4 * dpr
    const bw = (w - 24 * dpr - gap * 15) / 16
    const playCur = store.playing ? store.playStep % Math.max(1, t.slen) : -1
    for (let i = 0; i < 16; i++) {
      const x = 12 * dpr + i * (bw + gap)
      const on = t.isDrum
        ? (t.dsteps[i]?.on ?? 0) !== 0
        : t.steps[i]?.time === 1
      ctx.fillStyle =
        playCur % 16 === i && playCur >= 0 ? k3 : on ? k1 : '#141d2e'
      ctx.fillRect(x, h - 22 * dpr, bw, 12 * dpr)
    }
    return
  }

  if (scene === 'sky') {
    /* Isfahan Minaret & Mosque Dome Skyline */
    const by = h - 20 * dpr
    const blink = store.playing ? Math.floor(phase * 2) : 0
    ctx.strokeStyle = k3
    ctx.lineWidth = 1.8 * dpr
    ctx.beginPath()
    ctx.moveTo(10 * dpr, by)
    ctx.lineTo(w - 10 * dpr, by)
    ctx.stroke()

    /* Minarets */
    ctx.strokeStyle = k1
    ctx.strokeRect(w * 0.14, h * 0.24, 14 * dpr, by - h * 0.24)
    ctx.strokeRect(w * 0.34, h * 0.24, 14 * dpr, by - h * 0.24)
    ctx.strokeStyle = k3
    ctx.strokeRect(w * 0.14 - 4 * dpr, h * 0.22, 22 * dpr, 5 * dpr)
    ctx.strokeRect(w * 0.34 - 4 * dpr, h * 0.22, 22 * dpr, 5 * dpr)

    /* Turquoise Mosque Dome */
    ctx.strokeStyle = k4
    ctx.beginPath()
    ctx.arc(w * 0.68, h * 0.56, 30 * dpr, Math.PI, 0)
    ctx.moveTo(w * 0.68, h * 0.56 - 30 * dpr)
    ctx.lineTo(w * 0.68, h * 0.2)
    ctx.stroke()
    ctx.strokeRect(w * 0.68 - 30 * dpr, h * 0.56, 60 * dpr, by - h * 0.56)

    /* Blinking lights */
    ctx.fillStyle = blink % 2 === 0 ? k3 : k1
    ctx.fillRect(w * 0.68 - 14 * dpr, h * 0.64, 6 * dpr, 8 * dpr)
    ctx.fillStyle = blink % 2 === 0 ? k4 : k3
    ctx.fillRect(w * 0.68 + 8 * dpr, h * 0.64, 6 * dpr, 8 * dpr)

    ctx.font = font(11)
    ctx.textAlign = 'left'
    ctx.fillStyle = k3
    ctx.fillText(
      `ISFAHAN · ${store.project.globals.bpm} BPM`,
      12 * dpr,
      18 * dpr,
    )
    const sc = MAQAM_SCALES[t.scale] || MAQAM_SCALES[0]
    ctx.font = font(9.5)
    ctx.fillStyle = k1
    ctx.fillText(sc.name, 12 * dpr, 33 * dpr)
    return
  }

  /* 'tracks': 8-track meters + mini OP-1 signal flow strip */
  const gap = 8 * dpr
  const bw = (w - 32 * dpr - gap * 7) / 8
  store.project.tracks.forEach((tr, idx) => {
    const x = 16 * dpr + idx * (bw + gap)
    const bh = Math.max(4 * dpr, (tr.level / 127) * (h - 52 * dpr))
    ctx.fillStyle = tr.mute
      ? '#1e2738'
      : idx === store.project.selectedTrack
        ? k1
        : k4
    ctx.fillRect(x, h - 22 * dpr - bh, bw, bh)
    ctx.fillStyle = idx === store.project.selectedTrack ? k3 : '#9bb0d0'
    ctx.font = font(9.5)
    ctx.textAlign = 'center'
    ctx.fillText(`T${idx + 1}`, x + bw / 2, h - 8 * dpr)
  })
  const nodes = ['OSC', 'FLT', 'FX', 'DRV', 'OUT']
  ctx.font = font(8.5)
  nodes.forEach((lbl, i) => {
    const nx = 16 * dpr + i * ((w - 64 * dpr) / 4)
    ctx.strokeStyle = cols[i % 4]
    ctx.strokeRect(nx, 8 * dpr, 32 * dpr, 15 * dpr)
    ctx.fillStyle = '#e8f1ff'
    ctx.fillText(lbl, nx + 16 * dpr, 18.5 * dpr)
  })
}
