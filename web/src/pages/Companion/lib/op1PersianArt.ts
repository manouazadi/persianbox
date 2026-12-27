/* SPDX-License-Identifier: GPL-3.0-only */
/**
 * PersianBox 1.1.0 — High-craft OP-1 Persian Neon Vector Art Renderer (Canvas 2D HiDPI).
 * Matches the approved pure-#000000 aesthetic in op1_persian_screens_grid_1798352141232.jpg:
 * smooth Bezier silhouettes, double-line Persian ornamentation, dashed 3D wireframe
 * back-edges, subtle AMOLED neon glow, and mini OP-1 arc gauges inside a virtual 320×156 canvas.
 */
import type { Store } from './fm1Pages'
import { MAQAM_SCALES, scaleDegrees } from './scales'

export type Op1Scene =
  'adsr' | 'lfo' | 'fx' | 'dome' | 'inst' | 'steps' | 'tracks' | 'scale' | 'sky'

type Pal4 = [string, string, string, string]

const VW = 320
const VH = 156

function getPalette(): Pal4 {
  const cs = getComputedStyle(document.documentElement)
  return [
    cs.getPropertyValue('--pb-k1').trim() || '#14c8c8',
    cs.getPropertyValue('--pb-k2').trim() || '#e84c6f',
    cs.getPropertyValue('--pb-k3').trim() || '#f2b830',
    cs.getPropertyValue('--pb-k4').trim() || '#22c984',
  ]
}

function glow(ctx: CanvasRenderingContext2D, col: string, blur = 5): void {
  ctx.strokeStyle = col
  ctx.fillStyle = col
  ctx.shadowColor = col
  ctx.shadowBlur = blur
}

function noGlow(ctx: CanvasRenderingContext2D): void {
  ctx.shadowBlur = 0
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
  const a0 = Math.PI * 0.92
  const a1 = Math.PI * 2.08
  const ae = a0 + (a1 - a0) * clamped
  ctx.save()
  noGlow(ctx)
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.arc(cx, cy, r, a0, a1)
  ctx.stroke()
  glow(ctx, col, 4)
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(cx, cy, r, a0, ae)
  ctx.stroke()
  const nx = cx + Math.cos(ae) * r
  const ny = cy + Math.sin(ae) * r
  ctx.beginPath()
  ctx.moveTo(cx, cy + 1)
  ctx.lineTo(nx, ny)
  ctx.stroke()
  ctx.restore()
}

function drawSparkStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  col: string,
): void {
  ctx.save()
  glow(ctx, col, 5)
  ctx.lineWidth = 1.15
  ctx.beginPath()
  ctx.moveTo(cx, cy - r)
  ctx.quadraticCurveTo(cx + r * 0.14, cy - r * 0.14, cx + r, cy)
  ctx.quadraticCurveTo(cx + r * 0.14, cy + r * 0.14, cx, cy + r)
  ctx.quadraticCurveTo(cx - r * 0.14, cy + r * 0.14, cx - r, cy)
  ctx.quadraticCurveTo(cx - r * 0.14, cy - r * 0.14, cx, cy - r)
  ctx.stroke()
  ctx.restore()
}

function drawShamsehBurst(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  col: string,
  phase: number,
): void {
  ctx.save()
  glow(ctx, col, 5)
  ctx.lineWidth = 1.15
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + phase * 0.15
    const r0 = r * 0.25
    const r1 = i % 2 === 0 ? r : r * 0.68
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0)
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1)
    ctx.stroke()
  }
  ctx.restore()
}

function drawPomegranate(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  drive: number,
  phase: number,
  cols: Pal4,
): void {
  ctx.save()
  glow(ctx, cols[1], 5)
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.stroke()
  glow(ctx, cols[2], 4)
  ctx.beginPath()
  ctx.moveTo(cx - r * 0.35, cy - r * 0.88)
  ctx.lineTo(cx - r * 0.55, cy - r * 1.48)
  ctx.lineTo(cx, cy - r * 1.15)
  ctx.lineTo(cx + r * 0.55, cy - r * 1.48)
  ctx.lineTo(cx + r * 0.35, cy - r * 0.88)
  ctx.stroke()
  glow(ctx, cols[1], 3)
  ;[
    [-0.28, -0.14],
    [0.24, -0.08],
    [0, 0.3],
  ].forEach(([ox, oy]) => {
    ctx.beginPath()
    ctx.arc(cx + ox * r, cy + oy * r, r * 0.14, 0, Math.PI * 2)
    ctx.fill()
  })
  if (drive > 10) {
    const n = 3 + Math.floor(drive / 30)
    glow(ctx, cols[2], 4)
    for (let i = 0; i < n; i++) {
      const ang = phase * 1.4 + (i * Math.PI * 2) / n
      ctx.beginPath()
      ctx.arc(
        cx + Math.cos(ang) * r * 1.48,
        cy + Math.sin(ang) * r * 1.48,
        1.4,
        0,
        Math.PI * 2,
      )
      ctx.fill()
    }
  }
  ctx.restore()
}

function drawGridBg(ctx: CanvasRenderingContext2D): void {
  ctx.save()
  noGlow(ctx)
  ctx.strokeStyle = 'rgba(255,255,255,0.038)'
  ctx.lineWidth = 0.7
  for (let x = 20; x < VW; x += 28) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, VH)
    ctx.stroke()
  }
  for (let y = 18; y < VH; y += 26) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(VW, y)
    ctx.stroke()
  }
  ctx.restore()
}

/* ============================================================
 * 1. SIMURGH / PERSIAN PEACOCK (FX, DELAY, REVERB)
 * ============================================================ */
