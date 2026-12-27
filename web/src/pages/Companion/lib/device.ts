/* SPDX-License-Identifier: GPL-3.0-only */
/**
 * USB-C OTG Web MIDI & Demo Mode bridge for PersianBox Companion Studio.
 * Wraps web/src/pages/Editor/lib/proto.ts with graceful fallback between
 * PersianBox 1.0.2 and 1.0.3 (ED_INFLECT / ED_LOCK_SLIDE).
 */
import {
  buildSlot,
  CMD,
  fm1Ports,
  Link,
  LIVE,
  makeMockDevice,
  normalize,
  parse,
  req,
  reqInflect,
  reqLockSetSlide,
  reqLockSlide,
  reqTape,
  resample,
  SMP,
} from '../../Editor/lib/proto'

import type {
  CompanionProject,
  ConnectionMode,
  DeviceInfo,
  ProgressState,
  UserSampleSlot,
} from './types'
import { G, NSTEP, NTRK, P } from './types'

type MidiPort = {
  name?: string | null
  state?: string
  onmidimessage: ((ev: { data: Uint8Array | number[] }) => void) | null
  send?: (data: number[] | Uint8Array) => void
}

type RawInfo = {
  fw?: string
  proto?: number
  pcount?: number
  gcount?: number
  ntracks?: number
}

type RawDump = {
  engine?: number
  g?: number[]
  p?: number[]
}

const CHUNK_BYTES = 168 /* divisible by 7 for compact pack7 SysEx frames */

function versionAtLeast103(fw: string): boolean {
  const m = fw.match(/(\d+)\.(\d+)\.(\d+)/)
  if (!m) return false
  const major = Number(m[1])
  const minor = Number(m[2])
  const patch = Number(m[3])
  if (major !== 1) return major > 1
  if (minor !== 0) return minor > 0
  return patch >= 3
}

export class CompanionDevice {
  private link: Link | null = null
  private inputPort: MidiPort | null = null
  private outputPort: MidiPort | null = null
  private mode: ConnectionMode = 'offline'
  private info: DeviceInfo = {
    mode: 'offline',
    name: 'Offline Preview',
    fwVersion: '—',
    proto: 0,
    hasPbox103: false,
  }
  private rawInfo: RawInfo = { pcount: 72, gcount: 59, ntracks: 8, proto: 14 }
  private onPushCb: ((cmd: number, args: number[]) => void) | null = null

  public setPushHandler(
    cb: ((cmd: number, args: number[]) => void) | null,
  ): void {
    this.onPushCb = cb
  }

  public getInfo(): DeviceInfo {
    return this.info
  }

  public isConnected(): boolean {
    return this.link !== null && this.mode !== 'offline'
  }

  public disconnect(): void {
    if (this.inputPort) this.inputPort.onmidimessage = null
    if (this.link) {
      this.link.close()
      this.link = null
    }
    this.inputPort = null
    this.outputPort = null
    this.mode = 'offline'
    this.info = {
      mode: 'offline',
      name: 'Offline Preview',
      fwVersion: '—',
      proto: 0,
      hasPbox103: false,
    }
  }

