#!/usr/bin/env python3
# SPDX-License-Identifier: CC0-1.0
"""Studio-grade deterministic CC0 Persian, Ottoman & Arabic ROM sample pack generator.

Generates rich 22050 Hz 16-bit mono WAV files into project/assets/samples-persian/:
  TAR/     3 multi-sampled double-course Persian Tar zones (C3, G3, D4)
  OUD/     3 multi-sampled warm double-course Barbat Oud zones (C3, G3, D4)
  SANTUR/  3 multi-sampled quadruple-course hammered Santur zones (C4, G4, D5)
  NEY/     3 looped air-jet inter-dental cane Ney flute zones (C4, G4, D5)
  QANUN/   3 multi-sampled triple-course bright Qanun zither zones (C3, G3, D4)
  KAMAN/   3 looped Helmholtz bowed Persian Kamancheh zones (G3, D4, A4)
  KIT/     14 Middle Eastern percussion hits mapped to GM drum roles by gen_samples.py

All synthesis uses Python stdlib only (no external audio deps or copyrighted recordings).
Acoustic realism features:
  - Shaped plectrum/hammer contact excitation (raised-cosine + transient + comb pluck position)
  - All-pass string stiffness dispersion & frequency-dependent bridge damping
  - Pluck tension pitch-relaxation transient (+10..14 cents settling in ~25 ms)
  - Multi-course string detuning & micro-staggered strike offsets (2/3/4 strings per note)
  - Parallel 4-pole resonant wood/skin/cane cavity body IR + micro early reflections
  - Helmholtz stick-slip bowed string & air-jet flute waveguides with cosine-crossfaded loops
"""
import math
import random
import shutil
import struct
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


def fade_ends(buf, fi=12, fo=260):
    n = len(buf)
    for i in range(min(fi, n)):
        w = 0.5 - 0.5 * math.cos(math.pi * i / max(1, fi))
        buf[i] *= w
    for i in range(min(fo, n)):
        w = 0.5 - 0.5 * math.cos(math.pi * i / max(1, fo))
        buf[n - 1 - i] *= w
    return buf


def biquad_bp(buf, fc, q):
    """Constant-skirt bandpass filter for acoustic cavity resonances."""
    fc = max(40.0, min(SR * 0.45, fc))
    w0 = 2.0 * math.pi * fc / SR
    alpha = math.sin(w0) / (2.0 * max(0.3, q))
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
    out = [0.0] * len(buf)
    for i, x in enumerate(buf):
        y = b0 * x + b2 * x2 - a1 * y1 - a2 * y2
        x2, x1 = x1, x
        y2, y1 = y1, y
        out[i] = y
    return out


def biquad_peak(buf, fc, q, gain_db):
    """Peaking EQ biquad for shaping wood/skin acoustic formants."""
    fc = max(40.0, min(SR * 0.45, fc))
    A = 10.0 ** (gain_db / 40.0)
    w0 = 2.0 * math.pi * fc / SR
    alpha = math.sin(w0) / (2.0 * max(0.3, q))
    cs = math.cos(w0)
    b0 = 1.0 + alpha * A
    b1 = -2.0 * cs
    b2 = 1.0 - alpha * A
    a0 = 1.0 + alpha / A
    a1 = -2.0 * cs
    a2 = 1.0 - alpha / A
    b0 /= a0
    b1 /= a0
    b2 /= a0
    a1 /= a0
    a2 /= a0
    x1 = x2 = y1 = y2 = 0.0
    out = [0.0] * len(buf)
    for i, x in enumerate(buf):
        y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
        x2, x1 = x1, x
        y2, y1 = y1, y
        out[i] = y
    return out


def one_pole_lp(buf, fc):
    a = math.exp(-2.0 * math.pi * max(20.0, min(SR * 0.48, fc)) / SR)
    y = 0.0
    out = [0.0] * len(buf)
    for i, x in enumerate(buf):
        y = (1.0 - a) * x + a * y
        out[i] = y
    return out


def one_pole_hp(buf, fc):
    lp = one_pole_lp(buf, fc)
    return [x - l for x, l in zip(buf, lp)]


