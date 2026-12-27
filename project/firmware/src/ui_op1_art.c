/* SPDX-License-Identifier: GPL-3.0-only */
/* PersianBox 1.1.0: Mockup-exact OP-1 pure-#000000 Persian neon graphics
 * for the M-VAVE FM-1 240x240 LCD (canvas 240 x 100 below G_OY=24).
 * Uses anti-aliased 16-color dynamic-palette RLE sprites (op1_art.h, 0 B RAM)
 * layered with pure-integer live vector overlays & dials (zero floats). */

#include "op1_art.h"

static inline uint16_t op1_col(uint32_t idx) { return UI_COL[idx & 3u]; }
static inline uint16_t op1_dim(uint32_t idx) { return UI_DIM[idx & 3u]; }

/* Blit a black-skip RLE sprite with dynamic recoloring onto active UI palette. */
UI_SMALL static void op1_blit_spr(const op1_spr_t *s, int32_t ox, int32_t oy)
{
    uint16_t pal[16];
    uint32_t k, i, px = 0u, w = s->w, h = s->h, total = w * h;
    pal[0] = 0u;
    for (k = 0u; k < 4u; k++) {
        pal[1u + k * 3u] = UI_COL[k];
        pal[2u + k * 3u] = UI_MID[k];
        pal[3u + k * 3u] = UI_DIM[k];
    }
    pal[13] = C_HI;
    pal[14] = rgb565_over(C_HI, 2u, 3u);
    pal[15] = rgb565_over(C_HI, 2u, 5u);

    for (i = 0u; i < s->len && px < total; i++) {
        uint8_t b = s->data[i];
        if (b & 0x80u) {
            px += (uint32_t)(b & 0x7Fu) + 1u;
        } else {
            uint32_t run = (uint32_t)((b >> 4) & 7u) + 1u;
            uint16_t c = pal[b & 0x0Fu];
            while (run-- && px < total) {
                int32_t x = ox + (int32_t)(px % w);
                int32_t y = oy + (int32_t)(px / w);
                if (x >= 0 && x < (int32_t)cv_w && y >= 0 && y < (int32_t)cv_h)
                    cv_pset(x, y, c);
                px++;
            }
        }
    }
}

/* Pure-integer dashed line (for 3D wireframe hidden back-edges). */
UI_SMALL static void op1_dline(int32_t x0, int32_t y0, int32_t x1, int32_t y1, uint16_t c)
{
    int32_t dx = x1 > x0 ? x1 - x0 : x0 - x1;
    int32_t sx = x0 < x1 ? 1 : -1;
    int32_t dy = y1 > y0 ? -(y1 - y0) : -(y0 - y1);
    int32_t sy = y0 < y1 ? 1 : -1;
    int32_t err = dx + dy, step = 0;
    for (;;) {
        if ((step & 3) < 2)
            cv_pset(x0, y0, c);
        if (x0 == x1 && y0 == y1)
            break;
        step++;
        {
            int32_t e2 = 2 * err;
            if (e2 >= dy) { err += dy; x0 += sx; }
            if (e2 <= dx) { err += dx; y0 += sy; }
        }
    }
}

/* Small 4-pointed Persian sparkle star */
UI_SMALL static void op1_spark(int32_t cx, int32_t cy, int32_t r, uint16_t c)
{
    cv_line(cx - r, cy, cx + r, cy, c);
    cv_line(cx, cy - r, cx, cy + r, c);
    if (r >= 4) {
        cv_pset(cx - 1, cy - 1, c);
        cv_pset(cx + 1, cy - 1, c);
        cv_pset(cx - 1, cy + 1, c);
        cv_pset(cx + 1, cy + 1, c);
    }
}

/* Crisp 1px hollow rectangle outline (cv_rect is filled). */
UI_SMALL static void op1_rect_o(int32_t x, int32_t y, int32_t w, int32_t h, uint16_t c)
{
    cv_rect(x, y, w, 1, c);
    cv_rect(x, y + h - 1, w, 1, c);
    cv_rect(x, y, 1, h, c);
    cv_rect(x + w - 1, y, 1, h, c);
}

