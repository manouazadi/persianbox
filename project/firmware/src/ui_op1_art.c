/* SPDX-License-Identifier: GPL-3.0-only */
/* PersianBox 1.1.0: OP-1 vector UI & whimsical pure-integer Persian graphics
 * for the M-VAVE FM-1 240x240 LCD (canvas 240 x H_GRAPH). Zero floats, 0 B extra RAM. */

static inline uint16_t op1_col(uint32_t idx) { return UI_COL[idx & 3u]; }
static inline uint16_t op1_dim(uint32_t idx) { return UI_DIM[idx & 3u]; }

/* Compact OP-1 thin 4-color 220° arc gauge rendered inside each 55 px footer column. */
UI_SMALL static void op1_draw_arc_col(int32_t cx, int32_t cy, int32_t r, int32_t ratio, uint16_t c, uint16_t dim)
{
    int32_t a0 = 155, sweep = 230, ae;
    if (ratio < 0)
        return;
    if (ratio > 1000)
        ratio = 1000;
    ae = a0 + (sweep * ratio) / 1000;
    cv_arc(cx, cy, r, a0, a0 + sweep, dim);
    if (ratio > 8)
        cv_arc(cx, cy, r, a0, ae, c);
    {
        int32_t dx = cx + ((r * cv_cosdeg(ae) + 8192) >> 14);
        int32_t dy = cy + ((r * cv_sindeg(ae) + 8192) >> 14);
        cv_disk(dx, dy, 1, c);
    }
}

/* Faint dotted grid background shared by OP-1 oscilloscope/envelope screens. */
UI_SMALL static void op1_draw_grid(void)
{
    int32_t x, y;
    for (x = 12; x < 236; x += 24)
        for (y = 8; y < 96; y += 16)
            cv_pset(x, y, C_LINE);
}

/* 1. OP-1 4-Color ADSR Envelope Curve (K1 Atk, K2 Dec, K3 Sus, K4 Rel) */
UI_SMALL static void op1_draw_adsr(const track_t *t)
{
    int32_t a = 8 + t->p[P_ATK] * 48 / 127;
    int32_t d = 10 + t->p[P_DEC] * 48 / 127;
    int32_t r = 10 + t->p[P_REL] * 56 / 127;
    int32_t top = 12, bot = 78, sus = t->p[P_SUS] * 1000 / 127;
    int32_t x0 = 10, x1 = x0 + a, x2 = x1 + d, x3 = 230 - r;
    int32_t ysus = bot - sus * (bot - top) / 1000;
    int32_t i, px, py, e = 32768;
    if (x2 > x3 - 10)
        x2 = x3 - 10;
    op1_draw_grid();
    /* Attack (K1 turquoise) */
    cv_line(x0, bot, x1, top, op1_col(0));
    /* Decay (K2 crimson, exponential) */
    px = x1;
    py = top;
    for (i = 1; i <= (x2 - x1); i++) {
        int32_t lvl, nx, ny;
        e = (e * (32768 - 150733 / (x2 - x1 > 1 ? x2 - x1 : 1))) >> 15;
        lvl = sus + (1000 - sus) * e / 32768;
        nx = x1 + i;
        ny = bot - lvl * (bot - top) / 1000;
        cv_line(px, py, nx, ny, op1_col(1));
        px = nx;
        py = ny;
    }
    /* Sustain (K3 gold) */
    cv_line(x2, ysus, x3, ysus, op1_col(2));
    /* Release (K4 emerald, exponential) */
    e = 32768;
    px = x3;
    py = ysus;
    for (i = 1; i <= r; i++) {
        int32_t lvl, nx, ny;
        e = (e * (32768 - 150733 / (r > 1 ? r : 1))) >> 15;
        lvl = sus * e / 32768;
        nx = x3 + i;
        ny = bot - lvl * (bot - top) / 1000;
        cv_line(px, py, nx, ny, op1_col(3));
        px = nx;
        py = ny;
    }
    cv_disk(x0, bot, 2, op1_col(0));
    cv_disk(x1, top, 3, op1_col(0));
    cv_disk(x2, ysus, 3, op1_col(1));
    cv_disk(x3, ysus, 3, op1_col(2));
    cv_disk(230, bot, 2, op1_col(3));
    cv_text(10, 82, &FONT_S, "A", op1_col(0));
    cv_text(68, 82, &FONT_S, "D", op1_col(1));
    cv_text(128, 82, &FONT_S, "S", op1_col(2));
    cv_text(192, 82, &FONT_S, "R", op1_col(3));
}