def body_ir(buf, modes, dry=0.40, er_mix=0.14, lp_hz=8500.0):
    """Parallel 4-pole acoustic body resonator + micro early box reflections."""
    n = len(buf)
    wet = [0.0] * n
    for fc, q, g in modes:
        m = biquad_bp(buf, fc, q)
        for i in range(n):
            wet[i] += g * m[i]
    out = [dry * buf[i] + (1.0 - dry) * wet[i] for i in range(n)]
    # Micro acoustic chamber early reflections (+2.2 ms, +5.4 ms, +8.9 ms)
    if er_mix > 0.0:
        taps = [
            (int(0.0022 * SR), 0.20),
            (int(0.0054 * SR), -0.14),
            (int(0.0089 * SR), 0.10),
        ]
        er = list(out)
        for d, g in taps:
            for i in range(d, n):
                er[i] += er_mix * g * out[i - d]
        out = er
    if lp_hz > 0.0:
        out = one_pole_lp(out, lp_hz)
    return out


def write_wav(path, samples, loop=None):
    """Write 16-bit mono PCM WAV with optional RIFF 'smpl' loop chunk."""
    path.parent.mkdir(parents=True, exist_ok=True)
    pcm = struct.pack(f"<{len(samples)}h", *(clamp16(x) for x in samples))
    fmt = struct.pack("<HHIIHH", 1, 1, SR, SR * 2, 2, 16)
    chunks = b"fmt " + struct.pack("<I", len(fmt)) + fmt
    chunks += b"data" + struct.pack("<I", len(pcm)) + pcm
    if loop is not None:
        ls, le = int(loop[0]), int(loop[1])
        smpl = struct.pack("<9I", 0, 0, int(1e9 / SR), 60, 0, 0, 0, 1, 0)
        smpl += struct.pack("<6I", 0, 0, ls, le, 0, 0)
        chunks += b"smpl" + struct.pack("<I", len(smpl)) + smpl
    riff = b"WAVE" + chunks
    path.write_bytes(b"RIFF" + struct.pack("<I", len(riff)) + riff)


def midi_hz(m):
    return 440.0 * (2.0 ** ((m - 69) / 12.0))


def acoustic_pluck(
    hz,
    dur_s,
    seed,
    brightness=0.55,
    damping=0.9965,
    pick_pos=0.18,
    detune_cents=0.0,
    settle_cents=12.0,
    stiffness=0.0,
    attack_click=0.25,
    excite_shape="pick",
    delay_ms=0.0,
):
    """Physical plucked/hammered string waveguide with shaped contact pulse,
    all-pass stiffness dispersion, bridge damping, and pluck tension pitch-relaxation."""
    rng = random.Random(seed)
    n = int(SR * dur_s)
    f0 = hz * (2.0 ** (detune_cents / 1200.0))
    base_period = SR / f0
    plen = max(16, int(base_period) + 6)
    delay_samp = int(round(delay_ms * 0.001 * SR))

    # Shaped excitation buffer (contact displacement + transient noise + pluck comb)
    ex_len = max(6, int(base_period))
    exc = [0.0] * ex_len
    if excite_shape == "hammer":
        # Rounded felt/wood mezrab contact pulse + crisp initial click
        hw = max(4, min(ex_len, int(0.0016 * SR)))
        for i in range(hw):
            u = i / max(1, hw)
            exc[i] += 0.90 * (math.sin(math.pi * u) ** 1.6)
        for i in range(ex_len):
            exc[i] += attack_click * rng.uniform(-1.0, 1.0) * math.exp(-i / max(3.0, ex_len * 0.25))
    else:
        # Asymmetric raised-cosine/triangle plectrum release + comb pluck position
        pk = max(1, int(ex_len * pick_pos))
        raw = [rng.uniform(-1.0, 1.0) for _ in range(ex_len)]
        for i in range(ex_len):
            if i < pk:
                tri = i / max(1, pk)
            else:
                tri = max(0.0, 1.0 - (i - pk) / max(1, ex_len - pk))
            nz = raw[i] - 0.68 * raw[(i - pk) % ex_len]
            exc[i] = 0.58 * (tri * 2.0 - 1.0) + 0.42 * nz
            if i < 24:
                exc[i] += attack_click * math.exp(-i / 6.0) * rng.uniform(-1.0, 1.0)

    exc = one_pole_lp(exc, max(800.0, min(9800.0, hz * (3.0 + 11.0 * brightness))))

    buf = [0.0] * plen
    # Seed initial delay buffer cleanly
    for i in range(min(ex_len, plen)):
        buf[i] = exc[i]

    out = [0.0] * n
    wp = 0
    lp_prev = 0.0
    ap_x = 0.0
    ap_y = 0.0
    dc_x = 0.0
    dc_y = 0.0
    # Slight frequency-dependent loop damping so highs fade organically
    damp_mix = max(0.08, min(0.75, 0.72 - brightness * 0.52))
    ap_c = max(-0.55, min(0.55, -stiffness))
    tau_settle = 0.024

    for i in range(n):
        if i < delay_samp:
            out[i] = 0.0
            continue
        ti = i - delay_samp
        t = ti / SR
        # Pluck tension pitch-relaxation transient (+settle_cents decaying in ~24 ms)
        cents_shift = settle_cents * math.exp(-t / tau_settle)
        d = base_period / (2.0 ** (cents_shift / 1200.0))
        d = max(2.5, min(plen - 2.5, d))
        di = int(d)
        frac = d - di
        r0 = (wp - di) % plen
        r1 = (wp - di - 1) % plen
        s = buf[r0] * (1.0 - frac) + buf[r1] * frac

        # Optional first-order all-pass stiffness dispersion (steel/brass strings)
        if abs(ap_c) > 1e-4:
            y_ap = ap_c * s + ap_x - ap_c * ap_y
            ap_x = s
            ap_y = y_ap
            s = y_ap

        # Frequency-dependent one-pole bridge/string damping
        lp_s = (1.0 - damp_mix) * s + damp_mix * lp_prev
        lp_prev = lp_s
        y = lp_s * damping

        # Gentle DC blocker
        dc = y - dc_x + 0.996 * dc_y
        dc_x = y
        dc_y = dc

        buf[wp] = max(-2.0, min(2.0, dc_y))
        wp = (wp + 1) % plen
        out[i] = dc_y
    return out


