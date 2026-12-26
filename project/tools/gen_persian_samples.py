#!/usr/bin/env python3
# SPDX-License-Identifier: CC0-1.0
"""Deterministic CC0 Middle Eastern & Persian ROM sample pack generator for PersianBox.

Generates compact 22050 Hz 16-bit mono WAV files into project/assets/samples-persian/:
  OUD/     3 multi-sampled fretless lute notes (D3, A3, E4)
  SANTUR/  3 multi-sampled hammered trapezoid dulcimer notes (D4, A4, E5)
  NEY/     3 looped end-blown breathy reed flute notes (D4, A4, D5)
  QANUN/   3 multi-sampled plectrum zither notes (D3, A3, E4)
  KIT/     14 Middle Eastern percussion hits mapped to GM drum roles by gen_samples.py
           (Tombak, Daf, Darbuka, Ottoman Kudum, Bendir, Riq, Zil/Sagat)

Total IMA ADPCM footprint: ~95-115 KB (reclaiming ~140-160 KB of FM-1 XIP flash vs upstream).
All synthesis uses Python stdlib only (no external audio deps or copyrighted recordings).
"""
import math
import random
import struct
import wave
from pathlib import Path

SR = 22050
OUT = Path(__file__).resolve().parents[1] / "assets" / "samples-persian"


def clamp16(x):
    if x > 0.999:
        return 32767
    if x < -0.999:
        return -32768
    return int(round(x * 32767.0))


def normalize(buf, target=0.90):
    pk = max((abs(x) for x in buf), default=0.0)
    if pk > 1e-6:
        g = target / pk
        return [x * g for x in buf]
    return buf


def fade_ends(buf, fi=16, fo=220):
    n = len(buf)
    for i in range(min(fi, n)):
        buf[i] *= i / max(1, fi)
    for i in range(min(fo, n)):
        buf[n - 1 - i] *= i / max(1, fo)
    return buf


def biquad_bp(buf, fc, q):
    """Simple constant-skirt bandpass for acoustic body resonance."""
    w0 = 2.0 * math.pi * fc / SR
    alpha = math.sin(w0) / (2.0 * q)
    cs = math.cos(w0)
    b0 = alpha
    b2 = -alpha
    a0 = 1.0 + alpha
    a1 = -2.0 * cs
    a2 = 1.0 - alpha
    b0 /= a0
    b2 /= a0
    a1 /= a0
    a2 /= a0
    x1 = x2 = y1 = y2 = 0.0
    out = []
    for x in buf:
        y = b0 * x + b2 * x2 - a1 * y1 - a2 * y2
        x2, x1 = x1, x
        y2, y1 = y1, y
        out.append(y)
    return out


def one_pole_lp(buf, fc):
    a = math.exp(-2.0 * math.pi * fc / SR)
    y = 0.0
    out = []
    for x in buf:
        y = (1.0 - a) * x + a * y
        out.append(y)
    return out


def one_pole_hp(buf, fc):
    lp = one_pole_lp(buf, fc)
    return [x - l for x, l in zip(buf, lp)]


def write_wav(path, samples, loop=None):
    """Write 16-bit mono PCM WAV with optional RIFF 'smpl' loop chunk."""
    path.parent.mkdir(parents=True, exist_ok=True)
    pcm = struct.pack(f"<{len(samples)}h", *(clamp16(x) for x in samples))
    fmt = struct.pack("<HHIIHH", 1, 1, SR, SR * 2, 2, 16)
    chunks = b"fmt " + struct.pack("<I", len(fmt)) + fmt
    chunks += b"data" + struct.pack("<I", len(pcm)) + pcm
    if loop is not None:
        ls, le = int(loop[0]), int(loop[1])
        # Minimal 36-byte header + 1 loop (24 bytes) = 60 bytes
        smpl = struct.pack("<9I", 0, 0, int(1e9 / SR), 60, 0, 0, 0, 1, 0)
        smpl += struct.pack("<6I", 0, 0, ls, le, 0, 0)
        chunks += b"smpl" + struct.pack("<I", len(smpl)) + smpl
    riff = b"WAVE" + chunks
    path.write_bytes(b"RIFF" + struct.pack("<I", len(riff)) + riff)


