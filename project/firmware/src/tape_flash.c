/* SPDX-License-Identifier: GPL-3.0-only */
/* PersianBox 1.1.0: Standalone offline 4-track tape bounce worker.
 * Renders mix_block() into 4 KB sector chunks encoded as standard FSMP IMA ADPCM
 * directly into USR1..USR4 flash (fl_erase4k_quiet / fl_write). Zero floats. */

static uint32_t tape_crc_upd(uint32_t crc, uint8_t b)
{
    uint32_t i;
    crc ^= b;
    for (i = 0; i < 8u; i++)
        crc = (crc & 1u) ? (crc >> 1) ^ 0xEDB88320u : (crc >> 1);
    return crc;
}

static uint8_t tape_ima_enc_nib(int32_t sample, int32_t *pred, int32_t *idx)
{
    int32_t diff = sample - *pred;
    int32_t st = IMA_STEP[(uint32_t)*idx <= 88u ? *idx : 88u];
    uint8_t code = 0;
    int32_t vpdiff = st >> 3;
    if (diff < 0) {
        code = 8u;
        diff = -diff;
    }
    if (diff >= st) {
        code |= 4u;
        diff -= st;
        vpdiff += st;
    }
    if (diff >= (st >> 1)) {
        code |= 2u;
        diff -= (st >> 1);
        vpdiff += (st >> 1);
    }
    if (diff >= (st >> 2)) {
        code |= 1u;
        vpdiff += (st >> 2);
    }
    *pred = (code & 8u) ? (*pred - vpdiff) : (*pred + vpdiff);
    if (*pred > 32767)
        *pred = 32767;
    else if (*pred < -32768)
        *pred = -32768;
    *idx += IMA_IDX[code & 7u];
    if (*idx < 0)
        *idx = 0;
    else if (*idx > 88)
        *idx = 88;
    return code;
}

static void tape_erase_slot(uint32_t slot)
{
    uint32_t took = 0;
    if (slot >= TAPE_NTRK)
        return;
    tape.play = 0;
    fl_erase4k_quiet(SMP_USER_OFF(slot), &took);
    smp_user_scan(slot);
    tape_scan();
    tape.msg_done = 6u;
}

static void tape_bounce_slot_safe(uint32_t slot)
{
    static uint8_t sec0[4096] __attribute__((aligned(4)));
    static uint8_t sec[4096] __attribute__((aligned(4)));
    static int32_t blk[CTL * 2];
    const uint32_t max_bytes = SMP_USER_SIZE - SMP_USER_DATA;
    uint32_t dec = tape.lofi ? 4u : 2u;
    uint32_t bpm = song.g[G_BPM] >= 40 ? (uint32_t)song.g[G_BPM] : 90u;
    uint32_t target_s = (44100u * 60u * 16u) / (bpm * dec);
    uint32_t max_s = max_bytes * 2u;
    uint32_t written = 0, sec_idx = 0, sec_pos = SMP_USER_DATA;
    uint32_t s_idx = 0, out_idx = 0, crc = 0xFFFFFFFFu;
    uint32_t fl_off = SMP_USER_OFF(slot), took = 0, i;
    int32_t pred = 0, idx = 0, nib_lo = 0, have_lo = 0;
    uint8_t saved_play = song.playing;
    smp_user_hdr_t *h = (smp_user_hdr_t *)sec0;

    if (slot >= TAPE_NTRK)
        return;
    if (target_s > max_s)
        target_s = max_s;
    if (target_s < 4096u)
        target_s = 4096u;
    target_s &= ~1u;

    memset(sec0, 0, sizeof sec0);
    memset(sec, 0xFF, sizeof sec);
    tape.play = 0;
    song.playing = 1;

    while (out_idx < target_s) {
        mix_block(blk, CTL);
        for (i = 0; i < CTL && out_idx < target_s; i++) {
            s_idx++;
            if (s_idx >= dec) {
                int32_t mono = (blk[2u * i] + blk[2u * i + 1u]) >> 1;
                uint8_t nib = tape_ima_enc_nib(mono, &pred, &idx);
                s_idx = 0;
                out_idx++;
                if (!have_lo) {
                    nib_lo = nib;
                    have_lo = 1;
                } else {
                    uint8_t byte = (uint8_t)(nib_lo | (nib << 4));
                    have_lo = 0;
                    crc = tape_crc_upd(crc, byte);
                    if (sec_idx == 0u)
                        sec0[sec_pos++] = byte;
                    else
                        sec[sec_pos++] = byte;
                    written++;
                    if (sec_pos >= 4096u) {
                        if (sec_idx > 0u) {
                            fl_erase4k_quiet(fl_off + sec_idx * 4096u, &took);
                            fl_write(fl_off + sec_idx * 4096u, sec, 4096u);
                        }
                        sec_idx++;
                        sec_pos = 0u;
                        memset(sec, 0xFF, sizeof sec);
                    }
                }
            }
        }
    }
    song.playing = saved_play;

    if (sec_idx > 0u && sec_pos > 0u) {
        fl_erase4k_quiet(fl_off + sec_idx * 4096u, &took);
        fl_write(fl_off + sec_idx * 4096u, sec, 4096u);
    }

    h->magic = SMP_USER_MAGIC;
    h->version = 1u;
    h->nz = 1u;
    h->name[0] = 'T';
    h->name[1] = 'A';
    h->name[2] = 'P';
    h->name[3] = 'E';
    h->name[4] = (char)('1' + slot);
    h->name[5] = 0;
    h->data_len = written;
    h->crc = ~crc;
    h->zone[0].off = 0u;
    h->zone[0].n = written * 2u;
    h->zone[0].ls = 0u;
    h->zone[0].le = written * 2u - 1u;
    h->zone[0].rate = tape.lofi ? 16384u : 32768u;
    h->zone[0].root16 = 60 * 16;
    h->zone[0].pred = 0;
    h->zone[0].idx = 0;
    h->zone[0].lo = 0;
    h->zone[0].hi = 127;
    h->zone[0].looped = 0;

    fl_erase4k_quiet(fl_off, &took);
    fl_write(fl_off, sec0, 4096u);
    smp_user_scan(slot);
    tape_scan();
    tape.msg_done = (uint8_t)(slot + 1u);
}

static void tape_service(void)
{
    if (tape.erase_req) {
        uint32_t s = (uint32_t)(tape.erase_req - 1u);
        tape.erase_req = 0;
        tape_erase_slot(s);
    }
    if (tape.bounce_req) {
        uint32_t s = (uint32_t)(tape.bounce_req - 1u);
        tape.bounce_req = 0;
        tape_bounce_slot_safe(s);
    }
}