def multi_course(hz, dur_s, seed, courses, modes, dry=0.40, er_mix=0.14, lp_hz=8500.0, **kw):
    """Sum 2/3/4 staggered slightly-detuned strings through a shared acoustic body IR."""
    n = int(SR * dur_s)
    acc = [0.0] * n
    wsum = sum(w for _, _, w in courses)
    for idx, (dc, dm, w) in enumerate(courses):
        s = acoustic_pluck(
            hz, dur_s, seed + idx * 37, detune_cents=dc, delay_ms=dm, **kw
        )
        g = w / wsum
        for i in range(n):
            acc[i] += g * s[i]
    shaped = body_ir(acc, modes, dry=dry, er_mix=er_mix, lp_hz=lp_hz)
    return normalize(fade_ends(shaped, 6, 300), 0.90)


def synth_tar(midi, seed):
    """Persian Tar: crisp brass/steel double-course plucked near bridge + mulberry/lambskin body."""
    hz = midi_hz(midi)
    modes = [
        (245.0, 3.2, 0.72),
        (560.0, 3.5, 0.58),
        (1280.0, 2.8, 0.42),
        (2750.0, 2.2, 0.28),
    ]
    courses = [(0.0, 0.0, 0.55), (2.8, 0.7, 0.45)]
    return multi_course(
        hz, 0.80, seed, courses, modes,
        dry=0.38, er_mix=0.15, lp_hz=8600.0,
        brightness=0.72, damping=0.9968, pick_pos=0.14,
        settle_cents=14.0, stiffness=0.20, attack_click=0.30, excite_shape="pick",
    )


def synth_oud(midi, seed):
    """Barbat Oud: warm fretless double-course nylon/gut lute + pear-shaped spruce/walnut bowl."""
    hz = midi_hz(midi)
    modes = [
        (118.0, 3.0, 0.62),
        (235.0, 3.2, 0.72),
        (485.0, 2.6, 0.46),
        (1050.0, 2.2, 0.24),
    ]
    courses = [(0.0, 0.0, 0.54), (2.2, 0.9, 0.46)]
    return multi_course(
        hz, 0.80, seed, courses, modes,
        dry=0.40, er_mix=0.16, lp_hz=4600.0,
        brightness=0.44, damping=0.9964, pick_pos=0.28,
        settle_cents=10.0, stiffness=0.05, attack_click=0.16, excite_shape="pick",
    )


