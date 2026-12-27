/* SPDX-License-Identifier: GPL-3.0-only */
/* PersianBox 1.1.0: Standalone OP-1 4-Track Tape Engine.
 * Streams up to 4 tracks directly from XIP flash slots USR1..USR4 (FSMP IMA ADPCM)
 * with zero RAM sample buffering. Supports Mute, 0.5x Half-Speed, and Reverse (REV)
 * using 64-point ADPCM seek checkpoints (~1.5 KB RAM total). Pure integer math. */
#define TAPE_NTRK 4u
#define TAPE_SEEK_N 64u
#define TAPE_REV_BLK 64u

typedef struct {
    uint8_t sel;                                   /* selected tape track 0..3 */
    uint8_t lofi;                                  /* 0: Hi-Fi 22050 Hz (~7.3s), 1: Lo-Fi 11025 Hz (~14.7s) */
    uint8_t play;                                  /* 1: tape transport running */
    uint8_t rev;                                   /* 1: reverse playback */
    uint8_t half;                                  /* 1: 0.5x half-speed playback */
    uint8_t mute;                                  /* bit k mutes track k */
    uint8_t bounce_req;                            /* 0: idle, 1..4: request bounce to slot k-1 */
    uint8_t overwrite_arm;                         /* 1..4: armed confirm for overwriting non-TAPE USR slot */
    uint8_t erase_req;                             /* 0: idle, 1..4: erase slot k-1 */
    uint8_t has_audio[TAPE_NTRK];                  /* slot has valid FSMP zone[0] */
    uint8_t is_tape[TAPE_NTRK];                    /* slot name starts with "TAPE" */
    uint8_t is_lofi[TAPE_NTRK];                    /* slot rate <= 12 kHz */
    uint32_t trk_n[TAPE_NTRK];                     /* samples in zone[0] */
    uint32_t trk_rate_q16[TAPE_NTRK];              /* source rate / 44100 in Q16 */
    uint32_t pos_q8;                               /* master head position (1/256 samples at 22050 Hz base) */
    uint32_t max_n;                                /* longest track length in 22050 Hz equivalent samples */
    uint32_t seen_gen;                             /* synced smp_user_gen */
    /* Per-track forward streaming state */
    uint32_t cur_s[TAPE_NTRK];
    int16_t pred[TAPE_NTRK];
    uint8_t idx[TAPE_NTRK];
    /* Reverse checkpoint table (pred/idx every stride samples) */
    uint32_t stride[TAPE_NTRK];
    int16_t seek_pred[TAPE_NTRK][TAPE_SEEK_N];
    uint8_t seek_idx[TAPE_NTRK][TAPE_SEEK_N];
    /* Reverse decoded micro-block cache */
    uint32_t rev_blk_start[TAPE_NTRK];
    int16_t rev_blk[TAPE_NTRK][TAPE_REV_BLK];
    /* Bounce status feedback for UI */
    uint8_t msg_done;                              /* 0: none, 1..4: bounced, 5: err, 6: erased */
} tape_t;

static tape_t tape;

static inline int32_t tape_ima_step(uint32_t k, const uint8_t *data, uint32_t pos, int32_t *pred, int32_t *idx)
{
    uint32_t b = data[pos >> 1];
    uint32_t code = (pos & 1u) ? (b >> 4) : (b & 15u);
    int32_t st = IMA_STEP[(uint32_t)*idx <= 88u ? *idx : 88u];
    int32_t vd = st >> 3;
    int32_t p = *pred;
    (void)k;
    if (code & 4u)
        vd += st;
    if (code & 2u)
        vd += st >> 1;
    if (code & 1u)
        vd += st >> 2;
    p = (code & 8u) ? p - vd : p + vd;
    if (p > 32767)
        p = 32767;
    else if (p < -32768)
        p = -32768;
    *idx += IMA_IDX[code & 7u];
    if (*idx < 0)
        *idx = 0;
    else if (*idx > 88)
        *idx = 88;
    *pred = p;
    return p;
}