/* 2. Whimsical Persian Peacock (Simurgh) for FX, Delay & Reverb (like OP-1 CWO cow!) */
UI_SMALL static void op1_draw_peacock_fx(const track_t *t)
{
    int32_t cx = 120, cy = 62;
    int32_t fan = 30 + (song.g[G_RSIZE] + t->p[P_REV]) * 26 / 254;
    int32_t pulse = (int32_t)((ui.frame / 2u) & 63u);
    int32_t i, n_f = 9;
    char buf[16];
    /* Fanning tail feathers driven by Reverb size & Delay feedback */
    for (i = 0; i < n_f; i++) {
        int32_t deg = 195 + i * 19;
        int32_t sway = (cv_sin64(pulse + i * 5) * (1 + song.g[G_DFDBK] / 40)) >> 14;
        int32_t r = fan + ((i == 4) ? 8 : (i == 3 || i == 5) ? 4 : 0);
        int32_t fx = cx + ((r * cv_cosdeg(deg + sway)) >> 14);
        int32_t fy = cy + ((r * cv_sindeg(deg + sway)) >> 14);
        cv_line(cx, cy, fx, fy, (i & 1) ? op1_col(0) : op1_col(3));
        cv_circle(fx, fy, 4, op1_col(2));
        cv_disk(fx, fy, 1, (i & 1) ? op1_col(1) : op1_col(0));
    }
    /* Peacock body, graceful neck, head, beak & royal crown */
    cv_disk(cx, cy + 4, 8, op1_col(0));
    cv_circle(cx, cy + 4, 9, op1_col(2));
    cv_line(cx, cy - 3, cx, cy - 16, op1_col(0));
    cv_disk(cx, cy - 19, 4, op1_col(0));
    cv_pset(cx + 1, cy - 20, C_BLACK);
    cv_line(cx + 4, cy - 19, cx + 8, cy - 17, op1_col(2));
    /* Crest plumes */
    cv_line(cx, cy - 23, cx - 3, cy - 29, op1_col(2));
    cv_line(cx, cy - 23, cx + 1, cy - 30, op1_col(2));
    cv_line(cx, cy - 23, cx + 4, cy - 28, op1_col(2));
    cv_pset(cx - 3, cy - 29, op1_col(1));
    cv_pset(cx + 1, cy - 30, op1_col(0));
    cv_pset(cx + 4, cy - 28, op1_col(3));
    /* Legs */
    cv_line(cx - 3, cy + 13, cx - 5, cy + 22, op1_col(2));
    cv_line(cx + 3, cy + 13, cx + 5, cy + 22, op1_col(2));
    /* Telemetry labels */
    str_cpy(buf, "DLY ", sizeof buf);
    fmt_int(buf + 4, t->p[P_DLY]);
    cv_text(6, 76, &FONT_S, buf, op1_col(2));
    str_cpy(buf, "REV ", sizeof buf);
    fmt_int(buf + 4, t->p[P_REV]);
    cv_text(172, 76, &FONT_S, buf, op1_col(3));
    cv_text(6, 4, &FONT_S, "SIMURGH", op1_col(0));
    if (song.g[G_DUST] > 10) {
        cv_pset(24 + (int32_t)(ui.frame * 7u % 36u), 24, op1_col(2));
        cv_pset(196 - (int32_t)(ui.frame * 5u % 28u), 30, op1_col(1));
    }
}