def synth_santur(midi, seed):
    """Persian Santur: quadruple-course hammered steel/bronze strings + walnut trapezoidal box."""
    hz = midi_hz(midi)
    modes = [
        (310.0, 2.8, 0.45),
        (740.0, 3.0, 0.56),
        (1650.0, 2.6, 0.50),
        (3400.0, 2.1, 0.34),
    ]
    courses = [
        (0.0, 0.0, 0.30),
        (1.8, 0.40, 0.26),
        (-2.2, 0.85, 0.24),
        (3.6, 1.25, 0.20),
    ]
    base = multi_course(
        hz, 0.75, seed, courses, modes,
        dry=0.44, er_mix=0.16, lp_hz=9200.0,
        brightness=0.80, damping=0.9974, pick_pos=0.24,
        settle_cents=8.0, stiffness=0.26, attack_click=0.34, excite_shape="hammer",
    )
    # Subtle sympathetic octave shimmer ring
    if hz < 1400.0:
        symp = acoustic_pluck(
            hz * 2.0, 0.75, seed + 91, brightness=0.70, damping=0.9965,
            pick_pos=0.20, detune_cents=1.5, settle_cents=0.0, stiffness=0.22,
            attack_click=0.08, excite_shape="hammer", delay_ms=1.5,
        )
        base = [base[i] + 0.14 * symp[i] for i in range(len(base))]
    return normalize(fade_ends(base, 4, 280), 0.90)


def synth_qanun(midi, seed):
    """Qanun: crisp triple-course plectrum zither + stretched fishskin bridge body."""
    hz = midi_hz(midi)
    modes = [
        (410.0, 3.0, 0.50),
        (1150.0, 3.0, 0.58),
        (2550.0, 2.4, 0.46),
        (4400.0, 2.0, 0.30),
    ]
    courses = [(0.0, 0.0, 0.40), (3.2, 0.55, 0.32), (-2.8, 1.05, 0.28)]
    return multi_course(
        hz, 0.65, seed, courses, modes,
        dry=0.42, er_mix=0.14, lp_hz=9400.0,
        brightness=0.82, damping=0.9968, pick_pos=0.10,
        settle_cents=12.0, stiffness=0.16, attack_click=0.36, excite_shape="pick",
    )