/* Compact OP-1 semicircle arc dial gauge inside each 55 px footer column. */
UI_SMALL static void op1_draw_arc_col(int32_t cx, int32_t cy, int32_t r, int32_t ratio, uint16_t c, uint16_t dim)
{
    int32_t a0 = 180, sweep = 180, ae;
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
        cv_line(cx, cy, dx, dy, c);
        cv_disk(dx, dy, 1, c);
    }
}

/* Faint dotted grid background used ONLY on the ADSR envelope screen. */
UI_SMALL static void op1_draw_grid(void)
{
    int32_t x, y;
    for (x = 12; x < 236; x += 24)
        for (y = 8; y < 74; y += 16)
            cv_pset(x, y, C_LINE);
}

/* 1. OP-1 4-Color ADSR Envelope Curve inside crisp framed grid */
UI_SMALL static void op1_draw_adsr(const track_t *t)
{
    int32_t a = 12 + t->p[P_ATK] * 44 / 127;
    int32_t d = 12 + t->p[P_DEC] * 44 / 127;
    int32_t r = 12 + t->p[P_REL] * 50 / 127;
    int32_t top = 10, bot = 74, sus = t->p[P_SUS] * 1000 / 127;
    int32_t x0 = 12, x1 = x0 + a, x2 = x1 + d, x3 = 228 - r;
    int32_t ysus = bot - sus * (bot - top) / 1000;
    int32_t i, px, py, e = 32768;
    if (x2 > x3 - 10)
        x2 = x3 - 10;
    op1_rect_o(10, 6, 220, 70, C_LINE);
    op1_draw_grid();
    /* Attack (K1 cyan) */
    cv_line(x0, bot, x1, top, op1_col(0));
    /* Decay (K2 coral, exponential) */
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
    /* Release (K4 mint, exponential) */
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
    cv_disk(x1, top, 3, op1_col(1));
    cv_disk(x2, ysus, 3, op1_col(1));
    cv_disk(x3, ysus, 3, op1_col(2));
    cv_disk(228, bot, 2, op1_col(3));
    cv_text(14, 79, &FONT_S, "A", op1_col(0));
    cv_text(74, 79, &FONT_S, "D", op1_col(1));
    cv_text(134, 79, &FONT_S, "S", op1_col(2));
    cv_text(196, 79, &FONT_S, "R", op1_col(3));
    op1_draw_arc_col(40, 94, 7, t->p[P_ATK] * 1000 / 127, op1_col(0), op1_dim(0));
    op1_draw_arc_col(100, 94, 7, t->p[P_DEC] * 1000 / 127, op1_col(1), op1_dim(1));
    op1_draw_arc_col(160, 94, 7, t->p[P_SUS] * 1000 / 127, op1_col(2), op1_dim(2));
    op1_draw_arc_col(220, 94, 7, t->p[P_REL] * 1000 / 127, op1_col(3), op1_dim(3));
}

/* 2. Mockup-exact Persian Peacock (Simurgh) RLE sprite + live FX sparkles & dials */
UI_SMALL static void op1_draw_peacock_fx(const track_t *t)
{
    int32_t ox = (240 - (int32_t)OP1_SPR_PEACOCK.w) / 2;
    int32_t pulse = (int32_t)((ui.frame / 4u) & 3u);
    char buf[16];
    op1_blit_spr(&OP1_SPR_PEACOCK, ox, 2);
    if (song.playing && (t->p[P_DLY] > 8 || t->p[P_REV] > 8)) {
        op1_spark(ox - 10, 22 + pulse * 2, (pulse & 1) ? 3 : 2, op1_col(0));
        op1_spark(ox + (int32_t)OP1_SPR_PEACOCK.w + 10, 26 - pulse * 2, (pulse & 1) ? 2 : 3, op1_col(2));
    }
    str_cpy(buf, "DLY ", sizeof buf);
    fmt_int(buf + 4, t->p[P_DLY]);
    cv_text(10, 74, &FONT_S, buf, C_WHITE);
    str_cpy(buf, "FDBK ", sizeof buf);
    fmt_int(buf + 5, song.g[G_DFDBK]);
    cv_text(86, 74, &FONT_S, buf, C_WHITE);
    str_cpy(buf, "REV ", sizeof buf);
    fmt_int(buf + 4, t->p[P_REV]);
    cv_text(174, 74, &FONT_S, buf, C_WHITE);
    op1_draw_arc_col(40, 96, 5, t->p[P_DLY] * 1000 / 127, op1_col(0), op1_dim(0));
    op1_draw_arc_col(120, 96, 5, song.g[G_DFDBK] * 1000 / 127, op1_col(1), op1_dim(1));
    op1_draw_arc_col(200, 96, 5, t->p[P_REV] * 1000 / 127, op1_col(2), op1_dim(2));
}