def midi_hz(m):
    return 440.0 * (2.0 ** ((m - 69) / 12.0))


def karplus_pluck(hz, dur_s, seed, brightness=0.5, damping=0.996, pick_pos=0.22,
                  detune_cents=0.0, body_hz=260.0, body_mix=0.45):
    """Fractional-delay Karplus-Strong plucked string with pear/wooden body formant."""
    rng = random.Random(seed)
    n = int(SR * dur_s)
    f = hz * (2.0 ** (detune_cents / 1200.0))
    period = SR / f
    plen = max(2, int(period))
    frac = period - plen
    buf = [0.0] * (plen + 2)
    # Comb-filtered noise burst simulates plectrum pluck position
    raw = [rng.uniform(-1.0, 1.0) for _ in range(plen + 1)]
    pick_d = max(1, int(plen * pick_pos))
    for i in range(plen):
        v = raw[i] - 0.65 * raw[(i - pick_d) % plen]
        buf[i] = v
    buf = one_pole_lp(buf, max(600.0, min(9500.0, hz * (2.5 + 10.0 * brightness))))
    while len(buf) < plen + 2:
        buf.append(0.0)
    out = []
    idx = 0
    prev = 0.0
    for i in range(n):
        j1 = (idx + 1) % plen
        # Linear fractional read for accurate tuning
        s = buf[idx] * (1.0 - frac) + buf[j1] * frac
        # Two-point averaging damping filter
        lp = 0.5 * (s + prev)
        prev = s
        buf[idx] = damping * ((1.0 - brightness * 0.45) * lp + (brightness * 0.45) * s)
        out.append(s)
        idx = j1
    if body_mix > 0.0:
        b1 = biquad_bp(out, body_hz, 2.2)
        b2 = biquad_bp(out, body_hz * 2.15, 2.8)
        out = [x * (1.0 - body_mix) + (a * 0.72 + b * 0.28) * body_mix * 1.9
               for x, a, b in zip(out, b1, b2)]
    return out


def synth_oud(midi, seed):
    hz = midi_hz(midi)
    # Double-course fretless lute: subtle chorus pair + warm wooden pear body
    s1 = karplus_pluck(hz, 0.78, seed, brightness=0.38, damping=0.9965, pick_pos=0.25,
                       detune_cents=0.0, body_hz=235.0, body_mix=0.52)
    s2 = karplus_pluck(hz, 0.78, seed + 17, brightness=0.34, damping=0.9960, pick_pos=0.27,
                       detune_cents=2.8, body_hz=440.0, body_mix=0.40)
    out = [0.58 * a + 0.42 * b for a, b in zip(s1, s2)]
    out = one_pole_lp(out, 4200.0)
    return normalize(fade_ends(out, 12, 320))


def synth_santur(midi, seed):
    hz = midi_hz(midi)
    rng = random.Random(seed)
    n = int(SR * 0.65)
    # Hammered metallic triple-course strings + delicate wooden mezrab transient
    out = [0.0] * n
    partials = [
        (1.000, 1.00, 3.2),
        (1.0022, 0.70, 3.5),
        (0.9981, 0.65, 3.6),
        (2.004, 0.58, 5.2),
        (3.012, 0.34, 7.8),
        (4.028, 0.19, 10.5),
        (5.048, 0.10, 14.0),
    ]
    phases = [rng.uniform(0.0, 2.0 * math.pi) for _ in partials]
    for i in range(n):
        t = i / SR
        v = 0.0
        for (ratio, amp, dec), ph in zip(partials, phases):
            v += amp * math.exp(-t * dec) * math.sin(2.0 * math.pi * hz * ratio * t + ph)
        # Fast mallet strike click
        if i < 65:
            env = math.exp(-i / 14.0)
            v += 0.38 * env * rng.uniform(-1.0, 1.0)
        out[i] = v
    body = biquad_bp(out, 1150.0, 1.5)
    out = [0.72 * x + 0.28 * b * 1.4 for x, b in zip(out, body)]
    return normalize(fade_ends(out, 4, 280))