/* 3. Pomegranate Drive miniature icon */
UI_SMALL static void op1_draw_pomegranate(int32_t cx, int32_t cy, int32_t dist)
{
    int32_t sp = 1 + dist / 32, i;
    cv_circle(cx, cy, 11, op1_col(1));
    cv_disk(cx - 3, cy - 2, 1, op1_col(1));
    cv_disk(cx + 3, cy - 1, 1, op1_col(1));
    cv_disk(cx, cy + 4, 1, op1_col(1));
    /* Crown */
    cv_line(cx - 4, cy - 11, cx - 6, cy - 16, op1_col(2));
    cv_line(cx - 6, cy - 16, cx, cy - 13, op1_col(2));
    cv_line(cx, cy - 13, cx + 6, cy - 16, op1_col(2));
    cv_line(cx + 6, cy - 16, cx + 4, cy - 11, op1_col(2));
    if (dist > 8) {
        for (i = 0; i < sp; i++) {
            int32_t ang = i * 90 + (int32_t)(ui.frame * 3u % 90u);
            int32_t rx = cx + ((16 * cv_cosdeg(ang)) >> 14);
            int32_t ry = cy + ((16 * cv_sindeg(ang)) >> 14);
            cv_pset(rx, ry, op1_col(2));
        }
    }
}

/* 4. 3D Wireframe Persian Iwan Arch + Hexagonal Prism + Pyramid (Filter / EQ / Insert) */
UI_SMALL static void op1_draw_dome_eq(const track_t *t)
{
    int32_t low = t->p[P_TFLT] < 0 ? 18 - t->p[P_TFLT] / 3 : 16;
    int32_t mid = 18 + t->p[P_IMIX] / 6;
    int32_t high = t->p[P_TFLT] > 0 ? 18 + t->p[P_TFLT] / 3 : 16;
    int32_t by = 78;
    /* Left: Pointed Persian Iwan Arch (LOW) */
    cv_line(26, by, 26, by - low, op1_col(0));
    cv_line(62, by, 62, by - low, op1_col(0));
    cv_line(26, by - low, 44, by - low - 18, op1_col(0));
    cv_line(62, by - low, 44, by - low - 18, op1_col(0));
    cv_line(26, by, 34, by - 6, op1_dim(0));
    cv_line(62, by, 70, by - 6, op1_dim(0));
    cv_line(70, by - 6, 70, by - low - 6, op1_dim(0));
    cv_line(70, by - low - 6, 52, by - low - 24, op1_dim(0));
    cv_line(44, by - low - 18, 52, by - low - 24, op1_col(0));
    /* Inner arch opening */
    cv_line(36, by, 36, by - 14, op1_col(0));
    cv_line(52, by, 52, by - 14, op1_col(0));
    cv_line(36, by - 14, 44, by - 22, op1_col(0));
    cv_line(52, by - 14, 44, by - 22, op1_col(0));
    /* Center: Hexagonal Wireframe Prism (MID) */
    cv_line(102, by, 134, by, op1_col(1));
    cv_line(96, by - 6, 102, by, op1_col(1));
    cv_line(140, by - 6, 134, by, op1_col(1));
    cv_line(102, by - mid - 12, 134, by - mid - 12, op1_col(1));
    cv_line(96, by - mid - 18, 102, by - mid - 12, op1_col(1));
    cv_line(140, by - mid - 18, 134, by - mid - 12, op1_col(1));
    cv_line(102, by - mid - 12, 102, by, op1_col(1));
    cv_line(134, by - mid - 12, 134, by, op1_col(1));
    cv_line(96, by - mid - 18, 96, by - 6, op1_dim(1));
    cv_line(140, by - mid - 18, 140, by - 6, op1_dim(1));
    /* Right: Wireframe Pyramid (HIGH) */
    cv_line(174, by, 214, by, op1_col(3));
    cv_line(174, by, 194, by - high - 22, op1_col(3));
    cv_line(214, by, 194, by - high - 22, op1_col(3));
    cv_line(184, by - 8, 194, by - high - 22, op1_dim(3));
    cv_line(174, by, 184, by - 8, op1_dim(3));
    cv_line(214, by, 184, by - 8, op1_dim(3));
    cv_text(30, 84, &FONT_S, "LOW", op1_col(0));
    cv_text(105, 84, &FONT_S, "MID", op1_col(1));
    cv_text(178, 84, &FONT_S, "HIGH", op1_col(3));
    if (t->p[P_DIST] > 12)
        op1_draw_pomegranate(214, 24, t->p[P_DIST]);
}