  public async connect(mode: 'usb' | 'mock'): Promise<DeviceInfo> {
    this.disconnect()
    let access: {
      inputs: { values(): Iterable<MidiPort> }
      outputs: { values(): Iterable<MidiPort> }
    }
    if (mode === 'mock') {
      access = makeMockDevice() as unknown as typeof access
    } else {
      if (typeof navigator === 'undefined' || !navigator.requestMIDIAccess) {
        throw new Error(
          'Web MIDI is not available. Use Chrome on Android/Desktop with USB-C OTG.',
        )
      }
      access = (await navigator.requestMIDIAccess({
        sysex: true,
      })) as unknown as typeof access
    }

    const pairs = fm1Ports(access)
    if (pairs.length === 0) {
      throw new Error(
        'No PersianBox / FM-1 MIDI port found. Check USB-C OTG cable and power.',
      )
    }

    let lastErr: unknown = null
    for (const pair of pairs) {
      const inp = pair.input
      const out = pair.output
      const link = new Link(
        (bytes) => {
          out.send?.(bytes)
        },
        {
          timeout: mode === 'mock' ? 500 : 750,
          onPush: (f) => {
            this.onPushCb?.(f.cmd, f.a)
          },
        },
      )
      inp.onmidimessage = (ev): void => {
        if (ev?.data) link.receive(ev.data)
      }
      try {
        const raw = await link.request(req.info(), { retries: 2 })
        const parsed = parse[CMD.INFO](raw) as unknown as RawInfo
        const fwStr = String(
          parsed.fw || (mode === 'mock' ? 'PERSIANBOX 1.0.3' : ''),
        )
        let has103 = versionAtLeast103(fwStr) || mode === 'mock'
        if (!has103 && parsed.proto && parsed.proto >= 14) {
          try {
            await link.request(reqLockSlide(0, 0, P.TFLT), {
              quiet: true,
              timeout: 220,
              retries: 0,
            })
            has103 = true
          } catch {
            has103 = false
          }
        }
        this.link = link
        this.inputPort = inp
        this.outputPort = out
        this.mode = mode
        this.rawInfo = {
          pcount: parsed.pcount ?? 72,
          gcount: parsed.gcount ?? 59,
          ntracks: parsed.ntracks ?? NTRK,
          proto: parsed.proto ?? 0,
        }
        this.info = {
          mode,
          name: mode === 'mock' ? 'Demo FM-1' : inp.name || 'PersianBox FM-1',
          fwVersion: fwStr || `proto v${parsed.proto ?? 0}`,
          proto: parsed.proto ?? 0,
          hasPbox103: has103,
        }
        /* Enable live hardware push updates when supported */
        try {
          await link.request(req.watch(1), { quiet: true, retries: 0 })
        } catch {
          /* ignore if firmware ignores watch */
        }
        return this.info
      } catch (err) {
        lastErr = err
        inp.onmidimessage = null
        link.close()
      }
    }
    throw lastErr instanceof Error
      ? lastErr
      : new Error('FM-1 did not respond to PersianBox INFO handshake.')
  }

  public async pullSampleSlots(): Promise<UserSampleSlot[]> {
    const link = this.link
    if (!link) return []
    const raw = await link.request(req.smpInfo(), { quiet: true })
    const info = parse[CMD.SMP_INFO](raw)
    const maxBytes = (info.slotKiB || 80) * 1024 - SMP.DATA_OFF
    return info.slots.slice(0, 4).map((s, idx) => ({
      slot: idx,
      name: s.name || `USR${idx + 1}`,
      zones: s.zones || 0,
      kib: s.kib || 0,
      usedBytes: (s.kib || 0) * 1024,
      maxBytes: Math.max(1024, maxBytes),
    }))
  }