def synth_qanun(midi, seed):
    hz = midi_hz(midi)
    # Crisp horn-plectrum triple-course zither with bright ringing harmonics
    s1 = karplus_pluck(hz, 0.54, seed, brightness=0.80, damping=0.9968, pick_pos=0.11,
                       detune_cents=0.0, body_hz=680.0, body_mix=0.35)
    s2 = karplus_pluck(hz, 0.54, seed + 31, brightness=0.76, damping=0.9962, pick_pos=0.13,
                       detune_cents=3.5, body_hz=1450.0, body_mix=0.25)
    s3 = karplus_pluck(hz, 0.54, seed + 53, brightness=0.74, damping=0.9960, pick_pos=0.15,
                       detune_cents=-3.0, body_hz=920.0, body_mix=0.25)
    out = [0.40 * a + 0.32 * b + 0.28 * c for a, b, c in zip(s1, s2, s3)]
    return normalize(fade_ends(out, 4, 240))


def synth_ney(midi, seed):
    """End-blown reed flute with breath chiff attack and exact integer-cycle seamless loop."""
    hz = midi_hz(midi)
    rng = random.Random(seed)
    # Integer number of cycles inside the loop window for click-free looping
    cyc_len = SR / hz
    atk_cycles = max(12, int(round(0.14 * hz)))
    loop_cycles = max(24, int(round(0.32 * hz)))
    ls = int(round(atk_cycles * cyc_len))
    le = int(round((atk_cycles + loop_cycles) * cyc_len))
    n = le + 64
    out = []
    breath_raw = [rng.uniform(-1.0, 1.0) for _ in range(n)]
    # Bandpass breath around 1st & 2nd harmonic
    b_air = biquad_bp(breath_raw, min(8000.0, hz * 2.1), 2.4)
    b_hiss = one_pole_hp(one_pole_lp(breath_raw, 6500.0), 1800.0)
    # Periodic loop phase so loop start & end match exactly
    loop_len = max(1, le - ls)
    for i in range(n):
        t = i / SR
        atk = min(1.0, t / 0.055)
        chiff = math.exp(-t / 0.032)
        if i >= ls:
            # Periodic vibrato inside loop (2 cycles per loop window)
            lpos = ((i - ls) % loop_len) / loop_len
            vib = 0.004 * math.sin(2.0 * math.pi * 2.0 * lpos)
            ph = 2.0 * math.pi * loop_cycles * lpos + vib * 12.0
            br_i = ls + ((i - ls) % loop_len)
        else:
            vib = 0.0
            ph = 2.0 * math.pi * (i - ls) / cyc_len
            br_i = i
        # Warm hollow cylindrical end-blown spectrum
        tone = (
            1.00 * math.sin(ph)
            + 0.34 * math.sin(2.0 * ph + 0.3)
            + 0.14 * math.sin(3.0 * ph + 0.7)
            + 0.06 * math.sin(4.0 * ph)
        )
        # Subtle cross-fade breath seam near end of loop
        if i >= ls:
            rem = le - i
            if 0 <= rem < 256:
                w = rem / 256.0
                b_val = w * b_air[br_i] + (1.0 - w) * b_air[ls + (256 - rem) % loop_len]
                h_val = w * b_hiss[br_i] + (1.0 - w) * b_hiss[ls + (256 - rem) % loop_len]
            else:
                b_val = b_air[br_i]
                h_val = b_hiss[br_i]
        else:
            b_val = b_air[br_i]
            h_val = b_hiss[br_i]
        out.append(atk * (0.74 * tone + 0.42 * b_val + 0.09 * h_val) + chiff * 0.45 * h_val)
    return normalize(out, 0.88), (ls, le)


def drum_hit(dur_s, fn):
    n = int(SR * dur_s)
    return normalize(fade_ends([fn(i, i / SR) for i in range(n)], 2, 120), 0.92)