/* 3. Pomegranate Drive miniature icon */
UI_SMALL static void op1_draw_pomegranate(int32_t cx, int32_t cy, int32_t dist)
{
    int32_t sp = 1 + dist / 32, i;
    cv_circle(cx, cy, 8, op1_col(1));
    cv_disk(cx - 2, cy - 2, 1, op1_col(1));
    cv_disk(cx + 2, cy - 1, 1, op1_col(1));
    cv_disk(cx, cy + 2, 1, op1_col(1));
    cv_line(cx - 3, cy - 8, cx - 4, cy - 12, op1_col(2));
    cv_line(cx - 4, cy - 12, cx, cy - 10, op1_col(2));
    cv_line(cx, cy - 10, cx + 4, cy - 12, op1_col(2));
    cv_line(cx + 4, cy - 12, cx + 3, cy - 8, op1_col(2));
    for (i = 0; i < sp; i++) {
        int32_t ang = i * 90 + (int32_t)(ui.frame * 3u % 90u);
        cv_pset(cx + ((12 * cv_cosdeg(ang)) >> 14), cy + ((12 * cv_sindeg(ang)) >> 14), op1_col(2));
    }
}

/* 4. Crisp 3D Isometric Persian Iwan Arch + Hex Prism + Pyramid (dashed back-edges!) */
UI_SMALL static void op1_draw_dome_eq(const track_t *t)
{
    int32_t low = t->p[P_TFLT] < 0 ? 22 - t->p[P_TFLT] / 3 : 20;
    int32_t mid = 22 + t->p[P_IMIX] / 6;
    int32_t high = t->p[P_TFLT] > 0 ? 22 + t->p[P_TFLT] / 3 : 20;
    int32_t by = 66;
    /* LEFT: 3D Extruded Pointed Persian Iwan Arch */
    cv_line(22, by, 22, by - low, op1_col(0));
    cv_line(58, by, 58, by - low, op1_col(0));
    cv_line(22, by - low, 40, by - low - 20, op1_col(0));
    cv_line(58, by - low, 40, by - low - 20, op1_col(0));
    cv_line(32, by, 32, by - 16, op1_col(0));
    cv_line(48, by, 48, by - 16, op1_col(0));
    cv_line(32, by - 16, 40, by - 25, op1_col(0));
    cv_line(48, by - 16, 40, by - 25, op1_col(0));
    op1_dline(32, by - 8, 32, by - low - 8, op1_dim(0));
    op1_dline(68, by - 8, 68, by - low - 8, op1_col(0));
    cv_line(68, by - low - 8, 50, by - low - 28, op1_col(0));
    cv_line(40, by - low - 20, 50, by - low - 28, op1_col(0));
    cv_line(58, by - low, 68, by - low - 8, op1_col(0));
    cv_line(58, by, 68, by - 8, op1_col(0));
    /* CENTER: 3D Hexagonal Prism with dashed back edges */
    cv_line(104, by, 132, by, op1_col(1));
    cv_line(96, by - 7, 104, by, op1_col(1));
    cv_line(140, by - 7, 132, by, op1_col(1));
    op1_dline(96, by - 7, 104, by - 14, op1_dim(1));
    op1_dline(140, by - 7, 132, by - 14, op1_dim(1));
    op1_dline(104, by - 14, 132, by - 14, op1_dim(1));
    cv_line(104, by - mid - 12, 132, by - mid - 12, op1_col(1));
    cv_line(96, by - mid - 19, 104, by - mid - 12, op1_col(1));
    cv_line(140, by - mid - 19, 132, by - mid - 12, op1_col(1));
    cv_line(96, by - mid - 19, 104, by - mid - 26, op1_col(1));
    cv_line(140, by - mid - 19, 132, by - mid - 26, op1_col(1));
    cv_line(104, by - mid - 26, 132, by - mid - 26, op1_col(1));
    cv_line(96, by - mid - 19, 96, by - 7, op1_col(1));
    cv_line(104, by - mid - 12, 104, by, op1_col(1));
    cv_line(132, by - mid - 12, 132, by, op1_col(1));
    cv_line(140, by - mid - 19, 140, by - 7, op1_col(1));
    /* RIGHT: 3D Square Pyramid with dashed back edges */
    cv_line(170, by, 198, by + 6, op1_col(3));
    cv_line(198, by + 6, 220, by - 4, op1_col(3));
    cv_line(170, by, 194, by - high - 22, op1_col(3));
    cv_line(198, by + 6, 194, by - high - 22, op1_col(3));
    cv_line(220, by - 4, 194, by - high - 22, op1_col(3));
    op1_dline(170, by, 192, by - 10, op1_dim(3));
    op1_dline(220, by - 4, 192, by - 10, op1_dim(3));
    op1_dline(194, by - high - 22, 192, by - 10, op1_dim(3));
    cv_text(30, 74, &FONT_S, "LOW", op1_col(0));
    cv_text(106, 74, &FONT_S, "MID", op1_col(1));
    cv_text(178, 74, &FONT_S, "HIGH", op1_col(3));
    /* Crisp baseline EQ bars cleanly below text */
    cv_line(14, 94, 226, 94, C_LINE);
    cv_rect(26, 93, 36, 3, op1_col(0));
    cv_rect(102, 93, 36, 3, op1_col(1));
    cv_rect(178, 93, 36, 3, op1_col(3));
    if (t->p[P_DIST] > 12)
        op1_draw_pomegranate(218, 22, t->p[P_DIST]);
}