/* 5. Animated Persian Instruments on EDIT 1 / EDIT 2 */
UI_SMALL static void op1_draw_instrument(const track_t *t)
{
    uint32_t ph = ui.frame * 2u;
    int32_t i;
    int32_t is_wind = (t->eng_req == 5u || (t->eng_req == 4u && t->preset == 3u) ||
                       (t->eng_req == ENGI_PHYS && t->preset >= 12u && t->preset <= 15u));
    int32_t is_bow = (t->eng_req == 4u && t->preset == 5u) ||
                     (t->eng_req == ENGI_PHYS && t->preset >= 8u && t->preset <= 11u);
    int32_t is_sntr = (t->eng_req == 4u && t->preset == 2u) ||
                      (t->eng_req == ENGI_PHYS && t->preset == 2u) || t->eng_req == ENGI_FM6;

    if (is_wind) {
        /* Persian Reed Ney with golden breath rings */
        cv_text(8, 6, &FONT_S, "NEY WIND", op1_col(2));
        cv_line(26, 68, 190, 26, op1_col(2));
        cv_line(28, 76, 192, 34, op1_col(2));
        for (i = 0; i < 6; i++) {
            int32_t hx = 62 + i * 20;
            int32_t hy = 62 - i * 5;
            cv_circle(hx, hy, 2, op1_col(0));
        }
        /* Expanding breath waves */
        for (i = 0; i < 3; i++) {
            int32_t r = 6 + ((int32_t)(ui.frame + i * 10u) % 24);
            cv_arc(198, 28, r, -50, 50, (i & 1) ? op1_col(0) : op1_col(3));
        }
    } else if (is_sntr) {
        /* Trapezoid Santur with bouncing mezrab mallets */
        int32_t mx = 100 + ((cv_sin64((int32_t)ph) * 40) >> 14);
        int32_t my = 42 - ((cv_cos64((int32_t)ph * 2) * 14) >> 14);
        cv_text(8, 6, &FONT_S, "SANTUR", op1_col(2));
        cv_line(34, 78, 206, 78, op1_col(2));
        cv_line(60, 28, 180, 28, op1_col(2));
        cv_line(34, 78, 60, 28, op1_col(2));
        cv_line(206, 78, 180, 28, op1_col(2));
        for (i = 0; i < 7; i++) {
            int32_t y = 34 + i * 6;
            int32_t x0 = 58 - i * 3;
            int32_t x1 = 182 + i * 3;
            cv_line(x0, y, x1, y, (i & 1) ? op1_col(0) : op1_dim(0));
        }
        cv_line(mx - 22, my + 24, mx, my, op1_col(1));
        cv_disk(mx, my, 3, op1_col(2));
    } else if (is_bow) {
        /* Kamancheh spike fiddle with moving bow */
        int32_t bx = 86 + ((cv_sin64((int32_t)ph) * 34) >> 14);
        cv_text(8, 6, &FONT_S, "KAMANCHEH", op1_col(0));
        cv_circle(120, 62, 22, op1_col(2));
        cv_circle(120, 62, 16, op1_dim(0));
        cv_line(120, 14, 120, 92, op1_col(2));
        cv_line(116, 18, 116, 80, op1_col(0));
        cv_line(124, 18, 124, 80, op1_col(0));
        cv_line(bx - 42, 48, bx + 42, 44, op1_col(1));
    } else {
        /* Persian Tar double-bowl lute with vibrating strings */
        int32_t vib = song.playing ? ((cv_sin64((int32_t)(ui.frame * 6u)) * 3) >> 14) : 0;
        cv_text(8, 6, &FONT_S, "PERSIAN TAR", op1_col(0));
        /* Figure-8 mulberry soundbox */
        cv_circle(54, 58, 22, op1_col(0));
        cv_circle(92, 54, 16, op1_col(0));
        /* Long fretted neck & pegbox */
        cv_line(106, 48, 200, 34, op1_col(2));
        cv_line(108, 58, 202, 44, op1_col(2));
        cv_rect(200, 30, 22, 16, op1_col(2));
        /* Vibrating strings */
        for (i = 0; i < 3; i++) {
            int32_t y0 = 52 + i * 3, y1 = 36 + i * 3;
            cv_line(40, y0, 120, (y0 + y1) / 2 + vib * (i - 1), op1_col(i == 1 ? 2 : 0));
            cv_line(120, (y0 + y1) / 2 + vib * (i - 1), 202, y1, op1_col(i == 1 ? 2 : 0));
        }
        cv_disk(206, 28, 2, op1_col(1));
        cv_disk(216, 26, 2, op1_col(3));
    }
    /* Mini frequency / macro bar strip along bottom */
    for (i = 0; i < 4; i++) {
        int32_t bx = 18 + i * 56;
        int32_t w = 8 + (t->p[P_E0 + i] * 36) / 127;
        cv_rect(bx, 90, 44, 3, C_LINE);
        cv_rect(bx, 89, w, 5, op1_col((uint32_t)i));
    }
}

