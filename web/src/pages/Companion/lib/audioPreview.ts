/* SPDX-License-Identifier: GPL-3.0-only */
/**
 * Offline WebAudio microtonal preview synth + drum synth + step sequencer clock.
 * Lets users compose & audition all 76 Persian/Ottoman/Arabic scales, automation
 * curves, and sample trims on Android/desktop even when no FM-1 is plugged in.
 */
import { midiToHz, scaleCentsAt } from './scales'
import type { CompanionProject, TrackState } from './types'

class AudioPreviewEngine {
  private ctx: AudioContext | null = null
  private masterGain: GainNode | null = null
  private streamDest: MediaStreamAudioDestinationNode | null = null
  private timer: number | null = null
  private stepIdx = 0
  private onStep: ((step: number) => void) | null = null
  private projRef: (() => CompanionProject) | null = null
  private demNodes = new Map<
    number,
    { osc1: OscillatorNode; osc2: OscillatorNode; gain: GainNode }
  >()

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext
      if (!AC) return null
      this.ctx = new AC()
      this.masterGain = this.ctx.createGain()
      this.masterGain.gain.value = 1
      this.masterGain.connect(this.ctx.destination)
      if (typeof this.ctx.createMediaStreamDestination === 'function') {
        this.streamDest = this.ctx.createMediaStreamDestination()
        this.masterGain.connect(this.streamDest)
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume()
    }
    return this.ctx
  }

  public getAudioContext(): AudioContext | null {
    return this.ensureCtx()
  }

  public getMasterStream(): MediaStream | null {
    this.ensureCtx()
    return this.streamDest?.stream ?? null
  }

  private getOutNode(): AudioNode | null {
    const ctx = this.ensureCtx()
    if (!ctx) return null
    return this.masterGain ?? ctx.destination
  }

  public playNote(
    midi: number,
    track: TrackState,
    durationSec = 0.28,
    vel = 96,
    filterOverride?: number,
  ): void {
    const ctx = this.ensureCtx()
    const out = this.getOutNode()
    if (!ctx || !out) return
    const now = ctx.currentTime
    const cents =
      scaleCentsAt(track.scale, track.root, midi, track.tmode) + track.inflect
    const freq = midiToHz(midi, cents)

    const osc = ctx.createOscillator()
    const filter = ctx.createBiquadFilter()
    const gain = ctx.createGain()

    /* Subtle timbral flavor per engine */
    if (track.engine === 4 || track.engine === 10) {
      osc.type =
        track.name.includes('NEY') || track.name.includes('KAMAN')
          ? 'triangle'
          : 'sawtooth'
    } else if (track.engine === 9) {
      osc.type = 'triangle'
    } else {
      osc.type = 'sawtooth'
    }
    osc.frequency.setValueAtTime(freq, now)

    const tflt = filterOverride ?? track.tflt
    const cutoff =
      tflt < 0 ? 300 + ((64 + tflt) / 64) * 3200 : 2800 + (tflt / 63) * 5200
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(Math.max(120, Math.min(12000, cutoff)), now)
    filter.Q.value = 1.6

    const peak = Math.max(
      0.02,
      Math.min(0.28, (vel / 127) * (track.level / 127) * 0.22),
    )
    const atk = Math.max(0.005, (track.atk / 127) * 0.14)
    const rel = Math.max(0.04, (track.rel / 127) * 0.32)

    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(peak, now + atk)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec + rel)

    osc.connect(filter)
    filter.connect(gain)
    gain.connect(out)
    osc.start(now)
    osc.stop(now + durationSec + rel + 0.04)
  }

  public playDrum(lane: number, lvl = 2, trackLevel = 96): void {
    const ctx = this.ensureCtx()
    const out = this.getOutNode()
    if (!ctx || !out) return
    const now = ctx.currentTime
    const amp = ([0.06, 0.11, 0.18, 0.25][lvl & 3] || 0.15) * (trackLevel / 127)
    if (lane === 0 || lane === 6) {
      /* Tombak / Dum */
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(145, now)
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.14)
      gain.gain.setValueAtTime(amp, now)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.19)
      osc.connect(gain).connect(out)
      osc.start(now)
      osc.stop(now + 0.22)
    } else {
      /* Bak / Tak / Ka / Riq noise burst */
      const len = Math.floor(ctx.sampleRate * (lane === 2 ? 0.09 : 0.045))
      const buf = ctx.createBuffer(1, len, ctx.sampleRate)
      const ch = buf.getChannelData(0)
      for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1
      const src = ctx.createBufferSource()
      src.buffer = buf
      const flt = ctx.createBiquadFilter()
      flt.type = 'bandpass'
      flt.frequency.value = lane === 1 ? 1400 : lane === 2 ? 4200 : 2600
      flt.Q.value = lane === 1 ? 1.8 : 2.8
      const gain = ctx.createGain()
      gain.gain.setValueAtTime(amp * 0.7, now)
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        now + (lane === 2 ? 0.08 : 0.04),
      )
      src.connect(flt).connect(gain).connect(out)
      src.start(now)
    }
  }

  public setDemDrone(track: TrackState, on: boolean): void {
    const existing = this.demNodes.get(track.id)
    if (!on) {
      if (existing && this.ctx) {
        existing.gain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08)
        setTimeout(() => {
          try {
            existing.osc1.stop()
            existing.osc2.stop()
          } catch {
            /* ignore */
          }
        }, 350)
      }
      this.demNodes.delete(track.id)
      return
    }
    if (existing) return
    const ctx = this.ensureCtx()
    const out = this.getOutNode()
    if (!ctx || !out) return
    const osc1 = ctx.createOscillator()
    const osc2 = ctx.createOscillator()
    const flt = ctx.createBiquadFilter()
    const gain = ctx.createGain()
    osc1.type = 'sawtooth'
    osc2.type = 'triangle'
    osc1.frequency.value = midiToHz(48 + track.root, track.inflect)
    osc2.frequency.value = midiToHz(55 + track.root, track.inflect)
    flt.type = 'lowpass'
    flt.frequency.value = 620
    gain.gain.setValueAtTime(0.0001, ctx.currentTime)
    gain.gain.setTargetAtTime(0.06, ctx.currentTime, 0.12)
    osc1.connect(flt)
    osc2.connect(flt)
    flt.connect(gain).connect(out)
    osc1.start()
    osc2.start()
    this.demNodes.set(track.id, { osc1, osc2, gain })
  }

  public playBuffer(buffer: AudioBuffer, startFrac = 0, endFrac = 1): void {
    const ctx = this.ensureCtx()
    const out = this.getOutNode()
    if (!ctx || !out) return
    const src = ctx.createBufferSource()
    src.buffer = buffer
    const s = Math.max(0, startFrac * buffer.duration)
    const d = Math.max(0.02, (endFrac - startFrac) * buffer.duration)
    src.connect(out)
    src.start(ctx.currentTime, s, d)
  }

  public async decodeAudioFile(file: Blob): Promise<AudioBuffer> {
    const ctx = this.ensureCtx()
    if (!ctx) throw new Error('WebAudio unavailable')
    const ab = await file.arrayBuffer()
    return ctx.decodeAudioData(ab)
  }

  public start(
    getProj: () => CompanionProject,
    onStep: (step: number) => void,
  ): void {
    this.stop()
    this.projRef = getProj
    this.onStep = onStep
    this.stepIdx = 0
    this.ensureCtx()
    this.tick()
  }

  private tick = (): void => {
    if (!this.projRef) return
    const proj = this.projRef()
    const anySolo = proj.tracks.some((t) => t.solo)
    const step = this.stepIdx
    const stepMs = 60_000 / Math.max(30, Math.min(240, proj.globals.bpm)) / 4

    for (const t of proj.tracks) {
      if (t.mute || (anySolo && !t.solo)) continue
      const si = step % Math.max(1, t.slen)
      if (t.isDrum) {
        const d = t.dsteps[si]
        if (d) {
          for (let l = 0; l < 16; l++) {
            if ((d.on >> l) & 1) this.playDrum(l, d.lvl[l], t.level)
          }
        }
      } else {
        const st = t.steps[si]
        if (st?.time === 1 && st.notes.length) {
          let hold = 1
          while (si + hold < t.slen && t.steps[si + hold].time === 2) hold++
          const lock = t.locks.find((lk) => lk.step === si && lk.param === 50)
          const dur = ((hold * stepMs) / 1000) * Math.max(0.2, t.sgate / 100)
          for (const n of st.notes) {
            this.playNote(n, t, dur, st.vel, lock?.value)
          }
        }
      }
    }

    this.onStep?.(step % 64)
    this.stepIdx = (step + 1) % 64
    this.timer = window.setTimeout(this.tick, stepMs)
  }

  public stop(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer)
      this.timer = null
    }
    this.onStep = null
    this.projRef = null
  }
}

export const audioPreview = new AudioPreviewEngine()