  public async pullFromDevice(
    baseProj: CompanionProject,
    onProgress?: (p: ProgressState) => void,
  ): Promise<CompanionProject> {
    const link = this.link
    if (!link) throw new Error('Not connected to FM-1')
    const proj = structuredClone(baseProj)
    const pInfo = {
      pcount: this.rawInfo.pcount ?? 72,
      gcount: this.rawInfo.gcount ?? 59,
      ntracks: this.rawInfo.ntracks ?? NTRK,
    }

    onProgress?.({ label: 'Reading globals...', pct: 8 })
    const dumpRaw = await link.request(req.dump())
    const dump = parse[CMD.DUMP](dumpRaw, pInfo) as unknown as RawDump
    if (dump.g) {
      proj.globals.bpm = dump.g[G.BPM] ?? proj.globals.bpm
      proj.globals.swing = dump.g[G.SWING] ?? proj.globals.swing
      proj.globals.hkey = dump.g[G.HKEY] ?? proj.globals.hkey
      proj.globals.hscl = dump.g[G.HSCL] ?? proj.globals.hscl
      proj.globals.dtime = dump.g[G.DTIME] ?? proj.globals.dtime
      proj.globals.dfdbk = dump.g[G.DFDBK] ?? proj.globals.dfdbk
      proj.globals.dcolor = dump.g[G.DCOLOR] ?? proj.globals.dcolor
      proj.globals.dmix = dump.g[G.DMIX] ?? proj.globals.dmix
      proj.globals.rsize = dump.g[G.RSIZE] ?? proj.globals.rsize
      proj.globals.rdamp = dump.g[G.RDAMP] ?? proj.globals.rdamp
      proj.globals.crate = dump.g[G.CRATE] ?? proj.globals.crate
      proj.globals.cdepth = dump.g[G.CDEPTH] ?? proj.globals.cdepth
      proj.globals.dust = dump.g[G.DUST] ?? proj.globals.dust
      proj.globals.duck = dump.g[G.DUCK] ?? proj.globals.duck
      proj.globals.filt = dump.g[G.FILT] ?? proj.globals.filt
      proj.globals.sync = dump.g[G.SYNC] ?? proj.globals.sync
      proj.globals.clkOut = (dump.g[G.CLKOUT] ?? 0) !== 0
      proj.globals.bendRange = dump.g[G.BEND] ?? proj.globals.bendRange
      proj.globals.fxCh = dump.g[G.FXCH] ?? proj.globals.fxCh
      proj.globals.drMap = dump.g[G.DRMAP] ?? proj.globals.drMap
      proj.globals.patQ = dump.g[G.PATQ] ?? proj.globals.patQ
    }

    for (let tr = 0; tr < NTRK; tr++) {
      onProgress?.({
        label: `Reading track T${tr + 1}...`,
        pct: Math.round(14 + (tr / NTRK) * 80),
      })
      const target = proj.tracks[tr]
      try {
        const tdRaw = await link.request(req.trackDump(tr), { quiet: true })
        const td = parse[CMD.TRACK_DUMP](tdRaw, pInfo) as unknown as {
          engine?: number
          p?: number[]
        }
        if (td.engine !== undefined) target.engine = td.engine
        if (td.p) {
          target.level = td.p[P.LEVEL] ?? target.level
          target.pan = td.p[P.PAN] ?? target.pan
          target.mute = (td.p[P.MUTE] ?? 0) !== 0
          target.atk = td.p[P.ATK] ?? target.atk
          target.dec = td.p[P.DEC] ?? target.dec
          target.sus = td.p[P.SUS] ?? target.sus
          target.rel = td.p[P.REL] ?? target.rel
          target.rev = td.p[P.REV] ?? target.rev
          target.dly = td.p[P.DLY] ?? target.dly
          target.chor = td.p[P.CHOR] ?? target.chor
          target.dist = td.p[P.DIST] ?? target.dist
          target.tflt = td.p[P.TFLT] ?? target.tflt
          target.root = td.p[P.ROOT] ?? target.root
          target.scale = td.p[P.SCALE] ?? target.scale
          target.tmode = ((td.p[P.TMODE] ?? 0) % 3) as 0 | 1 | 2
          target.quant = td.p[P.QUANT] ?? target.quant
          target.chord = td.p[P.CHORD] ?? target.chord
          target.slen = Math.max(
            1,
            Math.min(NSTEP, td.p[P.SLEN] ?? target.slen),
          )
          target.sdiv = td.p[P.SDIV] ?? target.sdiv
          target.swing = td.p[P.SSWING] ?? target.swing
          target.sgate = td.p[P.SGATE] ?? target.sgate
          target.glide = td.p[P.GLIDE] ?? target.glide
          target.lrate = td.p[P.LRATE] ?? target.lrate
          target.ldFlt = td.p[P.LD_FLT] ?? target.ldFlt
          target.ldPit = td.p[P.LD_PIT] ?? target.ldPit
          target.e = [0, 1, 2, 3, 4, 5, 6, 7].map(
            (i) => td.p?.[P.E0 + i] ?? target.e[i],
          )
        }
      } catch {
        /* track dump unavailable on older firmware */
      }

      /* Read locks, micro-timing, and fill conditions */
      try {
        const lkRaw = await link.request(req.lockGet(tr), { quiet: true })
        const lk = parse[CMD.LOCK_GET](lkRaw) as {
          locks: { step: number; param: number; value: number }[]
        }
        const nextLocks = []
        for (const l of lk.locks) {
          let slide = false
          if (this.info.hasPbox103) {
            try {
              const slRaw = await link.request(
                reqLockSlide(tr, l.step, l.param),
                { quiet: true, retries: 0 },
              )
              const slParsed = parse[CMD.LOCK_SLIDE](slRaw) as {
                slide: boolean
              }
              slide = slParsed.slide
            } catch {
              slide = false
            }
          }
          nextLocks.push({
            step: l.step,
            param: l.param,
            value: l.value,
            slide,
          })
        }
        target.locks = nextLocks
      } catch {
        /* ignore if unsupported */
      }
      try {
        const mRaw = await link.request(req.microGet(tr), { quiet: true })
        const m = parse[CMD.MICRO_GET](mRaw) as { micro: number[] }
        if (m.micro.length) {
          target.micro = Array.from(
            { length: NSTEP },
            (_, i) => m.micro[i] ?? 0,
          )
        }
      } catch {
        /* ignore */
      }
      try {
        const fRaw = await link.request(req.fillGet(tr), { quiet: true })
        const f = parse[CMD.FILL_GET](fRaw) as { fill: number[] }
        if (f.fill.length) {
          target.fill = Array.from({ length: NSTEP }, (_, i) => {
            const byte = f.fill[i >> 2] ?? 0
            return ((byte >> ((i & 3) * 2)) & 3) % 3
          })
        }
      } catch {
        /* ignore */
      }
    }

    proj.updatedAt = Date.now()
    onProgress?.(null)
    return proj
  }