static void tape_scan(void)
{
    uint32_t k, i;
    tape.seen_gen = smp_user_gen;
    tape.max_n = 0;
    for (k = 0; k < TAPE_NTRK; k++) {
        const smp_user_hdr_t *h = (const smp_user_hdr_t *)smp_user_xip(k);
        const uint8_t *data = smp_user_xip(k) + SMP_USER_DATA;
        uint32_t n, stride, sp, si;
        int32_t p = 0, ix = 0;
        tape.has_audio[k] = 0;
        tape.is_tape[k] = 0;
        tape.is_lofi[k] = 0;
        tape.trk_n[k] = 0;
        tape.cur_s[k] = 0;
        tape.pred[k] = 0;
        tape.idx[k] = 0;
        tape.rev_blk_start[k] = 0xFFFFFFFFu;
        if (!usr_nz[k] || h->magic != SMP_USER_MAGIC || !h->zone[0].n)
            continue;
        n = h->zone[0].n;
        tape.has_audio[k] = 1;
        tape.is_tape[k] = (uint8_t)(h->name[0] == 'T' && h->name[1] == 'A' && h->name[2] == 'P' && h->name[3] == 'E');
        tape.trk_n[k] = n;
        tape.trk_rate_q16[k] = h->zone[0].rate ? h->zone[0].rate : 32768u;
        tape.is_lofi[k] = (uint8_t)(tape.trk_rate_q16[k] <= 20000u);
        stride = (n + TAPE_SEEK_N - 1u) / TAPE_SEEK_N;
        if (stride < TAPE_REV_BLK)
            stride = TAPE_REV_BLK;
        tape.stride[k] = stride;
        sp = 0;
        for (i = 0; i < n; i++) {
            if (i == sp * stride && sp < TAPE_SEEK_N) {
                tape.seek_pred[k][sp] = (int16_t)p;
                tape.seek_idx[k][sp] = (uint8_t)ix;
                sp++;
            }
            tape_ima_step(k, data, i, &p, &ix);
        }
        for (si = sp; si < TAPE_SEEK_N; si++) {
            tape.seek_pred[k][si] = (int16_t)p;
            tape.seek_idx[k][si] = (uint8_t)ix;
        }
        {
            uint32_t eq22 = tape.is_lofi[k] ? n * 2u : n;
            if (eq22 > tape.max_n)
                tape.max_n = eq22;
        }
    }
    if (tape.max_n && (tape.pos_q8 >> 8) >= tape.max_n)
        tape.pos_q8 = 0;
}

static void tape_rewind_trk(uint32_t k)
{
    tape.cur_s[k] = 0;
    tape.pred[k] = 0;
    tape.idx[k] = 0;
    tape.rev_blk_start[k] = 0xFFFFFFFFu;
}

static int32_t tape_sample_at_rev(uint32_t k, uint32_t pos)
{
    const uint8_t *data = smp_user_xip(k) + SMP_USER_DATA;
    uint32_t blk0 = (pos / TAPE_REV_BLK) * TAPE_REV_BLK;
    uint32_t stride = tape.stride[k] ? tape.stride[k] : TAPE_REV_BLK;
    uint32_t n = tape.trk_n[k];
    if (pos >= n)
        return 0;
    if (tape.rev_blk_start[k] != blk0) {
        uint32_t cp = blk0 / stride;
        uint32_t i, cur;
        int32_t p, ix;
        if (cp >= TAPE_SEEK_N)
            cp = TAPE_SEEK_N - 1u;
        cur = cp * stride;
        if (cur > blk0) {
            cp = 0;
            cur = 0;
        }
        p = tape.seek_pred[k][cp];
        ix = tape.seek_idx[k][cp];
        for (i = cur; i < blk0; i++)
            tape_ima_step(k, data, i, &p, &ix);
        for (i = 0; i < TAPE_REV_BLK; i++) {
            if (blk0 + i < n)
                tape.rev_blk[k][i] = (int16_t)tape_ima_step(k, data, blk0 + i, &p, &ix);
            else
                tape.rev_blk[k][i] = 0;
        }
        tape.rev_blk_start[k] = blk0;
    }
    return (int32_t)tape.rev_blk[k][pos - blk0];
}