/* 6. Whimsical Caravan Camel walking across an LFO sine-wave dune */
UI_SMALL static void op1_draw_camel_lfo(const track_t *t)
{
    int32_t x, cy_mid = 66, freq = 1 + t->p[P_LRATE] / 28;
    int32_t phase = (int32_t)(ui.frame * (1u + (uint32_t)t->p[P_LRATE] / 32u));
    int32_t cx = 36 + (int32_t)((ui.frame / 2u) % 168u);
    int32_t dune_y = cy_mid - ((cv_sin64((cx * freq / 4) + phase) * 14) >> 14);
    int32_t bob = (int32_t)((ui.frame / 3u) & 1u);
    /* Persian night sky stars & sun */
    cv_circle(204, 22, 9, op1_col(2));
    cv_pset(36, 18, op1_col(2));
    cv_pset(92, 14, op1_col(0));
    cv_pset(148, 24, op1_col(3));
    /* Glowing sine dune */
    for (x = 4; x < 236; x += 2) {
        int32_t y = cy_mid - ((cv_sin64((x * freq / 4) + phase) * 14) >> 14);
        cv_pset(x, y, op1_col(2));
        cv_pset(x, y + 1, op1_dim(2));
    }
    /* Minimalist walking camel silhouette */
    cv_disk(cx, dune_y - 16 - bob, 5, op1_col(0));        /* hump */
    cv_line(cx - 10, dune_y - 12, cx + 10, dune_y - 12, op1_col(0));
    cv_line(cx + 10, dune_y - 12, cx + 16, dune_y - 22, op1_col(0)); /* neck */
    cv_disk(cx + 18, dune_y - 23, 3, op1_col(0));         /* head */
    cv_line(cx - 8, dune_y - 11, cx - 10 + bob * 3, dune_y - 2, op1_col(0));
    cv_line(cx - 3, dune_y - 11, cx - 1 - bob * 3, dune_y - 2, op1_col(0));
    cv_line(cx + 5, dune_y - 11, cx + 7 - bob * 3, dune_y - 2, op1_col(0));
    cv_line(cx + 9, dune_y - 11, cx + 11 + bob * 3, dune_y - 2, op1_col(0));
    cv_text(6, 4, &FONT_S, "CARAVAN LFO", op1_col(0));
}