  public async pushToDevice(
    proj: CompanionProject,
    onProgress?: (p: ProgressState) => void,
  ): Promise<void> {
    const link = this.link
    if (!link) throw new Error('Not connected to FM-1')

    onProgress?.({ label: 'Pushing globals...', pct: 6 })
    const gPairs: [number, number][] = [
      [G.BPM, proj.globals.bpm],
      [G.SWING, proj.globals.swing],
      [G.HKEY, proj.globals.hkey],
      [G.HSCL, proj.globals.hscl],
      [G.DTIME, proj.globals.dtime],
      [G.DFDBK, proj.globals.dfdbk],
      [G.DCOLOR, proj.globals.dcolor],
      [G.DMIX, proj.globals.dmix],
      [G.RSIZE, proj.globals.rsize],
      [G.RDAMP, proj.globals.rdamp],
      [G.CRATE, proj.globals.crate],
      [G.CDEPTH, proj.globals.cdepth],
      [G.DUST, proj.globals.dust],
      [G.DUCK, proj.globals.duck],
      [G.FILT, proj.globals.filt],
      [G.SYNC, proj.globals.sync],
      [G.CLKOUT, proj.globals.clkOut ? 1 : 0],
      [G.BEND, proj.globals.bendRange],
      [G.FXCH, proj.globals.fxCh],
      [G.DRMAP, proj.globals.drMap],
      [G.PATQ, proj.globals.patQ],
    ]
    for (const [id, val] of gPairs) {
      await link.request(req.set(1, id, Math.round(val)), { quiet: true })
    }

    for (let tr = 0; tr < NTRK; tr++) {
      const t = proj.tracks[tr]
      onProgress?.({
        label: `Pushing T${tr + 1} (${t.name})...`,
        pct: Math.round(12 + (tr / NTRK) * 82),
      })
      const pPairs: [number, number][] = [
        [P.LEVEL, t.level],
        [P.PAN, t.pan],
        [P.MUTE, t.mute ? 1 : 0],
        [P.ATK, t.atk],
        [P.DEC, t.dec],
        [P.SUS, t.sus],
        [P.REL, t.rel],
        [P.REV, t.rev],
        [P.DLY, t.dly],
        [P.CHOR, t.chor],
        [P.DIST, t.dist],
        [P.TFLT, t.tflt],
        [P.ROOT, t.root],
        [P.SCALE, t.scale],
        [P.TMODE, t.tmode],
        [P.QUANT, t.quant],
        [P.CHORD, t.chord],
        [P.SLEN, t.slen],
        [P.SDIV, t.sdiv],
        [P.SSWING, t.swing],
        [P.SGATE, t.sgate],
        [P.GLIDE, t.glide],
        [P.LRATE, t.lrate],
        [P.LD_FLT, t.ldFlt],
        [P.LD_PIT, t.ldPit],
      ]
      for (const [id, val] of pPairs) {
        await link.request(req.trackParam(tr, id, Math.round(val)), {
          quiet: true,
        })
      }

      /* Push steps on selected length */
      if (t.isDrum) {
        await link.request(req.track(tr), { quiet: true })
        for (let s = 0; s < Math.min(NSTEP, t.slen); s++) {
          await link.request(req.drumStep(s, t.dsteps[s]), { quiet: true })
        }
      } else {
        for (let s = 0; s < Math.min(NSTEP, t.slen); s++) {
          const st = t.steps[s]
          await link.request(
            req.trackStep(tr, s, {
              n: st.time === 1 ? st.notes.length : 0,
              notes: [0, 1, 2, 3].map((k) => st.notes[k] ?? 0),
              time: st.time,
              flags: st.flags,
              vel: st.vel,
              lvl: st.lvl,
              rat: st.rat,
            }),
            { quiet: true },
          )
        }
      }

      /* Push parameter locks (with 6th slide byte when firmware is 1.0.3+) */
      for (const lk of t.locks.slice(0, 32)) {
        await link.request(
          reqLockSetSlide(
            tr,
            lk.step,
            lk.param,
            lk.value,
            this.info.hasPbox103 ? lk.slide : undefined,
          ),
          { quiet: true },
        )
      }
      if (this.info.hasPbox103) {
        await link.request(reqInflect(tr, t.inflect, t.dem ? 1 : 0), {
          quiet: true,
        })
      }
    }
    onProgress?.(null)
  }