static int32_t tape_sample_at_fwd(uint32_t k, uint32_t pos)
{
    const uint8_t *data = smp_user_xip(k) + SMP_USER_DATA;
    int32_t p, ix, val = 0;
    if (pos >= tape.trk_n[k])
        return 0;
    if (pos < tape.cur_s[k])
        tape_rewind_trk(k);
    p = tape.pred[k];
    ix = tape.idx[k];
    if (pos == tape.cur_s[k]) {
        val = tape_ima_step(k, data, pos, &p, &ix);
        tape.cur_s[k] = pos + 1u;
    } else if (pos > tape.cur_s[k]) {
        if (pos - tape.cur_s[k] > 256u) {
            uint32_t stride = tape.stride[k] ? tape.stride[k] : TAPE_REV_BLK;
            uint32_t cp = pos / stride;
            if (cp >= TAPE_SEEK_N)
                cp = TAPE_SEEK_N - 1u;
            tape.cur_s[k] = cp * stride;
            p = tape.seek_pred[k][cp];
            ix = tape.seek_idx[k][cp];
        }
        while (tape.cur_s[k] <= pos) {
            val = tape_ima_step(k, data, tape.cur_s[k], &p, &ix);
            tape.cur_s[k]++;
        }
    }
    tape.pred[k] = (int16_t)p;
    tape.idx[k] = (uint8_t)ix;
    return val;
}

/* Request bounce into USR slot 0..3. Returns 0 if overwrite confirmation is required first. */
static int tape_request_bounce(uint32_t slot)
{
    if (slot >= TAPE_NTRK)
        return 0;
    if (tape.seen_gen != smp_user_gen)
        tape_scan();
    if (tape.has_audio[slot] && !tape.is_tape[slot] && tape.overwrite_arm != slot + 1u) {
        tape.overwrite_arm = (uint8_t)(slot + 1u);
        return 0;
    }
    tape.overwrite_arm = 0;
    tape.play = 0;
    tape.bounce_req = (uint8_t)(slot + 1u);
    return 1;
}

static void tape_toggle_play(void)
{
    uint32_t k;
    if (tape.seen_gen != smp_user_gen)
        tape_scan();
    if (!tape.max_n)
        return;
    tape.play ^= 1u;
    if (tape.play) {
        for (k = 0; k < TAPE_NTRK; k++)
            tape.rev_blk_start[k] = 0xFFFFFFFFu;
    }
}

/* Called inside fx.c mix_block() right before djf_process(). */
static void tape_mix(int32_t *ml, int32_t *mr, uint32_t n)
{
    uint32_t i, k, step_q8, max_q8;
    if (tape.seen_gen != smp_user_gen)
        tape_scan();
    if (!tape.play || !tape.max_n)
        return;
    /* Base rate 22050 Hz at 44100 Hz output = +128 Q8/sample; half-speed = +64 Q8/sample */
    step_q8 = tape.half ? 64u : 128u;
    max_q8 = tape.max_n << 8;
    for (i = 0; i < n; i++) {
        uint32_t head22 = tape.pos_q8 >> 8;
        int32_t acc = 0;
        for (k = 0; k < TAPE_NTRK; k++) {
            uint32_t pos;
            if (!tape.has_audio[k] || (tape.mute & (1u << k)))
                continue;
            pos = tape.is_lofi[k] ? (head22 >> 1) : head22;
            if (pos >= tape.trk_n[k])
                continue;
            acc += tape.rev ? tape_sample_at_rev(k, pos) : tape_sample_at_fwd(k, pos);
        }
        /* Gentle tape bus mix headroom (Q15) */
        acc = (acc * 3) >> 2;
        ml[i] += acc;
        mr[i] += acc;
        if (tape.rev) {
            if (tape.pos_q8 <= step_q8) {
                tape.pos_q8 = max_q8 > step_q8 ? max_q8 - step_q8 : 0u;
                for (k = 0; k < TAPE_NTRK; k++)
                    tape.rev_blk_start[k] = 0xFFFFFFFFu;
            } else {
                tape.pos_q8 -= step_q8;
            }
        } else {
            tape.pos_q8 += step_q8;
            if (tape.pos_q8 >= max_q8) {
                tape.pos_q8 = 0u;
                for (k = 0; k < TAPE_NTRK; k++)
                    tape_rewind_trk(k);
            }
        }
    }
}