/* 5. Mockup-exact Persian Instruments (Tar, Ney, Santur, Kamancheh) RLE sprites */
UI_SMALL static void op1_draw_instrument(const track_t *t)
{
    int32_t i;
    int32_t is_wind = (t->eng_req == 5u || (t->eng_req == 4u && t->preset == 3u) ||
                       (t->eng_req == ENGI_PHYS && t->preset >= 12u && t->preset <= 15u));
    int32_t is_bow = (t->eng_req == 4u && t->preset == 5u) ||
                     (t->eng_req == ENGI_PHYS && t->preset >= 8u && t->preset <= 11u);
    int32_t is_sntr = (t->eng_req == 4u && t->preset == 2u) ||
                      (t->eng_req == ENGI_PHYS && t->preset == 2u) || t->eng_req == ENGI_FM6;
    const op1_spr_t *spr = &OP1_SPR_TAR;
    const char *label = "TAR";
    uint16_t lcol = op1_col(2);

    if (is_wind) {
        spr = &OP1_SPR_NEY;
        label = "NEY";
        lcol = op1_col(0);
    } else if (is_sntr) {
        spr = &OP1_SPR_SANTUR;
        label = "SANTUR";
        lcol = op1_col(2);
    } else if (is_bow) {
        spr = &OP1_SPR_KAMANCHEH;
        label = "KAMAN";
        lcol = op1_col(1);
    }

    op1_blit_spr(spr, (240 - (int32_t)spr->w) / 2, 4 + (70 - (int32_t)spr->h) / 2);
    cv_text(6, 4, &FONT_S, label, lcol);
    if (song.playing)
        op1_spark(226, 12, ((ui.frame / 4u) & 1u) ? 4 : 2, op1_col(0));
    /* Crisp labeled macro arc gauges at bottom */
    for (i = 0; i < 4; i++)
        op1_draw_arc_col(36 + i * 56, 94, 8, (t->p[P_E0 + i] * 1000) / 127, op1_col((uint32_t)i), op1_dim((uint32_t)i));
}