function renderPeacockFx(
  ctx: CanvasRenderingContext2D,
  phase: number,
  store: Store,
  cols: Pal4,
): void {
  const [k1, k2, k3, k4] = cols
  const t = store.selectedTrack
  const cx = 160
  const cy = 94
  const fan = 52 + ((store.project.globals.rsize + t.rev) / 254) * 18
  const swayAmp = 0.025 + (store.project.globals.dfdbk / 127) * 0.045

  /* 11 symmetrical fanning teardrop feathers (outer cyan almond + inner gold petal + glowing eye) */
  for (let i = 0; i < 11; i++) {
    const u = (i - 5) / 5 /* -1..+1 */
    const baseAng = -Math.PI / 2 + u * 1.24
    const ang = baseAng + Math.sin(phase * 1.8 + i * 0.65) * swayAmp
    const len = fan * (1.0 - Math.abs(u) * 0.16)
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(ang + Math.PI / 2)

    /* Stem */
    glow(ctx, i % 2 === 0 ? k1 : k3, 3)
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(0, -len + 12)
    ctx.stroke()

    /* Outer teardrop contour */
    glow(ctx, k1, 5)
    ctx.lineWidth = 1.35
    ctx.beginPath()
    ctx.moveTo(0, -len + 22)
    ctx.bezierCurveTo(10, -len + 14, 11, -len + 2, 0, -len - 4)
    ctx.bezierCurveTo(-11, -len + 2, -10, -len + 14, 0, -len + 22)
    ctx.stroke()

    /* Inner saffron almond */
    glow(ctx, k3, 4)
    ctx.lineWidth = 1.15
    ctx.beginPath()
    ctx.moveTo(0, -len + 16)
    ctx.bezierCurveTo(5.5, -len + 11, 5.5, -len + 3, 0, -len + 1)
    ctx.bezierCurveTo(-5.5, -len + 3, -5.5, -len + 11, 0, -len + 16)
    ctx.stroke()

    /* Glowing eye dot */
    glow(ctx, i % 2 === 0 ? k1 : k2, 6)
    ctx.beginPath()
    ctx.arc(0, -len + 8, 2.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  /* Body (outer gold + inner cyan breast) */
  ctx.save()
  glow(ctx, k3, 6)
  ctx.lineWidth = 1.8
  ctx.beginPath()
  ctx.moveTo(cx, cy - 18)
  ctx.bezierCurveTo(cx + 15, cy - 10, cx + 16, cy + 16, cx, cy + 19)
  ctx.bezierCurveTo(cx - 16, cy + 16, cx - 15, cy - 10, cx, cy - 18)
  ctx.fillStyle = '#000000'
  ctx.fill()
  ctx.stroke()

  glow(ctx, k1, 5)
  ctx.lineWidth = 1.3
  ctx.beginPath()
  ctx.ellipse(cx, cy + 4, 8, 10, 0, 0, Math.PI * 2)
  ctx.stroke()

  /* Graceful S-curved neck + head */
  glow(ctx, k3, 5)
  ctx.lineWidth = 2.6
  ctx.beginPath()
  ctx.moveTo(cx, cy - 12)
  ctx.bezierCurveTo(cx - 5, cy - 22, cx + 6, cy - 28, cx, cy - 35)
  ctx.stroke()
  ctx.fillStyle = '#000000'
  glow(ctx, k1, 5)
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.arc(cx, cy - 37, 5, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  /* Eye & Beak */
  glow(ctx, k3, 3)
  ctx.beginPath()
  ctx.arc(cx + 1.8, cy - 38, 1.1, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(cx + 4.8, cy - 37.5)
  ctx.lineTo(cx + 10.5, cy - 35)
  ctx.lineTo(cx + 4.5, cy - 34.5)
  ctx.stroke()
  /* 3 beaded crest plumes */
  ;[-5, 0, 5].forEach((ox) => {
    ctx.beginPath()
    ctx.moveTo(cx, cy - 42)
    ctx.quadraticCurveTo(cx + ox * 0.4, cy - 49, cx + ox, cy - 52)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(cx + ox, cy - 52.5, 1.5, 0, Math.PI * 2)
    ctx.fill()
  })
  /* Legs & 3-toed feet */
  glow(ctx, k3, 4)
  ctx.lineWidth = 1.4
  ;[-5, 5].forEach((lx) => {
    ctx.beginPath()
    ctx.moveTo(cx + lx, cy + 16)
    ctx.lineTo(cx + lx, cy + 25)
    ctx.moveTo(cx + lx - 4, cy + 26)
    ctx.lineTo(cx + lx, cy + 24.5)
    ctx.lineTo(cx + lx + 4, cy + 26)
    ctx.stroke()
  })
  ctx.restore()

  /* Subtle Pomegranate drive icon if distortion is active */
  if (t.dist > 10) {
    drawPomegranate(ctx, 282, 42, 11, t.dist, phase, cols)
  }

  /* Bottom telemetry + 3 mini OP-1 arc gauges */
  ctx.save()
  noGlow(ctx)
  ctx.font = '700 10px ui-monospace, monospace'
  ctx.textAlign = 'center'
  ctx.fillStyle = '#e8f1ff'
  ctx.fillText(
    `DELAY ${t.dly}  /  FDBK ${store.project.globals.dfdbk}  /  REV ${t.rev}`,
    160,
    129,
  )
  ctx.restore()
  drawMiniArc(ctx, 108, 146, 8.5, t.dly / 127, k1)
  drawMiniArc(ctx, 160, 146, 8.5, store.project.globals.dfdbk / 127, k2)
  drawMiniArc(ctx, 212, 146, 8.5, t.rev / 127, k4)
}

/* ============================================================
 * 2. 3D ISOMETRIC PERSIAN IWAN / HEX PRISM / PYRAMID (FILTER/EQ)
 * ============================================================ */
function renderDomeEq(
  ctx: CanvasRenderingContext2D,
  phase: number,
  store: Store,
  cols: Pal4,
): void {
  const [k1, k2, k3, k4] = cols
  const t = store.selectedTrack
  const lowDb = t.tflt < 0 ? Math.round(-t.tflt / 6) : 0
  const midDb = Math.round(t.chor / 14)
  const highDb = t.tflt > 0 ? Math.round(t.tflt / 6) : 0
  const bob = Math.sin(phase * 1.4) * 2

  /* LEFT (Cyan): 3D Extruded Persian Pointed Iwan Arch */
  ctx.save()
  const ax = 54
  const ay = 104 + bob * 0.6
  const dx = 16
  const dy = -12
  const archPath = (ox: number, oy: number): void => {
    ctx.beginPath()
    ctx.moveTo(ax - 24 + ox, ay + oy)
    ctx.lineTo(ax - 24 + ox, ay - 38 + oy)
    ctx.quadraticCurveTo(ax - 20 + ox, ay - 56 + oy, ax + ox, ay - 68 + oy)
    ctx.quadraticCurveTo(ax + 20 + ox, ay - 56 + oy, ax + 24 + ox, ay - 38 + oy)
    ctx.lineTo(ax + 24 + ox, ay + oy)
    /* Inner pointed arch opening */
    ctx.moveTo(ax - 12 + ox, ay + oy)
    ctx.lineTo(ax - 12 + ox, ay - 26 + oy)
    ctx.quadraticCurveTo(ax - 8 + ox, ay - 40 + oy, ax + ox, ay - 48 + oy)
    ctx.quadraticCurveTo(ax + 8 + ox, ay - 40 + oy, ax + 12 + ox, ay - 26 + oy)
    ctx.lineTo(ax + 12 + ox, ay + oy)
  }
  glow(ctx, k1, 5)
  ctx.lineWidth = 1.6
  archPath(0, 0)
  ctx.stroke()

  ctx.setLineDash([3, 3])
  ctx.lineWidth = 1.1
  ctx.globalAlpha = 0.7
  archPath(dx, dy)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.globalAlpha = 1
  ctx.lineWidth = 1.4
  /* Connect extruded corners */
  ;[
    [-24, 0],
    [-24, -38],
    [0, -68],
    [24, -38],
    [24, 0],
    [-12, 0],
    [12, 0],
  ].forEach(([px, py]) => {
    ctx.beginPath()
    ctx.moveTo(ax + px, ay + py)
    ctx.lineTo(ax + px + dx, ay + py + dy)
    ctx.stroke()
  })
  ctx.restore()

  /* CENTER (Rose): 3D Vertical Hexagonal Prism (dashed hidden back edges) */
  ctx.save()
  const mx = 160
  const my = 72 - bob * 0.5
  const hh = 28 + midDb * 1.4
  const rx = 25
  const ry = 10
  const rot = Math.sin(phase * 0.8) * 0.25
  const topPts: [number, number][] = []
  const botPts: [number, number][] = []
  for (let i = 0; i < 6; i++) {
    const a = rot + (i * Math.PI) / 3 + Math.PI / 6
    topPts.push([mx + Math.cos(a) * rx, my - hh + Math.sin(a) * ry])
    botPts.push([mx + Math.cos(a) * rx, my + hh * 0.85 + Math.sin(a) * ry])
  }
  glow(ctx, k2, 5)
  ctx.lineWidth = 1.5
  ctx.beginPath()
  topPts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
  ctx.closePath()
  ctx.stroke()
  /* Front edges solid, back edges dashed */
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6
    const back = topPts[i][1] < my - hh - 2 || topPts[j][1] < my - hh - 2
    ctx.setLineDash(back ? [3, 3] : [])
    ctx.globalAlpha = back ? 0.55 : 1
    ctx.beginPath()
    ctx.moveTo(botPts[i][0], botPts[i][1])
    ctx.lineTo(botPts[j][0], botPts[j][1])
    ctx.stroke()
    ctx.setLineDash(topPts[i][1] < my - hh ? [3, 3] : [])
    ctx.beginPath()
    ctx.moveTo(topPts[i][0], topPts[i][1])
    ctx.lineTo(botPts[i][0], botPts[i][1])
    ctx.stroke()
  }
  ctx.restore()

  /* RIGHT (Emerald): 3D Wireframe Square-Base Pyramid */
  ctx.save()
  const px = 260
  const py = 92 + bob * 0.6
  const ph = 54 + highDb * 1.6
  const bPts: [number, number][] = [
    [px - 28, py + 8],
    [px + 2, py + 20],
    [px + 30, py + 2],
    [px - 2, py - 10],
  ]
  const apex: [number, number] = [px + Math.sin(phase * 0.9) * 5, py - ph]
  glow(ctx, k4, 5)
  ctx.lineWidth = 1.55
  /* Visible front edges */
  ctx.beginPath()
  ctx.moveTo(bPts[0][0], bPts[0][1])
  ctx.lineTo(bPts[1][0], bPts[1][1])
  ctx.lineTo(bPts[2][0], bPts[2][1])
  ctx.lineTo(apex[0], apex[1])
  ctx.closePath()
  ctx.moveTo(apex[0], apex[1])
  ctx.lineTo(bPts[1][0], bPts[1][1])
  ctx.stroke()
  /* Hidden back edges & base diagonals dashed */
  ctx.setLineDash([3, 3])
  ctx.globalAlpha = 0.55
  ctx.beginPath()
  ctx.moveTo(bPts[0][0], bPts[0][1])
  ctx.lineTo(bPts[3][0], bPts[3][1])
  ctx.lineTo(bPts[2][0], bPts[2][1])
  ctx.moveTo(apex[0], apex[1])
  ctx.lineTo(bPts[3][0], bPts[3][1])
  ctx.moveTo(bPts[0][0], bPts[0][1])
  ctx.lineTo(bPts[2][0], bPts[2][1])
  ctx.stroke()
  ctx.restore()

  if (t.dist > 14) {
    drawPomegranate(ctx, 296, 28, 8, t.dist, phase, cols)
  }

  /* Bottom EQ label + 3 tinted Gaussian curves */
  ctx.save()
  noGlow(ctx)
  ctx.font = '700 9.5px ui-monospace, monospace'
  ctx.textAlign = 'center'
  ctx.fillStyle = '#e8f1ff'
  ctx.fillText('LOW  /  MID  /  HIGH  FILTER  EQ', 160, 128)
  const bands: [number, string, string, number][] = [
    [60, k1, `${lowDb}dB`, 0.35 + lowDb * 0.06],
    [160, k2, `${midDb}dB`, 0.35 + midDb * 0.06],
    [260, k4, `${highDb}dB`, 0.35 + highDb * 0.06],
  ]
  bands.forEach(([bx, col, lbl, gain]) => {
    const hgt = Math.min(16, 4 + gain * 12)
    ctx.beginPath()
    ctx.moveTo(bx - 36, 150)
    for (let x = -36; x <= 36; x += 3) {
      const y = 150 - Math.exp(-(x * x) / 280) * hgt
      ctx.lineTo(bx + x, y)
    }
    ctx.lineTo(bx + 36, 150)
    ctx.closePath()
    ctx.fillStyle = col
    ctx.globalAlpha = 0.16
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.strokeStyle = col
    ctx.lineWidth = 1.6
    ctx.stroke()
    ctx.fillStyle = col
    ctx.textAlign = 'right'
    ctx.fillText(lbl, bx + 38, 142)
  })
  ctx.restore()
  void k3
}

/* ============================================================
 * 3. ANIMATED PERSIAN INSTRUMENTS (TAR / NEY / SANTUR / KAMANCHEH)
 * ============================================================ */
function renderInstrument(
  ctx: CanvasRenderingContext2D,
  phase: number,
  store: Store,
  cols: Pal4,
): void {
  const [k1, k2, k3, k4] = cols
  const t = store.selectedTrack
  const nm = t.name.toUpperCase()
  const isNey = nm.includes('NEY') || t.engine === 5
  const isSantur = nm.includes('SANTUR') || t.engine === 9
  const isBow = nm.includes('KAMAN') || nm.includes('REBAB')
  const vib = store.playing
    ? Math.sin(phase * 18) * 3.2
    : Math.sin(phase * 2) * 0.9

  if (isNey) {
    /* Diagonal double-walled bamboo Ney with node rings & breath curls */
    ctx.save()
    ctx.translate(160, 74)
    ctx.rotate(-0.3)
    glow(ctx, k3, 6)
    ctx.lineWidth = 1.8
    ctx.strokeRect(-118, -8, 224, 16)
    ctx.fillStyle = '#000000'
    ctx.fillRect(-116, -6, 220, 12)
    /* Node rings */
    glow(ctx, k1, 4)
    ctx.lineWidth = 1.3
    ;[-82, -40, 2, 44, 86].forEach((nx) => {
      ctx.beginPath()
      ctx.moveTo(nx, -10)
      ctx.lineTo(nx, 10)
      ctx.stroke()
    })
    /* 6 beveled finger holes */
    ;[-64, -48, -32, -8, 10, 28].forEach((hx) => {
      ctx.beginPath()
      ctx.ellipse(hx, 0, 4.5, 3.2, 0, 0, Math.PI * 2)
      ctx.stroke()
    })
    /* Breath curls */
    for (let i = 0; i < 3; i++) {
      const r = 10 + ((phase * 28 + i * 11) % 34)
      glow(ctx, i % 2 === 0 ? k1 : k4, 5)
      ctx.beginPath()
      ctx.arc(112, 0, r, -0.65, 0.65)
      ctx.stroke()
    }
    ctx.restore()
  } else if (isSantur) {
    /* Ornate trapezoid Persian Santur with dual kharak bridges & bouncing mezrab mallets */
    ctx.save()
    glow(ctx, k3, 6)
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(42, 108)
    ctx.lineTo(278, 108)
    ctx.lineTo(234, 30)
    ctx.lineTo(86, 30)
    ctx.closePath()
    ctx.stroke()
    ctx.lineWidth = 1.1
    ctx.globalAlpha = 0.7
    ctx.beginPath()
    ctx.moveTo(52, 102)
    ctx.lineTo(268, 102)
    ctx.lineTo(228, 36)
    ctx.lineTo(92, 36)
    ctx.closePath()
    ctx.stroke()
    ctx.globalAlpha = 1
    for (let i = 0; i < 8; i++) {
      const y = 41 + i * 7.8
      const xL = 88 - i * 4.5
      const xR = 232 + i * 4.5
      glow(ctx, i % 2 === 0 ? k1 : k4, 3)
      ctx.lineWidth = 1.15
      ctx.beginPath()
      ctx.moveTo(xL, y)
      ctx.lineTo(xR, y)
      ctx.stroke()
      /* Kharak bridges */
      glow(ctx, k3, 2)
      ctx.beginPath()
      ctx.arc(xL + 36, y, 2, 0, Math.PI * 2)
      ctx.arc(xR - 36, y, 2, 0, Math.PI * 2)
      ctx.fill()
    }
    /* Paired curved mezrab hammers */
    ;[-1, 1].forEach((dir, idx) => {
      const mx = 160 + dir * 28 + Math.sin(phase * 5 + idx * 1.9) * 26
      const my = 68 - Math.abs(Math.cos(phase * 5 + idx * 1.9)) * 22
      glow(ctx, k2, 5)
      ctx.lineWidth = 1.8
      ctx.beginPath()
      ctx.moveTo(mx + dir * 32, my + 24)
      ctx.quadraticCurveTo(mx + dir * 10, my + 8, mx, my)
      ctx.stroke()
      glow(ctx, k3, 5)
      ctx.beginPath()
      ctx.arc(mx, my, 3.6, 0, Math.PI * 2)
      ctx.fill()
    })
    ctx.restore()
  } else if (isBow) {
    /* Kamancheh spike fiddle with inlaid sphere, spike, pegs & moving bow */
    ctx.save()
    glow(ctx, k3, 6)
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(160, 82, 28, 0, Math.PI * 2)
    ctx.stroke()
    glow(ctx, k1, 4)
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.arc(160, 82, 20, 0, Math.PI * 2)
    ctx.stroke()
    /* Neck & end-spike */
    glow(ctx, k3, 5)
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.moveTo(160, 12)
    ctx.lineTo(160, 120)
    ctx.stroke()
    ;[-4, 0, 4].forEach((ox) => {
      glow(ctx, k1, 3)
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(160 + ox, 16)
      ctx.lineTo(160 + ox, 98)
      ctx.stroke()
    })
    /* Moving curved horsehair bow */
    const bx = 160 + Math.sin(phase * 3.4) * 34
    glow(ctx, k2, 6)
    ctx.lineWidth = 1.9
    ctx.beginPath()
    ctx.moveTo(bx - 56, 62)
    ctx.quadraticCurveTo(bx, 50, bx + 56, 60)
    ctx.stroke()
    glow(ctx, '#e8f1ff', 2)
    ctx.lineWidth = 0.9
    ctx.beginPath()
    ctx.moveTo(bx - 54, 62)
    ctx.lineTo(bx + 54, 60)
    ctx.stroke()
    ctx.restore()
  } else {
    /* Iconic Persian Tar (matches panel 4 of op1_persian_screens_grid EXACTLY!) */
    ctx.save()
    ctx.translate(154, 68)
    ctx.rotate(-0.18)

    /* Double-bowl waisted figure-8 outer gold outline */
    glow(ctx, k3, 6)
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(-112, 0)
    ctx.bezierCurveTo(-112, -32, -62, -38, -42, -16)
    ctx.bezierCurveTo(-30, -24, -10, -26, -2, -10)
    ctx.lineTo(-2, 10)
    ctx.bezierCurveTo(-10, 26, -30, 24, -42, 16)
    ctx.bezierCurveTo(-62, 38, -112, 32, -112, 0)
    ctx.closePath()
    ctx.fillStyle = '#000000'
    ctx.fill()
    ctx.stroke()

    /* Inner glowing cyan figure-8 membrane contour */
    glow(ctx, k1, 5)
    ctx.lineWidth = 1.35
    ctx.beginPath()
    ctx.moveTo(-104, 0)
    ctx.bezierCurveTo(-104, -24, -64, -29, -46, -11)
    ctx.bezierCurveTo(-34, -17, -16, -18, -8, -7)
    ctx.lineTo(-8, 7)
    ctx.bezierCurveTo(-16, 18, -34, 17, -46, 11)
    ctx.bezierCurveTo(-64, 29, -104, 24, -104, 0)
    ctx.closePath()
    ctx.stroke()

    /* Tailpiece */
    glow(ctx, k3, 4)
    ctx.strokeRect(-118, -8, 12, 16)

    /* Long neck & cyan zigzag fretwork lattice */
    glow(ctx, k3, 5)
    ctx.lineWidth = 1.9
    ctx.strokeRect(-4, -9, 106, 18)
    glow(ctx, k1, 4)
    ctx.lineWidth = 1.1
    ctx.beginPath()
    for (let x = 2; x <= 96; x += 8) {
      ctx.lineTo(x, (x / 8) % 2 === 0 ? -6 : 6)
    }
    ctx.stroke()

    /* Slotted pegbox + 6 lollipop tuning pegs */
    glow(ctx, k3, 5)
    ctx.lineWidth = 1.8
    ctx.strokeRect(102, -11, 32, 22)
    ;[109, 118, 127].forEach((px) => {
      ;[-1, 1].forEach((s) => {
        ctx.beginPath()
        ctx.moveTo(px, s * 11)
        ctx.lineTo(px, s * 19)
        ctx.stroke()
        ctx.beginPath()
        ctx.arc(px, s * 20, 2.8, 0, Math.PI * 2)
        ctx.stroke()
      })
    })

    /* 3 Vibrating glowing strings */
    ;[-4, 0, 4].forEach((sy, idx) => {
      glow(ctx, idx === 1 ? k1 : k3, idx === 1 ? 6 : 3)
      ctx.lineWidth = idx === 1 ? 1.5 : 1.0
      ctx.beginPath()
      ctx.moveTo(-106, sy)
      ctx.quadraticCurveTo(0, sy + vib * (idx - 1), 106, sy * 0.7)
      ctx.stroke()
    })
    ctx.restore()
  }

  /* Bottom 4 macro gauges matching TUNE / RES / MOD / DRV */
  drawMiniArc(ctx, 56, 145, 8.5, (t.e[0] ?? 0) / 127, k1)
  drawMiniArc(ctx, 126, 145, 8.5, (t.e[1] ?? 0) / 127, k2)
  drawMiniArc(ctx, 196, 145, 8.5, (t.e[2] ?? 0) / 127, k3)
  drawMiniArc(ctx, 266, 145, 8.5, (t.e[3] ?? 0) / 127, k4)
  ctx.save()
  noGlow(ctx)
  ctx.font = '700 8.5px ui-monospace, monospace'
  ctx.textAlign = 'center'
  ctx.fillStyle = '#9bb0d0'
  ctx.fillText('TUNE', 56, 152)
  ctx.fillText('RES', 126, 152)
  ctx.fillText('MOD', 196, 152)
  ctx.fillText('DRV', 266, 152)
  ctx.restore()
}

/* ============================================================
 * 4. 4-COLOR OP-1 ADSR ENVELOPE (PANEL 5)
 * ============================================================ */
function renderAdsr(
  ctx: CanvasRenderingContext2D,
  store: Store,
  cols: Pal4,
): void {
  const [k1, k2, k3, k4] = cols
  const t = store.selectedTrack
  const gx = 20
  const gy = 10
  const gw = 280
  const gh = 92

  /* Crisp framed dotted grid */
  ctx.save()
  noGlow(ctx)
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'
  ctx.lineWidth = 1
  ctx.strokeRect(gx, gy, gw, gh)
  ctx.setLineDash([1.5, 4])
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'
  for (let x = gx + 35; x < gx + gw; x += 35) {
    ctx.beginPath()
    ctx.moveTo(x, gy)
    ctx.lineTo(x, gy + gh)
    ctx.stroke()
  }
  for (let y = gy + 23; y < gy + gh; y += 23) {
    ctx.beginPath()
    ctx.moveTo(gx, y)
    ctx.lineTo(gx + gw, y)
    ctx.stroke()
  }
  ctx.restore()

  const a = t.atk / 127
  const d = t.dec / 127
  const s = t.sus / 127
  const r = t.rel / 127
  const x0 = gx
  const x1 = x0 + 22 + a * 68
  const x2 = x1 + 22 + d * 68
  const x3 = x2 + 54
  const x4 = Math.min(gx + gw, x3 + 22 + r * 72)
  const yTop = gy + 4
  const yBot = gy + gh
  const ySus = yBot - s * (yBot - yTop)

  ctx.save()
  ctx.lineWidth = 2.6
  /* Attack (smooth curve) */
  glow(ctx, k1, 6)
  ctx.beginPath()
  ctx.moveTo(x0, yBot)
  ctx.quadraticCurveTo(x0 + (x1 - x0) * 0.45, yTop + 14, x1, yTop)
  ctx.stroke()
  /* Decay (exponential curve) */
  glow(ctx, k2, 6)
  ctx.beginPath()
  ctx.moveTo(x1, yTop)
  ctx.quadraticCurveTo(x1 + (x2 - x1) * 0.25, ySus, x2, ySus)
  ctx.stroke()
  /* Sustain */
  glow(ctx, k3, 6)
  ctx.beginPath()
  ctx.moveTo(x2, ySus)
  ctx.lineTo(x3, ySus)
  ctx.stroke()
  /* Release (exponential curve) */
  glow(ctx, k4, 6)
  ctx.beginPath()
  ctx.moveTo(x3, ySus)
  ctx.quadraticCurveTo(x3 + (x4 - x3) * 0.28, yBot, x4, yBot)
  ctx.stroke()

  /* Glowing node handles */
  ;[
    [x0, yBot, k1],
    [x1, yTop, k2],
    [x2, ySus, k2],
    [x3, ySus, k3],
    [x4, yBot, k4],
  ].forEach(([px, py, c]) => {
    glow(ctx, String(c), 7)
    ctx.beginPath()
    ctx.arc(Number(px), Number(py), 3.6, 0, Math.PI * 2)
    ctx.fill()
  })
  ctx.restore()

  const atkMs = Math.round(2 + a * 980)
  const decMs = Math.round(10 + d * 1400)
  const susDb = Math.round((s - 1) * 36)
  const relMs = Math.round(15 + r * 2200)
  ctx.save()
  noGlow(ctx)
  ctx.font = '700 10px ui-monospace, monospace'
  ctx.textAlign = 'center'
  ctx.fillStyle = k1
  ctx.fillText(`A ${atkMs}ms`, 55, 122)
  ctx.fillStyle = k2
  ctx.fillText(`D ${decMs}ms`, 125, 122)
  ctx.fillStyle = k3
  ctx.fillText(`S ${susDb}dB`, 195, 122)
  ctx.fillStyle = k4
  ctx.fillText(`R ${relMs}ms`, 265, 122)
  ctx.restore()
  drawMiniArc(ctx, 55, 145, 8.5, a, k1)
  drawMiniArc(ctx, 125, 145, 8.5, d, k2)
  drawMiniArc(ctx, 195, 145, 8.5, s, k3)
  drawMiniArc(ctx, 265, 145, 8.5, r, k4)
}

/* ============================================================
 * 5. WHIMSICAL CARAVAN CAMEL LFO (PANEL 6)
 * ============================================================ */
function renderCamelLfo(
  ctx: CanvasRenderingContext2D,
  phase: number,
  store: Store,
  cols: Pal4,
): void {
  const [k1, k2, k3, k4] = cols
  const t = store.selectedTrack
  const freq = 1.15 + (t.lrate / 127) * 2.8

  /* 4-pt Persian sparkle stars */
  drawSparkStar(ctx, 58, 28, 7, k3)
  drawSparkStar(ctx, 98, 42, 4.5, k3)
  drawSparkStar(ctx, 34, 52, 3, k1)
  drawSparkStar(ctx, 234, 24, 3.5, k1)

  /* Radiating golden sun */
  const sx = 274
  const sy = 32
  ctx.save()
  glow(ctx, k3, 6)
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.arc(sx, sy, 8.5, 0, Math.PI * 2)
  ctx.stroke()
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + phase * 0.25
    ctx.beginPath()
    ctx.moveTo(sx + Math.cos(a) * 12, sy + Math.sin(a) * 12)
    ctx.lineTo(sx + Math.cos(a) * 16.5, sy + Math.sin(a) * 16.5)
    ctx.stroke()
  }
  ctx.restore()

  /* Smooth glowing sine dune */
  ctx.save()
  glow(ctx, k3, 6)
  ctx.lineWidth = 1.8
  ctx.beginPath()
  for (let x = 14; x <= 306; x += 3) {
    const ph = ((x - 14) / 292) * Math.PI * 2 * freq + phase * 1.2
    const y = 94 + Math.sin(ph) * 11
    if (x === 14) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.stroke()
  ctx.restore()

  /* Hand-crafted smooth Bezier walking Dromedary Camel silhouette */
  const cx = 148 + Math.sin(phase * 0.45) * 32
  const cph = ((cx - 14) / 292) * Math.PI * 2 * freq + phase * 1.2
  const gy = 94 + Math.sin(cph) * 11
  const stride = Math.sin(phase * 5.2) * 5
  const bob = Math.abs(Math.cos(phase * 5.2)) * 2.5

  ctx.save()
  ctx.translate(cx, gy - bob)
  glow(ctx, k3, 6)
  ctx.lineWidth = 2.0
  ctx.fillStyle = '#000000'
  ctx.beginPath()
  /* Back & hump */
  ctx.moveTo(-36, -34)
  ctx.bezierCurveTo(-24, -56, -4, -64, 14, -46)
  /* Sweeping S-neck up to head */
  ctx.bezierCurveTo(22, -38, 30, -34, 34, -48)
  ctx.bezierCurveTo(37, -58, 42, -58, 48, -55)
  /* Snout & jaw */
  ctx.bezierCurveTo(54, -52, 54, -46, 46, -45)
  ctx.bezierCurveTo(40, -45, 38, -26, 26, -22)
  /* Chest & belly */
  ctx.bezierCurveTo(10, -18, -14, -22, -26, -24)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  /* Tail */
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(-35, -34)
  ctx.quadraticCurveTo(-44, -28, -42, -16)
  ctx.stroke()

  /* 4 jointed striding legs */
  const legs: [number, number][] = [
    [-26, stride],
    [-16, -stride],
    [12, -stride],
    [22, stride],
  ]
  legs.forEach(([lx, sw]) => {
    ctx.beginPath()
    ctx.moveTo(lx, -24)
    ctx.lineTo(lx + sw * 0.5, -12)
    ctx.lineTo(lx + sw, 0)
    ctx.lineTo(lx + sw + 3, 0)
    ctx.stroke()
  })
  /* Eye & Ear */
  ctx.beginPath()
  ctx.arc(43, -52, 1.1, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  /* Bottom readout + mini LFO waveform icons */
  ctx.save()
  noGlow(ctx)
  ctx.font = '700 10px ui-monospace, monospace'
  ctx.textAlign = 'center'
  ctx.fillStyle = '#e8f1ff'
  ctx.fillText(
    `LFO / ARP  RATE ${Math.max(1, Math.round(t.lrate / 8))}/16`,
    160,
    127,
  )

  /* 4 tiny waveform icons */
  const icons: [number, string, number][] = [
    [34, k1, 0],
    [68, 'rgba(255,255,255,0.28)', 1],
    [102, 'rgba(255,255,255,0.28)', 2],
    [136, 'rgba(255,255,255,0.28)', 3],
  ]
  icons.forEach(([ix, col, kind]) => {
    ctx.strokeStyle = col
    ctx.lineWidth = 1.5
    ctx.beginPath()
    if (kind === 0) {
      for (let x = 0; x <= 22; x += 2) {
        const y = 144 - Math.sin((x / 22) * Math.PI * 2) * 5.5
        if (x === 0) ctx.moveTo(ix + x, y)
        else ctx.lineTo(ix + x, y)
      }
    } else if (kind === 1) {
      ctx.moveTo(ix, 149)
      ctx.lineTo(ix + 11, 138)
      ctx.lineTo(ix + 22, 149)
    } else if (kind === 2) {
      ctx.moveTo(ix, 149)
      ctx.lineTo(ix, 138)
      ctx.lineTo(ix + 11, 138)
      ctx.lineTo(ix + 11, 149)
      ctx.lineTo(ix + 22, 149)
    } else {
      ctx.moveTo(ix, 149)
      ctx.lineTo(ix + 22, 138)
      ctx.lineTo(ix + 22, 149)
    }
    ctx.stroke()
  })
  ctx.restore()
  drawMiniArc(ctx, 198, 146, 8.5, t.lrate / 127, k1)
  drawMiniArc(ctx, 240, 146, 8.5, Math.abs(t.ldFlt) / 64, k3)
  drawMiniArc(ctx, 282, 146, 8.5, Math.abs(t.ldPit) / 64, k2)
  void k4
}

/* ============================================================
 * 6. TOMBAK & DAF FRAME DRUM (PANEL 7)
 * ============================================================ */
function renderPercSeq(
  ctx: CanvasRenderingContext2D,
  phase: number,
  store: Store,
  cols: Pal4,
): void {
  const [k1, k2, k3, k4] = cols
  const t = store.selectedTrack
  const hit = store.playing && store.playStep % 2 === 0 ? 1 : 0
  const shake = hit ? Math.sin(phase * 40) * 2.5 : 0

  /* LEFT: Hourglass carved Persian Tombak */
  ctx.save()
  ctx.translate(92 + shake, 62)
  glow(ctx, k3, 6)
  ctx.lineWidth = 1.9
  /* Body profile */
  ctx.beginPath()
  ctx.moveTo(-28, -32)
  ctx.bezierCurveTo(-30, -8, -14, 4, -12, 18)
  ctx.bezierCurveTo(-11, 28, -22, 34, -22, 42)
  ctx.ellipse(0, 42, 22, 5.5, 0, Math.PI, 0, true)
  ctx.bezierCurveTo(22, 34, 11, 28, 12, 18)
  ctx.bezierCurveTo(14, 4, 30, -8, 28, -32)
  ctx.stroke()
  /* Skin head ellipse */
  ctx.beginPath()
  ctx.ellipse(0, -32, 28, 7, 0, 0, Math.PI * 2)
  ctx.stroke()
  /* Carved cyan zigzag geometric frieze on upper bowl & waist */
  glow(ctx, k1, 4)
  ctx.lineWidth = 1.2
  ctx.beginPath()
  for (let x = -22; x <= 22; x += 6) {
    ctx.lineTo(x, (x / 6) % 2 === 0 ? -19 : -13)
  }
  ctx.stroke()
  ctx.beginPath()
  for (let x = -14; x <= 14; x += 5) {
    ctx.lineTo(x, (x / 5) % 2 === 0 ? 28 : 34)
  }
  ctx.stroke()
  /* Side cyan sound ripples */
  for (let i = 0; i < 2; i++) {
    const r = 34 + i * 9 + hit * 3
    ctx.globalAlpha = 0.65 - i * 0.25
    ctx.beginPath()
    ctx.arc(0, -10, r, Math.PI * 0.85, Math.PI * 1.15)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(0, -10, r, -Math.PI * 0.15, Math.PI * 0.15)
    ctx.stroke()
  }
  /* Gold lightning strike sparks above skin head */
  ctx.globalAlpha = 1
  glow(ctx, k3, 5)
  ctx.lineWidth = 1.3
  ;[
    [-22, -46],
    [22, -46],
  ].forEach(([sx, sy]) => {
    ctx.beginPath()
    ctx.moveTo(sx, sy + 6)
    ctx.lineTo(sx - 4, sy)
    ctx.lineTo(sx + 2, sy - 2)
    ctx.lineTo(sx - 2, sy - 8)
    ctx.stroke()
  })
  ctx.restore()

  /* RIGHT: 3D Angled Elliptical Daf Frame Drum with Brass Jingles */
  ctx.save()
  ctx.translate(226 - shake, 66)
  ctx.rotate(-0.2)
  glow(ctx, k3, 6)
  ctx.lineWidth = 2.0
  ctx.beginPath()
  ctx.ellipse(0, 0, 32, 38, 0, 0, Math.PI * 2)
  ctx.stroke()
  glow(ctx, k1, 5)
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.ellipse(6, 0, 32, 38, 0, 0, Math.PI * 2)
  ctx.stroke()
  /* Brass jingle rings around wooden rim */
  glow(ctx, k3, 4)
  ctx.lineWidth = 1.3
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 - 0.5
    const jx = Math.cos(a) * 34
    const jy = Math.sin(a) * 40
    ctx.beginPath()
    ctx.arc(jx, jy, 4.2, a - 1.1, a + 1.1)
    ctx.stroke()
  }
  /* Sparks */
  glow(ctx, k3, 5)
  ctx.beginPath()
  ctx.moveTo(32, -28)
  ctx.lineTo(39, -36)
  ctx.lineTo(36, -26)
  ctx.lineTo(44, -32)
  ctx.stroke()
  ctx.restore()

  /* Bottom 16 musical step indicators */
  const playCur = store.playing ? store.playStep % Math.max(1, t.slen) : -1
  for (let i = 0; i < 16; i++) {
    const x = 18 + i * 18.8
    const on = t.isDrum ? (t.dsteps[i]?.on ?? 0) !== 0 : t.steps[i]?.time === 1
    const isNow = playCur % 16 === i && playCur >= 0
    const col = isNow
      ? k3
      : on
        ? i % 4 === 0
          ? k3
          : k1
        : 'rgba(255,255,255,0.18)'
    ctx.save()
    glow(ctx, col, isNow || on ? 5 : 0)
    ctx.beginPath()
    ctx.arc(x, 142, isNow ? 5.2 : on ? 4.4 : 3.2, 0, Math.PI * 2)
    ctx.fill()
    /* Tiny eighth-note stem above active steps */
    if (on || isNow) {
      ctx.lineWidth = 1.15
      ctx.beginPath()
      ctx.moveTo(x + 2, 132)
      ctx.lineTo(x + 2, 121)
      ctx.lineTo(x + 6, 124)
      ctx.stroke()
    }
    ctx.restore()
  }
  void k2
  void k4
}

/* ============================================================
 * 7. ISFAHAN NAQSH-E JAHAN SKYLINE (GLOBAL / SAVE)
 * ============================================================ */
function renderSkyline(
  ctx: CanvasRenderingContext2D,
  phase: number,
  store: Store,
  cols: Pal4,
): void {
  const [k1, k2, k3, k4] = cols
  const by = 114

  /* Sky 8-pointed Shamseh starburst fireworks */
  drawShamsehBurst(ctx, 44, 42, 12, k4, phase)
  drawShamsehBurst(ctx, 182, 24, 15, k3, -phase)
  drawShamsehBurst(ctx, 276, 38, 10, k1, phase * 1.2)
  drawSparkStar(ctx, 28, 18, 4, k3)
  drawSparkStar(ctx, 240, 16, 4.5, k3)

  ctx.save()
  ctx.lineWidth = 1.45
  /* Left & right gold Persian arched bazaar arcades */
  glow(ctx, k3, 4)
  for (let i = 0; i < 3; i++) {
    const ax = 12 + i * 24
    ctx.strokeRect(ax, by - 28, 22, 28)
    ctx.beginPath()
    ctx.moveTo(ax + 4, by)
    ctx.lineTo(ax + 4, by - 14)
    ctx.quadraticCurveTo(ax + 11, by - 23, ax + 18, by - 14)
    ctx.lineTo(ax + 18, by)
    ctx.stroke()
  }
  for (let i = 0; i < 2; i++) {
    const ax = 148 + i * 24
    ctx.strokeRect(ax, by - 28, 22, 28)
    ctx.beginPath()
    ctx.moveTo(ax + 4, by)
    ctx.lineTo(ax + 4, by - 14)
    ctx.quadraticCurveTo(ax + 11, by - 23, ax + 18, by - 14)
    ctx.lineTo(ax + 18, by)
    ctx.stroke()
  }

  /* Central tall pointed Iwan portal (cyan) */
  glow(ctx, k1, 6)
  ctx.lineWidth = 1.7
  ctx.fillStyle = '#000000'
  ctx.fillRect(84, 52, 64, by - 52)
  ctx.strokeRect(84, 52, 64, by - 52)
  ctx.beginPath()
  ctx.moveTo(96, by)
  ctx.lineTo(96, 82)
  ctx.quadraticCurveTo(106, 66, 116, 60)
  ctx.quadraticCurveTo(126, 66, 136, 82)
  ctx.lineTo(136, by)
  ctx.stroke()

  /* Twin slender cyan minarets with balconies & gold finials */
  ;[84, 140].forEach((mx) => {
    ctx.fillStyle = '#000000'
    ctx.fillRect(mx, 28, 9, by - 28)
    ctx.strokeRect(mx, 28, 9, by - 28)
    glow(ctx, k3, 4)
    ctx.strokeRect(mx - 3, 25, 15, 5)
    ctx.beginPath()
    ctx.moveTo(mx + 4.5, 25)
    ctx.lineTo(mx + 4.5, 16)
    ctx.stroke()
    glow(ctx, k1, 5)
  })

  /* Onion-shaped emerald Mosque Dome (right) */
  glow(ctx, k4, 6)
  ctx.lineWidth = 1.7
  ctx.fillStyle = '#000000'
  ctx.beginPath()
  ctx.moveTo(198, by - 28)
  ctx.bezierCurveTo(190, by - 56, 212, by - 78, 228, by - 88)
  ctx.bezierCurveTo(244, by - 78, 266, by - 56, 258, by - 28)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.strokeRect(198, by - 28, 60, 28)
  /* Gold spire */
  glow(ctx, k3, 4)
  ctx.beginPath()
  ctx.moveTo(228, by - 88)
  ctx.lineTo(228, by - 102)
  ctx.stroke()
  /* Glowing arched windows */
  ;[210, 224, 238].forEach((wx, idx) => {
    glow(ctx, idx === 1 ? k3 : k1, 4)
    ctx.fillRect(wx, by - 16, 7, 10)
  })
  /* Baseline */
  glow(ctx, k3, 5)
  ctx.beginPath()
  ctx.moveTo(8, by)
  ctx.lineTo(312, by)
  ctx.stroke()
  ctx.restore()

  ctx.save()
  noGlow(ctx)
  ctx.font = '700 10.5px ui-monospace, monospace'
  ctx.textAlign = 'center'
  ctx.fillStyle = '#e8f1ff'
  ctx.fillText(
    `BPM ${store.project.globals.bpm}  ·  ${store.project.name.toUpperCase()}`,
    160,
    134,
  )
  ctx.restore()
  void k2
}

/* ============================================================
 * 8. SCALE / MAQAM CURVE WITH SHAHID & SHAMSEH
 * ============================================================ */
function renderScale(
  ctx: CanvasRenderingContext2D,
  phase: number,
  store: Store,
  cols: Pal4,
): void {
  const [k1, k2, k3, k4] = cols
  const t = store.selectedTrack
  const degs = scaleDegrees(t.scale, t.root, t.tmode)
  const padX = 28
  const midY = 82

  drawShamsehBurst(ctx, 294, 22, 11, k3, phase)
  ctx.save()
  noGlow(ctx)
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'
  ctx.setLineDash([3, 3])
  ctx.beginPath()
  ctx.moveTo(padX, midY)
  ctx.lineTo(VW - padX, midY)
  ctx.stroke()
  ctx.setLineDash([])

  glow(ctx, k1, 6)
  ctx.lineWidth = 2.2
  ctx.beginPath()
  degs.forEach((d, idx) => {
    const x = padX + (idx / Math.max(1, degs.length - 1)) * (VW - padX * 2)
    const y = midY - (d.cents / 70) * 34
    if (idx === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  })
  ctx.stroke()

  ctx.font = '700 10px ui-monospace, monospace'
  ctx.textAlign = 'center'
  degs.forEach((d, idx) => {
    const x = padX + (idx / Math.max(1, degs.length - 1)) * (VW - padX * 2)
    const y = midY - (d.cents / 70) * 34
    if (d.isShahid) {
      glow(ctx, k3, 4)
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(x, 22)
      ctx.lineTo(x, 128)
      ctx.stroke()
      noGlow(ctx)
      ctx.fillStyle = k3
      ctx.fillText('SHĀHID', x, 18)
    }
    glow(ctx, d.isShahid ? k3 : d.cents < 0 ? k2 : k1, 6)
    ctx.beginPath()
    ctx.arc(x, y, d.isShahid ? 5 : 3.8, 0, Math.PI * 2)
    ctx.fill()
    noGlow(ctx)
    ctx.fillStyle = '#e8f1ff'
    ctx.fillText(d.noteName, x, 146)
    if (d.cents !== 0) {
      ctx.fillStyle = d.cents < 0 ? k2 : k4
      ctx.fillText(
        `${d.cents > 0 ? '+' : ''}${d.cents}¢`,
        x,
        y + (d.cents < 0 ? 15 : -9),
      )
    }
  })
  const sc = MAQAM_SCALES[t.scale] || MAQAM_SCALES[0]
  ctx.textAlign = 'left'
  ctx.fillStyle = k1
  ctx.fillText(sc.name, 14, 18)
  ctx.restore()
}

/* ============================================================
 * 9. 8-TRACK MIXER + OP-1 SIGNAL FLOW
 * ============================================================ */
function renderTracks(
  ctx: CanvasRenderingContext2D,
  store: Store,
  cols: Pal4,
): void {
  const [k1, , k3, k4] = cols
  const nodes = ['OSC', 'FLT', 'FX', 'DRV', 'OUT']
  ctx.save()
  ctx.font = '700 9px ui-monospace, monospace'
  ctx.textAlign = 'center'
  nodes.forEach((lbl, i) => {
    const nx = 18 + i * 62
    glow(ctx, cols[i % 4], 4)
    ctx.lineWidth = 1.4
    ctx.strokeRect(nx, 12, 38, 18)
    noGlow(ctx)
    ctx.fillStyle = '#e8f1ff'
    ctx.fillText(lbl, nx + 19, 24)
    if (i < 4) {
      glow(ctx, k3, 3)
      ctx.beginPath()
      ctx.moveTo(nx + 38, 21)
      ctx.lineTo(nx + 62, 21)
      ctx.stroke()
    }
  })
  const gap = 8
  const bw = (284 - gap * 7) / 8
  store.project.tracks.forEach((tr, idx) => {
    const x = 18 + idx * (bw + gap)
    const bh = Math.max(4, (tr.level / 127) * 86)
    const col = tr.mute
      ? 'rgba(255,255,255,0.12)'
      : idx === store.project.selectedTrack
        ? k1
        : k4
    glow(ctx, col, tr.mute ? 0 : 4)
    ctx.fillStyle = col
    ctx.fillRect(x, 134 - bh, bw, bh)
    noGlow(ctx)
    ctx.fillStyle = idx === store.project.selectedTrack ? k3 : '#9bb0d0'
    ctx.fillText(`T${idx + 1}`, x + bw / 2, 149)
  })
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
  ctx.save()
  ctx.fillStyle = '#000000'
  ctx.fillRect(0, 0, w, h)

  /* Aspect-preserving virtual 320×156 viewport centered cleanly */
  const scale = Math.min(w / VW, h / VH)
  const ox = (w - VW * scale) * 0.5
  const oy = (h - VH * scale) * 0.5
  ctx.translate(ox, oy)
  ctx.scale(scale, scale)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  drawGridBg(ctx)

  switch (scene) {
    case 'fx':
      renderPeacockFx(ctx, phase, store, cols)
      break
    case 'dome':
      renderDomeEq(ctx, phase, store, cols)
      break
    case 'inst':
      renderInstrument(ctx, phase, store, cols)
      break
    case 'adsr':
      renderAdsr(ctx, store, cols)
      break
    case 'lfo':
      renderCamelLfo(ctx, phase, store, cols)
      break
    case 'steps':
      renderPercSeq(ctx, phase, store, cols)
      break
    case 'sky':
      renderSkyline(ctx, phase, store, cols)
      break
    case 'scale':
      renderScale(ctx, phase, store, cols)
      break
    default:
      renderTracks(ctx, store, cols)
      break
  }
  ctx.restore()
  void dpr
}