/* 7. Shaking Tombak & Daf frame drum for SEQ / Drums */
UI_SMALL static void op1_draw_perc_seq(const track_t *t)
{
    int32_t shake = (song.playing && (t->seq_idx & 1u) == 0u) ? 2 : 0;
    int32_t tx = 66 + shake, dx = 166 - shake, i;
    int32_t len = t->p[P_SLEN] >= 1 ? t->p[P_SLEN] : 16;
    cv_text(6, 4, &FONT_S, "TOMBAK/DAF", op1_col(2));
    /* Tombak goblet drum */
    cv_circle(tx, 26, 14, op1_col(2));
    cv_line(tx - 14, 26, tx - 8, 56, op1_col(2));
    cv_line(tx + 14, 26, tx + 8, 56, op1_col(2));
    cv_line(tx - 8, 56, tx - 14, 68, op1_col(2));
    cv_line(tx + 8, 56, tx + 14, 68, op1_col(2));
    cv_line(tx - 14, 68, tx + 14, 68, op1_col(2));
    /* Daf frame drum with shimmering rings */
    cv_circle(dx, 42, 24, op1_col(0));
    cv_circle(dx, 42, 19, op1_dim(0));
    for (i = 0; i < 6; i++) {
        int32_t rx = dx + ((22 * cv_cosdeg(i * 60 + shake * 10)) >> 14);
        int32_t ry = 42 + ((22 * cv_sindeg(i * 60 + shake * 10)) >> 14);
        cv_circle(rx, ry, 2, op1_col(2));
    }
    if (shake) {
        cv_arc(tx, 26, 20, 150, 210, op1_col(1));
        cv_arc(dx, 42, 30, -30, 30, op1_col(3));
    }
    /* Step indicator dots across bottom */
    for (i = 0; i < 16 && i < len; i++) {
        int32_t px = 14 + i * 14;
        int32_t on = is_drum(t) ? (dstep_mask(&t->dstep[i]) != 0u) : (t->step[i].n > 0u);
        int32_t cur = song.playing && ((int32_t)(t->seq_idx % (uint32_t)len) == i);
        cv_disk(px, 86, cur ? 4 : on ? 3 : 1, cur ? op1_col(2) : on ? op1_col(0) : C_LINE);
    }
}

/* 8. Isfahan Minaret & Mosque Dome Skyline (GLOBAL / TEMPO) */
UI_SMALL static void op1_draw_skyline_glo(void)
{
    int32_t by = 82, blink = (int32_t)(song.playing ? (ui.frame / 8u) : 0u);
    char buf[16];
    /* Ground horizon */
    cv_line(8, by, 232, by, op1_col(2));
    /* Left & right minarets */
    cv_rect(28, 28, 12, by - 28, op1_col(0));
    cv_rect(24, 24, 20, 5, op1_col(2));
    cv_rect(76, 28, 12, by - 28, op1_col(0));
    cv_rect(72, 24, 20, 5, op1_col(2));
    /* Central Iwan Arch */
    cv_rect(40, 42, 36, by - 42, op1_dim(0));
    cv_line(46, by, 46, 56, op1_col(2));
    cv_line(70, by, 70, 56, op1_col(2));
    cv_line(46, 56, 58, 44, op1_col(2));
    cv_line(70, 56, 58, 44, op1_col(2));
    /* Turquoise Mosque Dome */
    cv_arc(162, 60, 28, 180, 360, op1_col(3));
    cv_line(162, 32, 162, 20, op1_col(2));
    cv_rect(134, 60, 56, by - 60, op1_col(3));
    /* Blinking arcade windows */
    cv_rect(32, 40, 4, 4, (blink & 1) ? op1_col(2) : op1_dim(0));
    cv_rect(80, 40, 4, 4, (blink & 1) ? op1_dim(0) : op1_col(2));
    cv_rect(146, 68, 6, 8, (blink & 2) ? op1_col(2) : op1_col(0));
    cv_rect(170, 68, 6, 8, (blink & 2) ? op1_col(0) : op1_col(2));
    /* Tempo readout & Shamseh star */
    cv_circle(214, 24, 8, op1_col(2));
    cv_line(204, 24, 224, 24, op1_col(2));
    cv_line(214, 14, 214, 34, op1_col(2));
    str_cpy(buf, "BPM ", sizeof buf);
    fmt_int(buf + 4, song.g[G_BPM]);
    cv_text(100, 10, &FONT_S, buf, op1_col(2));
    cv_text(100, 26, &FONT_S, "ISFAHAN", op1_col(0));
}