def build_kit():
    """14 authentic Middle Eastern percussion hits mapped to gen_samples.py GM_ROLE_WORDS."""
    rng = random.Random(1501)
    kdir = OUT / "KIT"

    def exp_d(t, tau):
        return math.exp(-t / tau)

    # 1. kick -> Tombak Tom (deep resonant goblet drum)
    p = [0.0]

    def tombak_tom(i, t):
        f = 74.0 + 135.0 * exp_d(t, 0.022)
        p[0] += 2.0 * math.pi * f / SR
        body = math.sin(p[0]) * exp_d(t, 0.14) + 0.28 * math.sin(1.58 * p[0]) * exp_d(t, 0.07)
        slap = (rng.uniform(-1, 1) * 0.45) * exp_d(t, 0.005)
        return body + slap

    write_wav(kdir / "00_kick_tombak_tom.wav", drum_hit(0.28, tombak_tom))

    # 2. snare -> Tombak Bak (crisp rim/skin edge)
    def tombak_bak(i, t):
        tone = (
            0.72 * math.sin(2 * math.pi * 340 * t) * exp_d(t, 0.036)
            + 0.42 * math.sin(2 * math.pi * 595 * t) * exp_d(t, 0.024)
            + 0.25 * math.sin(2 * math.pi * 1020 * t) * exp_d(t, 0.015)
        )
        nz = rng.uniform(-1, 1) * 0.55 * exp_d(t, 0.022)
        return tone + nz

    write_wav(kdir / "01_snare_tombak_bak.wav", drum_hit(0.14, tombak_bak))

    # 3. clap -> Tombak Pelang / Darbuka Slap
    def darbuka_slap(i, t):
        burst = (exp_d(t, 0.006) + 0.65 * (exp_d(max(0.0, t - 0.009), 0.008) if t > 0.009 else 0.0))
        nz = rng.uniform(-1, 1) * 0.72 * burst
        ring = 0.55 * math.sin(2 * math.pi * 780 * t) * exp_d(t, 0.028)
        return nz + ring

    write_wav(kdir / "02_clap_darbuka_slap.wav", drum_hit(0.12, darbuka_slap))

    # 4. rim -> Crisp Tombak/Darbuka Ka
    def darbuka_ka(i, t):
        return (
            0.75 * math.sin(2 * math.pi * 1120 * t) * exp_d(t, 0.016)
            + 0.45 * math.sin(2 * math.pi * 1790 * t) * exp_d(t, 0.010)
            + 0.35 * rng.uniform(-1, 1) * exp_d(t, 0.009)
        )

    write_wav(kdir / "03_rim_darbuka_ka.wav", drum_hit(0.08, darbuka_ka))

    # 5. chh -> Zil/Sagat closed finger cymbal tick
    def zil_closed(i, t):
        s = sum(math.sin(2 * math.pi * f * t) for f in (3410, 4870, 6190, 7420, 8830)) * 0.16
        return (s + 0.25 * rng.uniform(-1, 1)) * exp_d(t, 0.022)

    write_wav(kdir / "04_chh_zil_closed.wav", drum_hit(0.08, zil_closed))

    # 6. ohh -> Riq/Zil open metallic ring
    def zil_open(i, t):
        s = sum(math.sin(2 * math.pi * f * t) for f in (3120, 4590, 6080, 7310, 8640, 9910)) * 0.15
        return (s + 0.18 * rng.uniform(-1, 1)) * exp_d(t, 0.14)

    write_wav(kdir / "05_ohh_zil_open.wav", drum_hit(0.30, zil_open))

    # 7. tomlo -> Daf Dum (big Persian frame drum with subtle ring shimmer)
    pd = [0.0]

    def daf_dum(i, t):
        f = 62.0 + 48.0 * exp_d(t, 0.035)
        pd[0] += 2.0 * math.pi * f / SR
        skin = math.sin(pd[0]) * exp_d(t, 0.20) + 0.22 * math.sin(2.05 * pd[0]) * exp_d(t, 0.11)
        ring = 0.07 * math.sin(2 * math.pi * 4120 * t) * exp_d(t, 0.09) * (0.5 + 0.5 * rng.uniform(-1, 1))
        return skin + ring

    write_wav(kdir / "06_tomlo_daf_dum.wav", drum_hit(0.30, daf_dum))

    # 8. tomhi -> Ottoman Kudum Dum
    pk = [0.0]

    def kudum_dum(i, t):
        f = 132.0 + 70.0 * exp_d(t, 0.020)
        pk[0] += 2.0 * math.pi * f / SR
        return math.sin(pk[0]) * exp_d(t, 0.16) + 0.35 * math.sin(1.52 * pk[0]) * exp_d(t, 0.08)

    write_wav(kdir / "07_tomhi_kudum_dum.wav", drum_hit(0.24, kudum_dum))

    # 9. tamb -> Daf Zanjir (frame drum rings shake)
    def daf_zanjir(i, t):
        env = math.sin(min(1.0, t / 0.015) * math.pi * 0.5) * exp_d(t, 0.095)
        ring = sum(math.sin(2 * math.pi * f * t) for f in (3850, 5210, 6940, 8220)) * 0.18
        return (ring + 0.35 * rng.uniform(-1, 1)) * env

    write_wav(kdir / "08_tamb_daf_zanjir.wav", drum_hit(0.20, daf_zanjir))

    # 10. shaker -> Riq fine jingle shake
    def riq_shake(i, t):
        env = (1.0 - math.exp(-t / 0.008)) * exp_d(t, 0.055)
        raw = rng.uniform(-1, 1)
        return (raw * 0.6 + 0.4 * math.sin(2 * math.pi * 6400 * t) * raw) * env

    write_wav(kdir / "09_shaker_riq.wav", drum_hit(0.13, riq_shake))

    # 11. conga -> Bendir (frame drum with subtle buzzing snares)
    def bendir(i, t):
        skin = math.sin(2 * math.pi * 118 * t) * exp_d(t, 0.14)
        buzz = rng.uniform(-1, 1) * 0.24 * exp_d(t, 0.085) * (0.6 + 0.4 * math.sin(2 * math.pi * 236 * t))
        return skin + buzz

    write_wav(kdir / "10_conga_bendir.wav", drum_hit(0.22, bendir))

    # 12. claves -> Qashoqak (Persian wooden spoons click)
    def qashoqak(i, t):
        return (
            0.85 * math.sin(2 * math.pi * 2380 * t) * exp_d(t, 0.011)
            + 0.42 * math.sin(2 * math.pi * 3420 * t) * exp_d(t, 0.007)
        )

    write_wav(kdir / "11_claves_qashoqak.wav", drum_hit(0.06, qashoqak))

    # 13. crash -> Ottoman Mehter Zil crash
    def mehter_zil(i, t):
        s = sum(math.sin(2 * math.pi * f * t) for f in (2180, 3040, 3910, 4890, 5770, 6840, 8110)) * 0.13
        return (s + 0.35 * rng.uniform(-1, 1)) * exp_d(t, 0.22)

    write_wav(kdir / "12_crash_mehter_zil.wav", drum_hit(0.36, mehter_zil))

    # 14. ride -> Light copper bowl bell
    def copper_bell(i, t):
        s = (
            0.55 * math.sin(2 * math.pi * 1840 * t) * exp_d(t, 0.18)
            + 0.38 * math.sin(2 * math.pi * 3710 * t) * exp_d(t, 0.11)
            + 0.24 * math.sin(2 * math.pi * 5560 * t) * exp_d(t, 0.07)
        )
        return s

    write_wav(kdir / "13_ride_copper_bell.wav", drum_hit(0.28, copper_bell))