def _crossfade_loop(buf, ls, le, xfade=320):
    """Make [ls..le] loop seamlessly with a raised-cosine crossfade tail."""
    loop_len = le - ls
    xf = min(xfade, loop_len // 4)
    out = list(buf[: le + 32])
    for i in range(xf):
        # Blend end of loop toward the audio just before ls
        u = i / max(1, xf)
        w = 0.5 - 0.5 * math.cos(math.pi * u)  # 0 -> 1
        idx_end = le - xf + i
        idx_pre = ls - xf + i
        if 0 <= idx_pre < len(buf) and 0 <= idx_end < len(out):
            out[idx_end] = (1.0 - w) * buf[idx_end] + w * buf[idx_pre]
    # Keep a few samples after le identical to start of loop for linear interpolation
    for i in range(min(32, len(out) - le)):
        out[le + i] = out[ls + i]
    return out


def synth_ney(midi, seed):
    """Persian inter-dental cane Ney flute: breath chiff attack, hollow cylindrical bore
    harmonics, cane-node air halo, and gentle ~4.8 Hz breath vibrato in a seamless loop."""
    hz = midi_hz(midi)
    rng = random.Random(seed)
    cyc_len = SR / hz
    atk_cycles = max(16, int(round(0.16 * hz)))
    loop_cycles = max(32, int(round(0.39 * hz)))
    ls = int(round(atk_cycles * cyc_len))
    le = int(round((atk_cycles + loop_cycles) * cyc_len))
    n = le + 64
    loop_len = max(1, le - ls)

    # Periodic breath noise source inside loop for airy cane realism
    raw_nz = [rng.uniform(-1.0, 1.0) for _ in range(n)]
    air_low = biquad_bp(raw_nz, min(7500.0, 850.0 + hz * 0.45), 2.1)
    air_hi = biquad_bp(raw_nz, min(8800.0, 2150.0 + hz * 0.65), 2.6)
    air_hiss = one_pole_hp(one_pole_lp(raw_nz, 6800.0), 1900.0)

    out = [0.0] * n
    ph = 0.0
    for i in range(n):
        t = i / SR
        # Smooth inter-dental breath swell + initial chiff sweeping up to pitch (~48 ms)
        atk = 0.5 - 0.5 * math.cos(math.pi * min(1.0, t / 0.068))
        chiff = math.exp(-t / 0.036)
        pitch_sweep = -28.0 * math.exp(-t / 0.028)
        if i >= ls:
            lpos = ((i - ls) % loop_len) / loop_len
            vib_cents = 9.0 * math.sin(2.0 * math.pi * 2.0 * lpos)
            # Slow breath-amplitude shimmer locked to loop
            br_swell = 1.0 + 0.06 * math.sin(2.0 * math.pi * 2.0 * lpos + 0.5)
        else:
            vib_cents = 0.0
            br_swell = 1.0
        f_inst = hz * (2.0 ** ((pitch_sweep + vib_cents) / 1200.0))
        ph += 2.0 * math.pi * f_inst / SR

        # Hollow open cane bore spectrum (strong fundamental + 2nd + breathy upper partials)
        tone = (
            1.00 * math.sin(ph)
            + 0.36 * math.sin(2.0 * ph + 0.25)
            + 0.16 * math.sin(3.0 * ph + 0.80)
            + 0.09 * math.sin(4.0 * ph + 0.20)
            + 0.04 * math.sin(5.0 * ph)
        )
        # Subtle odd/even breath warmth saturation
        tone = math.tanh(tone * 0.92)
        bi = i if i < ls else ls + ((i - ls) % loop_len)
        breath_halo = 0.34 * air_low[bi] + 0.22 * air_hi[bi] + 0.08 * air_hiss[bi]
        onset_chiff = chiff * (0.48 * air_hi[i] + 0.35 * air_hiss[i])
        out[i] = atk * br_swell * (0.76 * tone + breath_halo) + onset_chiff

    # Gentle cylindrical cane body shaping
    out = biquad_peak(out, 850.0, 2.0, 3.0)
    out = biquad_peak(out, 2150.0, 2.4, 2.5)
    out = _crossfade_loop(out, ls, le, xfade=320)
    return normalize(out, 0.88), (ls, le)


def synth_kamancheh(midi, seed):
    """Persian Kamancheh: Helmholtz stick-slip bowed string + singing spherical mulberry/lambskin
    4-pole vocal body + gentle ~5.3 Hz organic vibrato in a seamless crossfaded loop."""
    hz = midi_hz(midi)
    rng = random.Random(seed)
    cyc_len = SR / hz
    atk_cycles = max(14, int(round(0.16 * hz)))
    loop_cycles = max(30, int(round(0.39 * hz)))
    ls = int(round(atk_cycles * cyc_len))
    le = int(round((atk_cycles + loop_cycles) * cyc_len))
    n = le + 64
    loop_len = max(1, le - ls)

    rosin_raw = [rng.uniform(-1.0, 1.0) for _ in range(n)]
    rosin_filt = biquad_bp(rosin_raw, min(7200.0, 1650.0 + hz), 1.8)

    out = [0.0] * n
    ph = 0.0
    for i in range(n):
        t = i / SR
        # Smooth bow-hair engagement with brief rosin bite
        atk = 0.5 - 0.5 * math.cos(math.pi * min(1.0, t / 0.072))
        bite = math.exp(-t / 0.032)
        if i >= ls:
            lpos = ((i - ls) % loop_len) / loop_len
            vib_cents = 11.0 * math.sin(2.0 * math.pi * 2.0 * lpos)
            bow_expr = 1.0 + 0.05 * math.sin(2.0 * math.pi * 2.0 * lpos + 1.1)
        else:
            vib_cents = 0.0
            bow_expr = 1.0
        f_inst = hz * (2.0 ** (vib_cents / 1200.0))
        ph += f_inst / SR
        if ph >= 1.0:
            ph -= 1.0

        # Bowed Helmholtz rounded-sawtooth waveform (1/k^1.22 rolloff, bowing point ~1/7)
        s = 0.0
        for k in range(1, 13):
            fk = k * f_inst
            if fk > SR * 0.44:
                break
            # Suppress modes near bowing point (1/7 string length)
            pos_w = abs(math.sin(math.pi * k * 0.145))
            amp = (0.35 + 0.65 * pos_w) / (k ** 1.18)
            s += amp * math.sin(2.0 * math.pi * k * ph)

        # Gentle stick-slip rosin micro-texture
        ri = i if i < ls else ls + ((i - ls) % loop_len)
        ros = (0.045 + 0.08 * bite) * rosin_filt[ri]
        out[i] = atk * bow_expr * (s + ros)

    # Spherical mulberry wood + lambskin (poost) singing 4-mode body
    modes = [
        (300.0, 3.0, 0.58),
        (680.0, 3.2, 0.62),
        (1250.0, 3.8, 0.54),
        (2700.0, 2.4, 0.28),
    ]
    out = body_ir(out, modes, dry=0.34, er_mix=0.14, lp_hz=6800.0)
    out = _crossfade_loop(out, ls, le, xfade=320)
    return normalize(out, 0.88), (ls, le)


def drum_hit(dur_s, fn, lp_hz=0.0):
    n = int(SR * dur_s)
    buf = [fn(i, i / SR) for i in range(n)]
    if lp_hz > 0.0:
        buf = one_pole_lp(buf, lp_hz)
    return normalize(fade_ends(buf, 2, 130), 0.92)


def build_kit():
    """14 realistic Middle Eastern percussion hits mapped to gen_samples.py GM_ROLE_WORDS."""
    rng = random.Random(1501)
    kdir = OUT / "KIT"

    def exp_d(t, tau):
        return math.exp(-t / tau)

    # 1. kick -> Tombak Tom (walnut goblet Helmholtz sweep + Bessel skin modes + warm pad thump)
    p = [0.0]

    def tombak_tom(i, t):
        f = 76.0 + 119.0 * exp_d(t, 0.024)
        p[0] += 2.0 * math.pi * f / SR
        body = (
            1.00 * math.sin(p[0]) * exp_d(t, 0.145)
            + 0.34 * math.sin(1.593 * p[0]) * exp_d(t, 0.072)
            + 0.16 * math.sin(2.136 * p[0]) * exp_d(t, 0.042)
        )
        # Warm goblet cavity & fleshy finger-pad impact
        cavity = 0.24 * math.sin(2.0 * math.pi * 165.0 * t) * exp_d(t, 0.055)
        slap = rng.uniform(-1, 1) * 0.34 * exp_d(t, 0.0045)
        return body + cavity + slap

    write_wav(kdir / "00_kick_tombak_tom.wav", drum_hit(0.28, tombak_tom, lp_hz=5200.0))

    # 2. snare -> Tombak Bak (crisp rim/skin edge modes + dry finger snap)
    def tombak_bak(i, t):
        tone = (
            0.78 * math.sin(2 * math.pi * 360 * t) * exp_d(t, 0.032)
            + 0.46 * math.sin(2 * math.pi * 610 * t) * exp_d(t, 0.022)
            + 0.28 * math.sin(2 * math.pi * 1080 * t) * exp_d(t, 0.014)
            + 0.14 * math.sin(2 * math.pi * 1720 * t) * exp_d(t, 0.008)
        )
        nz = rng.uniform(-1, 1) * 0.52 * exp_d(t, 0.018)
        return tone + nz

    write_wav(kdir / "01_snare_tombak_bak.wav", drum_hit(0.14, tombak_bak))

    # 3. clap -> Tombak Pelang / Darbuka Slap
    def darbuka_slap(i, t):
        burst = exp_d(t, 0.0055) + 0.62 * (exp_d(t - 0.0085, 0.0075) if t > 0.0085 else 0.0)
        nz = rng.uniform(-1, 1) * 0.72 * burst
        ring = (
            0.52 * math.sin(2 * math.pi * 810 * t) * exp_d(t, 0.025)
            + 0.26 * math.sin(2 * math.pi * 1340 * t) * exp_d(t, 0.015)
        )
        return nz + ring

    write_wav(kdir / "02_clap_darbuka_slap.wav", drum_hit(0.12, darbuka_slap))

    # 4. rim -> Crisp Tombak/Darbuka Ka
    def darbuka_ka(i, t):
        return (
            0.78 * math.sin(2 * math.pi * 1160 * t) * exp_d(t, 0.015)
            + 0.45 * math.sin(2 * math.pi * 1840 * t) * exp_d(t, 0.009)
            + 0.34 * rng.uniform(-1, 1) * exp_d(t, 0.007)
        )

    write_wav(kdir / "03_rim_darbuka_ka.wav", drum_hit(0.08, darbuka_ka))

    # 5. chh -> Zil/Sagat closed finger cymbal tick
    def zil_closed(i, t):
        s = sum(math.sin(2 * math.pi * f * t) for f in (3480, 4920, 6240, 7510, 8890)) * 0.16
        return (s + 0.22 * rng.uniform(-1, 1)) * exp_d(t, 0.020)

    write_wav(kdir / "04_chh_zil_closed.wav", drum_hit(0.08, zil_closed))

    # 6. ohh -> Riq/Zil open metallic ring
    def zil_open(i, t):
        s = sum(math.sin(2 * math.pi * f * t) for f in (3150, 4630, 6120, 7380, 8680, 9910)) * 0.15
        return (s + 0.16 * rng.uniform(-1, 1)) * exp_d(t, 0.145)

    write_wav(kdir / "05_ohh_zil_open.wav", drum_hit(0.28, zil_open))

    # 7. tomlo -> Daf Dum (big Persian frame drum + staggered iron halgheh ring shimmer)
    pd = [0.0]

    def daf_dum(i, t):
        f = 60.0 + 52.0 * exp_d(t, 0.036)
        pd[0] += 2.0 * math.pi * f / SR
        skin = (
            1.00 * math.sin(pd[0]) * exp_d(t, 0.21)
            + 0.26 * math.sin(1.62 * pd[0]) * exp_d(t, 0.12)
            + 0.14 * math.sin(2.18 * pd[0]) * exp_d(t, 0.07)
        )
        # Staggered halgheh iron-ring chain bursts at +4 ms, +14 ms, +26 ms
        ring = 0.0
        for d0, fc, amp in ((0.004, 4120, 0.06), (0.014, 5480, 0.05), (0.026, 6890, 0.04)):
            if t > d0:
                dt = t - d0
                ring += amp * math.sin(2 * math.pi * fc * dt) * exp_d(dt, 0.065) * (0.55 + 0.45 * rng.uniform(-1, 1))
        return skin + ring

    write_wav(kdir / "06_tomlo_daf_dum.wav", drum_hit(0.30, daf_dum))

    # 8. tomhi -> Ottoman Kudum Dum
    pk = [0.0]

    def kudum_dum(i, t):
        f = 134.0 + 74.0 * exp_d(t, 0.020)
        pk[0] += 2.0 * math.pi * f / SR
        return (
            math.sin(pk[0]) * exp_d(t, 0.155)
            + 0.36 * math.sin(1.56 * pk[0]) * exp_d(t, 0.078)
            + 0.18 * rng.uniform(-1, 1) * exp_d(t, 0.005)
        )

    write_wav(kdir / "07_tomhi_kudum_dum.wav", drum_hit(0.24, kudum_dum))

    # 9. tamb -> Daf Zanjir (staggered metallic iron-ring shake)
    def daf_zanjir(i, t):
        out = 0.0
        for d0, fc, amp, tau in (
            (0.000, 3850, 0.22, 0.085),
            (0.007, 5240, 0.18, 0.075),
            (0.016, 6960, 0.16, 0.065),
            (0.025, 8240, 0.14, 0.055),
        ):
            if t > d0:
                dt = t - d0
                out += amp * (math.sin(2 * math.pi * fc * dt) + 0.4 * rng.uniform(-1, 1)) * exp_d(dt, tau)
        return out * (1.0 - math.exp(-t / 0.008))

    write_wav(kdir / "08_tamb_daf_zanjir.wav", drum_hit(0.20, daf_zanjir))

    # 10. shaker -> Riq fine brass jingle shake
    def riq_shake(i, t):
        env = (1.0 - math.exp(-t / 0.007)) * exp_d(t, 0.052)
        raw = rng.uniform(-1, 1)
        jingle = 0.45 * math.sin(2 * math.pi * 6420 * t) + 0.25 * math.sin(2 * math.pi * 8150 * t)
        return (raw * 0.50 + jingle * (0.4 + 0.6 * abs(raw))) * env

    write_wav(kdir / "09_shaker_riq.wav", drum_hit(0.13, riq_shake))

    # 11. conga -> Bendir (warm frame drum with gut snare buzz)
    def bendir(i, t):
        skin = (
            math.sin(2 * math.pi * 116 * t) * exp_d(t, 0.145)
            + 0.26 * math.sin(2 * math.pi * 232 * t) * exp_d(t, 0.085)
        )
        buzz = rng.uniform(-1, 1) * 0.25 * exp_d(t, 0.080) * (0.55 + 0.45 * math.sin(2 * math.pi * 232 * t))
        return skin + buzz

    write_wav(kdir / "10_conga_bendir.wav", drum_hit(0.22, bendir))

    # 12. claves -> Qashoqak (Persian wooden spoons click)
    def qashoqak(i, t):
        return (
            0.85 * math.sin(2 * math.pi * 2410 * t) * exp_d(t, 0.011)
            + 0.45 * math.sin(2 * math.pi * 3480 * t) * exp_d(t, 0.007)
            + 0.20 * rng.uniform(-1, 1) * exp_d(t, 0.004)
        )

    write_wav(kdir / "11_claves_qashoqak.wav", drum_hit(0.06, qashoqak))

    # 13. crash -> Ottoman Mehter Zil crash
    def mehter_zil(i, t):
        s = sum(math.sin(2 * math.pi * f * t) for f in (2180, 3040, 3910, 4890, 5770, 6840, 8110)) * 0.13
        return (s + 0.34 * rng.uniform(-1, 1)) * exp_d(t, 0.22)

    write_wav(kdir / "12_crash_mehter_zil.wav", drum_hit(0.36, mehter_zil))

    # 14. ride -> Light copper bowl bell
    def copper_bell(i, t):
        return (
            0.55 * math.sin(2 * math.pi * 1840 * t) * exp_d(t, 0.18)
            + 0.38 * math.sin(2 * math.pi * 3710 * t) * exp_d(t, 0.11)
            + 0.24 * math.sin(2 * math.pi * 5560 * t) * exp_d(t, 0.07)
        )

    write_wav(kdir / "13_ride_copper_bell.wav", drum_hit(0.28, copper_bell))


def main():
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir(parents=True, exist_ok=True)
    # 6 multi-zone Persian/Ottoman/Arabic acoustic instrument sets + 14-hit KIT
    for i, (name, midi) in enumerate([("C3", 48), ("G3", 55), ("D4", 62)]):
        write_wav(OUT / "TAR" / f"{i:02d}_{name}_m{midi}.wav", synth_tar(midi, 50 + i * 7))
    for i, (name, midi) in enumerate([("C3", 48), ("G3", 55), ("D4", 62)]):
        write_wav(OUT / "OUD" / f"{i:02d}_{name}_m{midi}.wav", synth_oud(midi, 100 + i * 7))
    for i, (name, midi) in enumerate([("C4", 60), ("G4", 67), ("D5", 74)]):
        write_wav(OUT / "SANTUR" / f"{i:02d}_{name}_m{midi}.wav", synth_santur(midi, 200 + i * 11))
    for i, (name, midi) in enumerate([("C4", 60), ("G4", 67), ("D5", 74)]):
        s, lp = synth_ney(midi, 300 + i * 13)
        write_wav(OUT / "NEY" / f"{i:02d}_{name}_m{midi}.wav", s, loop=lp)
    for i, (name, midi) in enumerate([("C3", 48), ("G3", 55), ("D4", 62)]):
        write_wav(OUT / "QANUN" / f"{i:02d}_{name}_m{midi}.wav", synth_qanun(midi, 400 + i * 17))
    for i, (name, midi) in enumerate([("G3", 55), ("D4", 62), ("A4", 69)]):
        s, lp = synth_kamancheh(midi, 500 + i * 19)
        write_wav(OUT / "KAMAN" / f"{i:02d}_{name}_m{midi}.wav", s, loop=lp)
    build_kit()
    nwav = sum(1 for _ in OUT.rglob("*.wav"))
    print(f"persian samples: {nwav} WAVs generated in {OUT}")


if __name__ == "__main__":
    main()