/* 6. Mockup-exact Caravan Camel LFO RLE sprite with live stride bob & twinkling star */
UI_SMALL static void op1_draw_camel_lfo(const track_t *t)
{
    int32_t ox = (240 - (int32_t)OP1_SPR_CAMEL.w) / 2;
    int32_t bob = song.playing ? (((int32_t)(ui.frame / 5u) & 1) ? 0 : 2) : 0;
    char buf[20];
    op1_blit_spr(&OP1_SPR_CAMEL, ox, 4 + bob);
    if (song.playing)
        op1_spark(212, 16, ((ui.frame / 6u) & 1u) ? 4 : 2, op1_col(2));
    str_cpy(buf, "LFO RATE ", sizeof buf);
    fmt_int(buf + 9, t->p[P_LRATE]);
    cv_text(6, 78, &FONT_S, buf, C_WHITE);
    op1_draw_arc_col(164, 94, 6, t->p[P_LRATE] * 1000 / 127, op1_col(0), op1_dim(0));
    op1_draw_arc_col(196, 94, 6, (t->p[P_LD_FLT] + 64) * 1000 / 127, op1_col(1), op1_dim(1));
    op1_draw_arc_col(224, 94, 6, (t->p[P_LD_PIT] + 64) * 1000 / 127, op1_col(2), op1_dim(2));
}

/* 7. Mockup-exact Carved Tombak & Daf RLE sprite + live 16-step dots */
UI_SMALL static void op1_draw_perc_seq(const track_t *t)
{
    int32_t shake = (song.playing && (t->seq_idx & 1u) == 0u) ? 1 : 0;
    int32_t ox = (240 - (int32_t)OP1_SPR_DRUMS.w) / 2;
    int32_t len = t->p[P_SLEN] >= 1 ? t->p[P_SLEN] : 16;
    int32_t i;
    op1_blit_spr(&OP1_SPR_DRUMS, ox + shake, 2);
    cv_text(6, 4, &FONT_S, "TOMBAK", op1_col(2));
    for (i = 0; i < 16 && i < len; i++) {
        int32_t px = 14 + i * 14;
        int32_t on = is_drum(t) ? (dstep_mask(&t->dstep[i]) != 0u) : (t->step[i].n > 0u);
        int32_t cur = song.playing && ((int32_t)(t->seq_idx % (uint32_t)len) == i);
        cv_disk(px, 86, cur ? 4 : on ? 3 : 1, cur ? op1_col(2) : on ? op1_col((uint32_t)(i & 3)) : C_LINE);
    }
}

/* 8. Mockup-exact Isfahan Naqsh-e Jahan Skyline RLE sprite + BPM readout & step bar */
UI_SMALL static void op1_draw_skyline_glo(void)
{
    int32_t ox = (240 - (int32_t)OP1_SPR_SKYLINE.w) / 2;
    char buf[24];
    int32_t i;
    op1_blit_spr(&OP1_SPR_SKYLINE, ox, 2);
    if (song.playing) {
        op1_spark(ox + 18, 18, ((ui.frame / 5u) & 1u) ? 4 : 2, op1_col(3));
        op1_spark(ox + (int32_t)OP1_SPR_SKYLINE.w - 22, 16, ((ui.frame / 7u) & 1u) ? 3 : 2, op1_col(2));
    }
    str_cpy(buf, "BPM ", sizeof buf);
    fmt_int(buf + 4, song.g[G_BPM]);
    cv_text(14, 76, &FONT_S, buf, C_WHITE);
    cv_text(98, 76, &FONT_S, "KHOOB SHOD", op1_col(2));
    cv_line(14, 93, 226, 93, C_LINE);
    for (i = 0; i < 16; i++) {
        int32_t tx = 14 + i * 14;
        cv_line(tx, 90, tx, 96, (i % 4 == 0) ? op1_col((uint32_t)(i / 4)) : C_LINE);
    }
    if (song.playing) {
        int32_t ph = 14 + (int32_t)((ui.frame / 2u) % 212u);
        cv_rect(ph - 1, 88, 3, 10, op1_col(0));
    }
}