def main():
    # Multi-sampled Persian & Middle Eastern acoustic sets
    for i, (name, midi) in enumerate([("D3", 50), ("A3", 57), ("E4", 64)]):
        write_wav(OUT / "OUD" / f"{i:02d}_{name}_m{midi}.wav", synth_oud(midi, 100 + i * 7))
    for i, (name, midi) in enumerate([("D4", 62), ("A4", 69), ("E5", 76)]):
        write_wav(OUT / "SANTUR" / f"{i:02d}_{name}_m{midi}.wav", synth_santur(midi, 200 + i * 11))
    for i, (name, midi) in enumerate([("D4", 62), ("A4", 69), ("D5", 74)]):
        s, lp = synth_ney(midi, 300 + i * 13)
        write_wav(OUT / "NEY" / f"{i:02d}_{name}_m{midi}.wav", s, loop=lp)
    for i, (name, midi) in enumerate([("D3", 50), ("A3", 57), ("E4", 64)]):
        write_wav(OUT / "QANUN" / f"{i:02d}_{name}_m{midi}.wav", synth_qanun(midi, 400 + i * 17))
    build_kit()
    nwav = sum(1 for _ in OUT.rglob("*.wav"))
    print(f"persian samples: {nwav} WAVs generated in {OUT}")


if __name__ == "__main__":
    main()