/* 9. OP-1 Signal-Flow Block Diagram (MASTER) */
UI_SMALL static void op1_draw_flow_master(void)
{
    static const char *const L[5] = {"OSC", "FLT", "FX", "DRV", "OUT"};
    int32_t i;
    cv_text(8, 6, &FONT_S, "SIGNAL FLOW", op1_col(0));
    for (i = 0; i < 5; i++) {
        int32_t x = 8 + i * 46;
        cv_rect(x, 38, 36, 24, op1_dim((uint32_t)i));
        cv_rect(x, 38, 36, 2, op1_col((uint32_t)i));
        cv_text(x + 7, 43, &FONT_S, L[i], C_WHITE);
        if (i < 4) {
            cv_line(x + 36, 50, x + 46, 50, op1_col(2));
            cv_pset(x + 43, 47, op1_col(2));
            cv_pset(x + 43, 53, op1_col(2));
        }
    }
    cv_line(16, 78, 224, 78, op1_dim(0));
    cv_disk(20 + (int32_t)((ui.frame * 4u) % 200u), 78, 3, op1_col(2));
}

/* 10. Iconic OP-1 Dual Spinning Cassette Reels with Persian Shamseh hubs (GR_TAPE) */
UI_SMALL static void op1_draw_tape(void)
{
    int32_t ang = (int32_t)((tape.pos_q8 >> 11) * 5u);
    int32_t lcx = 64, rcx = 176, cy = 34, i;
    uint32_t sec = (tape.pos_q8 >> 8) / 22050u;
    uint32_t tot = tape.max_n / 22050u;
    char tbuf[16];

    if (tape.seen_gen != smp_user_gen)
        tape_scan();
    if (tape.rev)
        ang = -ang;
    /* Reels */
    cv_circle(lcx, cy, 24, op1_col(0));
    cv_circle(lcx, cy, 10, C_WHITE);
    cv_circle(rcx, cy, 24, op1_col(0));
    cv_circle(rcx, cy, 10, C_WHITE);
    for (i = 0; i < 6; i++) {
        int32_t d = ang + i * 60;
        cv_line(lcx, cy, lcx + ((18 * cv_cosdeg(d)) >> 14), cy + ((18 * cv_sindeg(d)) >> 14), op1_col(2));
        cv_line(rcx, cy, rcx + ((18 * cv_cosdeg(d)) >> 14), cy + ((18 * cv_sindeg(d)) >> 14), op1_col(2));
    }
    /* Tape ribbon path */
    cv_line(lcx + 20, cy + 16, rcx - 20, cy + 16, op1_col(2));
    cv_disk(lcx + 22, cy + 18, 3, op1_col(0));
    cv_disk(rcx - 22, cy + 18, 3, op1_col(0));

    /* Counter & Mode pills */
    str_cpy(tbuf, "00:00", sizeof tbuf);
    tbuf[0] = (char)('0' + (sec / 60u) / 10u);
    tbuf[1] = (char)('0' + (sec / 60u) % 10u);
    tbuf[3] = (char)('0' + (sec % 60u) / 10u);
    tbuf[4] = (char)('0' + (sec % 60u) % 10u);
    cv_text(98, 6, &FONT_S, tbuf, tape.play ? op1_col(3) : C_WHITE);
    if (tape.lofi)
        cv_text(96, 22, &FONT_S, "LO-FI", op1_col(1));
    else
        cv_text(98, 22, &FONT_S, "HI-FI", op1_col(0));
    if (tape.half)
        cv_text(92, 36, &FONT_S, "0.5X", op1_col(2));
    if (tape.rev)
        cv_text(126, 36, &FONT_S, "REV", op1_col(1));
    (void)tot;

    /* 4 Horizontal Colored Tape Track Lanes */
    for (i = 0; i < 4; i++) {
        int32_t y = 60 + i * 9;
        uint16_t tc = (tape.mute & (1u << i)) ? C_LINE : op1_col((uint32_t)i);
        cv_rect(12, y, 216, 6, C_BLACK);
        if (tape.has_audio[i]) {
            cv_rect(12, y + 2, 216, 2, tc);
            if (tape.sel == i)
                cv_rect(10, y, 3, 6, C_WHITE);
        } else {
            cv_rect(12, y + 3, 216, 1, C_LINE);
        }
    }
    /* Playhead needle */
    if (tape.max_n) {
        int32_t px = 12 + (int32_t)(((tape.pos_q8 >> 8) * 216u) / tape.max_n);
        cv_line(px, 57, px, 96, C_WHITE);
    }
    if (tape.overwrite_arm)
        cv_text(52, 46, &FONT_S, "CONFIRM OVERWRITE", op1_col(1));
}