/* 9. OP-1 Signal-Flow Block Diagram (MASTER) */
UI_SMALL static void op1_draw_flow_master(void)
{
    static const char *const L[5] = {"OSC", "FLT", "FX", "DRV", "OUT"};
    int32_t i;
    cv_text(8, 6, &FONT_S, "SIGNAL FLOW", op1_col(0));
    for (i = 0; i < 5; i++) {
        int32_t x = 8 + i * 46;
        op1_rect_o(x, 38, 36, 24, op1_col((uint32_t)i));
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

/* 10. Iconic OP-1 Dual Concentric Shamseh Reels + Wavy 4-Track Lanes (GR_TAPE) */
UI_SMALL static void op1_draw_tape(void)
{
    int32_t ang = (int32_t)((tape.pos_q8 >> 11) * 5u);
    int32_t lcx = 58, rcx = 182, cy = 28, i, x;
    uint32_t sec = (tape.pos_q8 >> 8) / 22050u;
    char tbuf[16];

    if (tape.seen_gen != smp_user_gen)
        tape_scan();
    if (tape.rev)
        ang = -ang;
    cv_circle(lcx, cy, 23, op1_col(0));
    cv_circle(lcx, cy, 17, op1_dim(0));
    cv_circle(lcx, cy, 9, C_WHITE);
    cv_circle(rcx, cy, 23, op1_col(0));
    cv_circle(rcx, cy, 17, op1_dim(0));
    cv_circle(rcx, cy, 9, C_WHITE);
    for (i = 0; i < 6; i++) {
        int32_t d = ang + i * 60;
        cv_line(lcx + ((4 * cv_cosdeg(d)) >> 14), cy + ((4 * cv_sindeg(d)) >> 14),
                lcx + ((16 * cv_cosdeg(d)) >> 14), cy + ((16 * cv_sindeg(d)) >> 14), op1_col(2));
        cv_line(rcx + ((4 * cv_cosdeg(d)) >> 14), cy + ((4 * cv_sindeg(d)) >> 14),
                rcx + ((16 * cv_cosdeg(d)) >> 14), cy + ((16 * cv_sindeg(d)) >> 14), op1_col(2));
    }
    cv_line(lcx + 12, cy + 23, rcx - 12, cy + 23, C_WHITE);
    cv_circle(lcx + 20, cy + 23, 3, op1_col(0));
    cv_circle(rcx - 20, cy + 23, 3, op1_col(0));
    str_cpy(tbuf, "00:00", sizeof tbuf);
    tbuf[0] = (char)('0' + (sec / 60u) / 10u);
    tbuf[1] = (char)('0' + (sec / 60u) % 10u);
    tbuf[3] = (char)('0' + (sec % 60u) / 10u);
    tbuf[4] = (char)('0' + (sec % 60u) % 10u);
    cv_text(98, 2, &FONT_S, tbuf, tape.play ? op1_col(3) : C_WHITE);
    if (tape.lofi)
        cv_text(96, 17, &FONT_S, "LO-FI", op1_col(1));
    if (tape.half)
        cv_text(92, 32, &FONT_S, "0.5X", op1_col(2));
    if (tape.rev)
        cv_text(126, 32, &FONT_S, "REV", op1_col(1));

    for (i = 0; i < 4; i++) {
        int32_t y = 62 + i * 9;
        uint16_t tc = (tape.mute & (1u << i)) ? C_LINE : op1_col((uint32_t)i);
        cv_line(6, y - 2, 6, y + 2, tc);
        cv_pset(7, y - 1, tc);
        cv_pset(7, y + 1, tc);
        cv_pset(8, y, tc);
        if (tape.has_audio[i]) {
            for (x = 12; x < 228; x += 2) {
                int32_t wv = ((cv_sin64(x + i * 11 + (int32_t)(ui.frame / 2u)) * 2) >> 14);
                cv_pset(x, y + wv, tc);
            }
            if (tape.sel == i)
                cv_rect(10, y - 3, 2, 6, C_WHITE);
        } else {
            cv_rect(12, y, 216, 1, C_LINE);
        }
    }
    if (tape.max_n) {
        int32_t px = 12 + (int32_t)(((tape.pos_q8 >> 8) * 216u) / tape.max_n);
        cv_line(px, 57, px, 96, C_WHITE);
    }
    if (tape.overwrite_arm)
        cv_text(52, 46, &FONT_S, "CONFIRM OVERWRITE", op1_col(1));
}