  public async sendParam(
    track: number,
    param: number,
    value: number,
  ): Promise<void> {
    if (!this.link) return
    await this.link.request(req.trackParam(track, param, Math.round(value)), {
      key: `tp-${track}-${param}`,
      quiet: true,
    })
  }

  public async sendGlobal(param: number, value: number): Promise<void> {
    if (!this.link) return
    await this.link.request(req.set(1, param, Math.round(value)), {
      key: `g-${param}`,
      quiet: true,
    })
  }

  public async sendInflect(
    track: number,
    cents: number,
    dem?: boolean,
  ): Promise<void> {
    if (!this.link || !this.info.hasPbox103) return
    const demMode: 0 | 1 | 2 = dem === undefined ? 2 : dem ? 1 : 0
    await this.link.request(reqInflect(track, cents, demMode), {
      key: `inf-${track}`,
      quiet: true,
    })
  }

  public async sendLiveFx(fxIdx: number, down: boolean): Promise<void> {
    if (!this.link) return
    await this.link.request(req.live(LIVE.FX, fxIdx, down ? 1 : 0), {
      key: `fx-${fxIdx}`,
      quiet: true,
    })
  }

  public async sendProjectOp(op: 0 | 1, slot: number): Promise<void> {
    if (!this.link) throw new Error('Not connected to FM-1')
    await this.link.request(req.project(op, slot), { timeout: 2500 })
  }

  public async eraseSampleSlot(slot: number): Promise<void> {
    if (!this.link) throw new Error('Not connected to FM-1')
    await this.link.request(req.smpErase(slot), { timeout: 2500 })
  }

  public async uploadSampleSlot(
    slot: number,
    name: string,
    pcmMono: Float32Array,
    sampleRate: number,
    opts: { root: number; loop: boolean; normalizeAudio: boolean },
    onProgress?: (p: ProgressState) => void,
  ): Promise<{ bytes: number; zones: number }> {
    const link = this.link
    if (!link) throw new Error('Not connected to FM-1')
    onProgress?.({ label: 'Encoding ADPCM...', pct: 10 })
    const pcm16 = new Int16Array(pcmMono.length)
    for (let i = 0; i < pcmMono.length; i++) {
      pcm16[i] = Math.max(
        -32768,
        Math.min(32767, Math.round(pcmMono[i] * 32767)),
      )
    }
    const resampled = resample(pcm16, sampleRate, SMP.RATE)
    const processed = opts.normalizeAudio ? normalize(resampled) : resampled
    const maxSamples = SMP.MAX_DATA * 2
    const trimmed = Int16Array.from(
      processed.length > maxSamples
        ? processed.slice(0, maxSamples)
        : processed,
    )
    const built = buildSlot(
      name.slice(0, 12).toUpperCase() || `USR${slot + 1}`,
      [
        {
          s: trimmed,
          root: opts.root,
          lo: 0,
          hi: 127,
          loop: opts.loop ? 2 : 0,
        },
      ],
    )
    const data = built.data
    await link.request(req.smpBegin(slot), { timeout: 3000 })
    for (let off = 0; off < data.length; off += CHUNK_BYTES) {
      const slice = data.subarray(off, Math.min(data.length, off + CHUNK_BYTES))
      await link.request(req.smpWrite(slot, off, slice), { timeout: 3000 })
      const pct = Math.round(15 + (off / Math.max(1, data.length)) * 75)
      onProgress?.({ label: `Uploading USR${slot + 1}... ${pct}%`, pct })
    }
    onProgress?.({ label: `Committing USR${slot + 1}...`, pct: 95 })
    await link.request(req.smpEnd(slot, built.hdr), { timeout: 5000 })
    onProgress?.(null)
    return { bytes: data.length, zones: 1 }
  }

  public async sendTapeOp(op: number, val = 0): Promise<Fm1TapeStatus> {
    if (!this.link) throw new Error('Not connected to FM-1')
    const raw = await this.link.request(reqTape(op, val), { timeout: 2500 })
    const p = parse[CMD.TAPE](raw) as Fm1TapeStatus
    return {
      play: Boolean(p.play),
      mute: p.mute ?? 0,
      half: Boolean(p.half),
      rev: Boolean(p.rev),
      lofi: Boolean(p.lofi),
      has: p.has ?? 0,
      isTape: p.isTape ?? 0,
      sel: p.sel ?? 0,
    }
  }
}

export interface Fm1TapeStatus {
  play: boolean
  mute: number
  half: boolean
  rev: boolean
  lofi: boolean
  has: number
  isTape: number
  sel: number
}

export const companionDevice = new CompanionDevice()
