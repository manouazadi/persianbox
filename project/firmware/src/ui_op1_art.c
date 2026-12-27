/* SPDX-License-Identifier: GPL-3.0-only */
/* PersianBox 1.1.0: High-craft OP-1 pure-#000000 Persian neon vector graphics
 * for the M-VAVE FM-1 240x240 LCD (canvas 240 x 100 below G_OY=24).
 * Pure integer math (zero floats, 0 B extra RAM). Matches op1_persian_screens_grid. */

static inline uint16_t op1_col(uint32_t idx) { return UI_COL[idx & 3u]; }
static inline uint16_t op1_dim(uint32_t idx) { return UI_DIM[idx & 3u]; }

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

/* Pure-integer ellipse outline using 24-segment chord lookup. */
UI_SMALL static void op1_ellipse(int32_t cx, int32_t cy, int32_t rx, int32_t ry, uint16_t c)
{
    int32_t i, px = 0, py = 0;
    for (i = 0; i <= 24; i++) {
        int32_t deg = i * 15;
        int32_t x = cx + ((rx * cv_cosdeg(deg) + 8192) >> 14);
        int32_t y = cy + ((ry * cv_sindeg(deg) + 8192) >> 14);
        if (i > 0)
            cv_line(px, py, x, y, c);
        px = x;
        py = y;
    }
}

/* Pure-integer polyline renderer (signed byte pairs relative to ox, oy). */
UI_SMALL static void op1_poly(const int8_t *xy, uint32_t n, int32_t ox, int32_t oy, uint16_t c, int closed)
{
    uint32_t i;
    for (i = 0; i + 1u < n; i++)
        cv_line(ox + xy[i * 2u], oy + xy[i * 2u + 1u], ox + xy[(i + 1u) * 2u], oy + xy[(i + 1u) * 2u + 1u], c);
    if (closed && n >= 2u)
        cv_line(ox + xy[(n - 1u) * 2u], oy + xy[(n - 1u) * 2u + 1u], ox + xy[0], oy + xy[1], c);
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

/* Faint dotted grid background shared by OP-1 oscilloscope/envelope screens. */
UI_SMALL static void op1_draw_grid(void)
{
    int32_t x, y;
    for (x = 12; x < 236; x += 24)
        for (y = 8; y < 86; y += 16)
            cv_pset(x, y, C_LINE);
}

/* 1. OP-1 4-Color ADSR Envelope Curve inside crisp framed grid */
UI_SMALL static void op1_draw_adsr(const track_t *t)
{
    int32_t a = 12 + t->p[P_ATK] * 44 / 127;
    int32_t d = 12 + t->p[P_DEC] * 44 / 127;
    int32_t r = 12 + t->p[P_REL] * 50 / 127;
    int32_t top = 10, bot = 76, sus = t->p[P_SUS] * 1000 / 127;
    int32_t x0 = 12, x1 = x0 + a, x2 = x1 + d, x3 = 228 - r;
    int32_t ysus = bot - sus * (bot - top) / 1000;
    int32_t i, px, py, e = 32768;
    if (x2 > x3 - 10)
        x2 = x3 - 10;
    cv_rect(10, 6, 220, 1, C_LINE);
    cv_rect(10, 76, 220, 1, C_LINE);
    cv_rect(10, 6, 1, 71, C_LINE);
    cv_rect(229, 6, 1, 71, C_LINE);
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
    cv_disk(x1, top, 3, op1_col(1));
    cv_disk(x2, ysus, 3, op1_col(1));
    cv_disk(x3, ysus, 3, op1_col(2));
    cv_disk(228, bot, 2, op1_col(3));
    cv_text(14, 80, &FONT_S, "A", op1_col(0));
    cv_text(74, 80, &FONT_S, "D", op1_col(1));
    cv_text(134, 80, &FONT_S, "S", op1_col(2));
    cv_text(196, 80, &FONT_S, "R", op1_col(3));
}

/* 2. Whimsical Persian Peacock (Simurgh) with symmetrical teardrop almond feathers */
UI_SMALL static void op1_draw_peacock_fx(const track_t *t)
{
    int32_t cx = 120, cy = 62;
    int32_t fan = 34 + (song.g[G_RSIZE] + t->p[P_REV]) * 18 / 254;
    int32_t pulse = (int32_t)((ui.frame / 2u) & 63u);
    int32_t i, n_f = 9;
    char buf[16];
    for (i = 0; i < n_f; i++) {
        int32_t deg = 196 + i * 18 + ((cv_sin64(pulse + i * 6) * (1 + song.g[G_DFDBK] / 44)) >> 14);
        int32_t r = fan + ((i == 4) ? 6 : (i == 3 || i == 5) ? 3 : 0);
        int32_t fx = cx + ((r * cv_cosdeg(deg)) >> 14);
        int32_t fy = cy + ((r * cv_sindeg(deg)) >> 14);
        int32_t lx = cx + (((r - 9) * cv_cosdeg(deg - 9)) >> 14);
        int32_t ly = cy + (((r - 9) * cv_sindeg(deg - 9)) >> 14);
        int32_t rx = cx + (((r - 9) * cv_cosdeg(deg + 9)) >> 14);
        int32_t ry = cy + (((r - 9) * cv_sindeg(deg + 9)) >> 14);
        int32_t bx = cx + (((r - 17) * cv_cosdeg(deg)) >> 14);
        int32_t by = cy + (((r - 17) * cv_sindeg(deg)) >> 14);
        cv_line(cx, cy, bx, by, (i & 1) ? op1_col(2) : op1_col(0));
        /* Teardrop outer petal */
        cv_line(bx, by, lx, ly, op1_col(0));
        cv_line(lx, ly, fx, fy, op1_col(0));
        cv_line(fx, fy, rx, ry, op1_col(0));
        cv_line(rx, ry, bx, by, op1_col(0));
        /* Inner gold eye */
        cv_circle(cx + (((r - 8) * cv_cosdeg(deg)) >> 14), cy + (((r - 8) * cv_sindeg(deg)) >> 14), 3, op1_col(2));
        cv_disk(cx + (((r - 8) * cv_cosdeg(deg)) >> 14), cy + (((r - 8) * cv_sindeg(deg)) >> 14), 1,
                (i & 1) ? op1_col(1) : op1_col(0));
    }
    /* Peacock double-outlined body, graceful neck, head, beak & crest */
    op1_ellipse(cx, cy + 4, 8, 11, op1_col(2));
    op1_ellipse(cx, cy + 5, 5, 7, op1_col(0));
    cv_line(cx, cy - 6, cx - 2, cy - 16, op1_col(2));
    cv_line(cx - 2, cy - 16, cx, cy - 22, op1_col(2));
    cv_disk(cx, cy - 23, 4, op1_col(0));
    cv_circle(cx, cy - 23, 4, op1_col(2));
    cv_line(cx + 4, cy - 23, cx + 9, cy - 21, op1_col(2));
    cv_line(cx, cy - 27, cx - 4, cy - 33, op1_col(2));
    cv_line(cx, cy - 27, cx, cy - 34, op1_col(2));
    cv_line(cx, cy - 27, cx + 4, cy - 33, op1_col(2));
    cv_pset(cx - 4, cy - 33, op1_col(1));
    cv_pset(cx, cy - 34, op1_col(0));
    cv_pset(cx + 4, cy - 33, op1_col(3));
    /* Perched feet */
    cv_line(cx - 4, cy + 15, cx - 4, cy + 23, op1_col(2));
    cv_line(cx - 7, cy + 24, cx - 1, cy + 24, op1_col(2));
    cv_line(cx + 4, cy + 15, cx + 4, cy + 23, op1_col(2));
    cv_line(cx + 1, cy + 24, cx + 7, cy + 24, op1_col(2));
    /* Readouts */
    str_cpy(buf, "DLY ", sizeof buf);
    fmt_int(buf + 4, t->p[P_DLY]);
    cv_text(6, 78, &FONT_S, buf, op1_col(2));
    str_cpy(buf, "REV ", sizeof buf);
    fmt_int(buf + 4, t->p[P_REV]);
    cv_text(174, 78, &FONT_S, buf, op1_col(3));
    cv_text(6, 4, &FONT_S, "SIMURGH", op1_col(0));
}

/* 3. Pomegranate Drive miniature icon */
UI_SMALL static void op1_draw_pomegranate(int32_t cx, int32_t cy, int32_t dist)
{
    int32_t sp = 1 + dist / 32, i;
    cv_circle(cx, cy, 9, op1_col(1));
    cv_disk(cx - 3, cy - 2, 1, op1_col(1));
    cv_disk(cx + 3, cy - 1, 1, op1_col(1));
    cv_disk(cx, cy + 3, 1, op1_col(1));
    cv_line(cx - 3, cy - 9, cx - 5, cy - 14, op1_col(2));
    cv_line(cx - 5, cy - 14, cx, cy - 11, op1_col(2));
    cv_line(cx, cy - 11, cx + 5, cy - 14, op1_col(2));
    cv_line(cx + 5, cy - 14, cx + 3, cy - 9, op1_col(2));
    for (i = 0; i < sp; i++) {
        int32_t ang = i * 90 + (int32_t)(ui.frame * 3u % 90u);
        cv_pset(cx + ((13 * cv_cosdeg(ang)) >> 14), cy + ((13 * cv_sindeg(ang)) >> 14), op1_col(2));
    }
}

/* 4. True 3D Isometric Persian Iwan Arch + Hex Prism + Pyramid (dashed back-edges!) */
UI_SMALL static void op1_draw_dome_eq(const track_t *t)
{
    int32_t low = t->p[P_TFLT] < 0 ? 22 - t->p[P_TFLT] / 3 : 20;
    int32_t mid = 22 + t->p[P_IMIX] / 6;
    int32_t high = t->p[P_TFLT] > 0 ? 22 + t->p[P_TFLT] / 3 : 20;
    int32_t by = 72;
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
    /* RIGHT: 3D Square Pyramid with dashed back edges & base diagonals */
    cv_line(170, by, 198, by + 6, op1_col(3));
    cv_line(198, by + 6, 220, by - 4, op1_col(3));
    cv_line(170, by, 194, by - high - 22, op1_col(3));
    cv_line(198, by + 6, 194, by - high - 22, op1_col(3));
    cv_line(220, by - 4, 194, by - high - 22, op1_col(3));
    op1_dline(170, by, 192, by - 10, op1_dim(3));
    op1_dline(220, by - 4, 192, by - 10, op1_dim(3));
    op1_dline(194, by - high - 22, 192, by - 10, op1_dim(3));
    /* EQ labels & mini Gaussian bump curves */
    cv_text(30, 78, &FONT_S, "LOW", op1_col(0));
    cv_text(106, 78, &FONT_S, "MID", op1_col(1));
    cv_text(178, 78, &FONT_S, "HIGH", op1_col(3));
    if (t->p[P_DIST] > 12)
        op1_draw_pomegranate(218, 22, t->p[P_DIST]);
}

/* 5. High-craft Persian Instruments on EDIT 1 / EDIT 2 */
UI_SMALL static void op1_draw_instrument(const track_t *t)
{
    static const int8_t TAR_BODY[] = {
        -60, 0, -54, -14, -36, -18, -22, -8, -10, -14, 0, -5,
        0, 5, -10, 14, -22, 8, -36, 18, -54, 14
    };
    uint32_t ph = ui.frame * 2u;
    int32_t i;
    int32_t is_wind = (t->eng_req == 5u || (t->eng_req == 4u && t->preset == 3u) ||
                       (t->eng_req == ENGI_PHYS && t->preset >= 12u && t->preset <= 15u));
    int32_t is_bow = (t->eng_req == 4u && t->preset == 5u) ||
                     (t->eng_req == ENGI_PHYS && t->preset >= 8u && t->preset <= 11u);
    int32_t is_sntr = (t->eng_req == 4u && t->preset == 2u) ||
                      (t->eng_req == ENGI_PHYS && t->preset == 2u) || t->eng_req == ENGI_FM6;

    if (is_wind) {
        cv_text(8, 4, &FONT_S, "NEY WIND", op1_col(2));
        cv_line(26, 66, 190, 24, op1_col(2));
        cv_line(28, 75, 192, 33, op1_col(2));
        for (i = 0; i < 6; i++)
            op1_ellipse(62 + i * 20, 61 - i * 5, 3, 2, op1_col(0));
        for (i = 0; i < 3; i++)
            cv_arc(198, 28, 6 + ((int32_t)(ui.frame + i * 10u) % 24), -48, 48, (i & 1) ? op1_col(0) : op1_col(3));
    } else if (is_sntr) {
        int32_t mx = 112 + ((cv_sin64((int32_t)ph) * 34) >> 14);
        int32_t my = 44 - ((cv_cos64((int32_t)ph * 2) * 12) >> 14);
        cv_text(8, 4, &FONT_S, "SANTUR", op1_col(2));
        cv_line(34, 76, 206, 76, op1_col(2));
        cv_line(60, 28, 180, 28, op1_col(2));
        cv_line(34, 76, 60, 28, op1_col(2));
        cv_line(206, 76, 180, 28, op1_col(2));
        for (i = 0; i < 7; i++) {
            int32_t y = 34 + i * 6;
            cv_line(58 - i * 3, y, 182 + i * 3, y, (i & 1) ? op1_col(0) : op1_col(3));
        }
        cv_line(mx - 22, my + 24, mx, my, op1_col(1));
        cv_disk(mx, my, 3, op1_col(2));
    } else if (is_bow) {
        int32_t bx = 96 + ((cv_sin64((int32_t)ph) * 28) >> 14);
        cv_text(8, 4, &FONT_S, "KAMANCHEH", op1_col(0));
        cv_circle(120, 60, 20, op1_col(2));
        cv_circle(120, 60, 14, op1_col(0));
        cv_line(120, 14, 120, 88, op1_col(2));
        cv_line(116, 18, 116, 78, op1_col(0));
        cv_line(124, 18, 124, 78, op1_col(0));
        cv_line(bx - 42, 48, bx + 42, 44, op1_col(1));
    } else {
        /* Waisted double-bowl Persian Tar with zigzag fretwork & 6 tuning pegs */
        int32_t vib = song.playing ? ((cv_sin64((int32_t)(ui.frame * 6u)) * 2) >> 14) : 0;
        cv_text(8, 4, &FONT_S, "PERSIAN TAR", op1_col(2));
        op1_poly(TAR_BODY, 11, 88, 52, op1_col(2), 1);
        op1_ellipse(52, 52, 16, 12, op1_col(0));
        op1_ellipse(74, 52, 9, 8, op1_col(0));
        /* Long neck & cyan zigzag fretwork */
        cv_line(88, 46, 192, 34, op1_col(2));
        cv_line(88, 56, 192, 44, op1_col(2));
        for (i = 0; i < 11; i++) {
            int32_t x0 = 94 + i * 8;
            int32_t y0 = 51 - i + ((i & 1) ? -4 : 4);
            int32_t y1 = 50 - i + ((i & 1) ? 4 : -4);
            cv_line(x0, y0, x0 + 8, y1, op1_col(0));
        }
        /* Pegbox & 6 lollipop pegs */
        op1_rect_o(192, 30, 26, 16, op1_col(2));
        for (i = 0; i < 3; i++) {
            int32_t px = 197 + i * 8;
            cv_line(px, 30, px, 23, op1_col(2));
            cv_circle(px, 22, 2, op1_col(2));
            cv_line(px, 46, px, 53, op1_col(2));
            cv_circle(px, 54, 2, op1_col(2));
        }
        /* Vibrating strings */
        for (i = 0; i < 3; i++) {
            int32_t y0 = 49 + i * 3, y1 = 36 + i * 3;
            cv_line(34, y0, 118, (y0 + y1) / 2 + vib * (i - 1), op1_col(i == 1 ? 0 : 2));
            cv_line(118, (y0 + y1) / 2 + vib * (i - 1), 192, y1, op1_col(i == 1 ? 0 : 2));
        }
    }
    /* Mini macro arc gauges at bottom */
    for (i = 0; i < 4; i++)
        op1_draw_arc_col(36 + i * 56, 94, 8, (t->p[P_E0 + i] * 1000) / 127, op1_col((uint32_t)i), op1_dim((uint32_t)i));
}

/* 6. Whimsical Caravan Camel walking across glowing sine dune with Persian stars & sun */
UI_SMALL static void op1_draw_camel_lfo(const track_t *t)
{
    static const int8_t CAMEL[] = {
        -24, -18, -16, -29, -4, -33, 6, -22, 16, -21, 20, -32,
        26, -34, 31, -30, 27, -26, 22, -16, 12, -12, -8, -12, -20, -14
    };
    int32_t x, cy_mid = 66, freq = 1 + t->p[P_LRATE] / 28;
    int32_t phase = (int32_t)(ui.frame * (1u + (uint32_t)t->p[P_LRATE] / 32u));
    int32_t cx = 56 + (int32_t)((ui.frame / 2u) % 128u);
    int32_t dune_y = cy_mid - ((cv_sin64((cx * freq / 4) + phase) * 10) >> 14);
    int32_t bob = (int32_t)((ui.frame / 3u) & 1u), i;
    /* Persian 4-point sparkle stars & radiating sun */
    op1_spark(36, 20, 5, op1_col(2));
    op1_spark(76, 30, 3, op1_col(2));
    op1_spark(164, 16, 3, op1_col(0));
    cv_circle(208, 22, 7, op1_col(2));
    for (i = 0; i < 8; i++) {
        int32_t a = i * 45 + (int32_t)(ui.frame & 44u);
        cv_line(208 + ((10 * cv_cosdeg(a)) >> 14), 22 + ((10 * cv_sindeg(a)) >> 14),
                208 + ((13 * cv_cosdeg(a)) >> 14), 22 + ((13 * cv_sindeg(a)) >> 14), op1_col(2));
    }
    /* Glowing sine dune */
    for (x = 6; x < 234; x += 2) {
        int32_t y = cy_mid - ((cv_sin64((x * freq / 4) + phase) * 10) >> 14);
        cv_pset(x, y, op1_col(2));
        cv_pset(x, y + 1, op1_dim(2));
    }
    /* Walking dromedary camel silhouette polyline */
    op1_poly(CAMEL, 13, cx, dune_y - bob, op1_col(2), 1);
    cv_line(cx - 24, dune_y - 18, cx - 28, dune_y - 9, op1_col(2));
    cv_line(cx - 18, dune_y - 13, cx - 20 + bob * 3, dune_y - 1, op1_col(2));
    cv_line(cx - 10, dune_y - 12, cx - 8 - bob * 3, dune_y - 1, op1_col(2));
    cv_line(cx + 8, dune_y - 12, cx + 10 - bob * 3, dune_y - 1, op1_col(2));
    cv_line(cx + 16, dune_y - 13, cx + 18 + bob * 3, dune_y - 1, op1_col(2));
    cv_text(6, 79, &FONT_S, "CARAVAN LFO", op1_col(0));
}

/* 7. Carved Hourglass Tombak & 3D Elliptical Daf Frame Drum */
UI_SMALL static void op1_draw_perc_seq(const track_t *t)
{
    int32_t shake = (song.playing && (t->seq_idx & 1u) == 0u) ? 2 : 0;
    int32_t tx = 66 + shake, dx = 166 - shake, i;
    int32_t len = t->p[P_SLEN] >= 1 ? t->p[P_SLEN] : 16;
    cv_text(6, 4, &FONT_S, "TOMBAK/DAF", op1_col(2));
    /* Hourglass Tombak with carved zigzag band & ripples */
    op1_ellipse(tx, 26, 17, 5, op1_col(2));
    cv_line(tx - 17, 26, tx - 10, 52, op1_col(2));
    cv_line(tx + 17, 26, tx + 10, 52, op1_col(2));
    cv_line(tx - 10, 52, tx - 14, 66, op1_col(2));
    cv_line(tx + 10, 52, tx + 14, 66, op1_col(2));
    op1_ellipse(tx, 66, 14, 4, op1_col(2));
    for (i = 0; i < 6; i++)
        cv_line(tx - 12 + i * 4, (i & 1) ? 35 : 39, tx - 8 + i * 4, (i & 1) ? 39 : 35, op1_col(0));
    cv_arc(tx, 42, 24, 150, 210, op1_col(0));
    cv_arc(tx, 42, 24, -30, 30, op1_col(0));
    /* Angled 3D elliptical Daf frame drum with brass jingles */
    op1_ellipse(dx, 44, 21, 26, op1_col(2));
    op1_ellipse(dx + 4, 44, 21, 26, op1_col(0));
    for (i = 0; i < 6; i++) {
        int32_t jx = dx + ((22 * cv_cosdeg(i * 60 + shake * 10)) >> 14);
        int32_t jy = 44 + ((26 * cv_sindeg(i * 60 + shake * 10)) >> 14);
        cv_circle(jx, jy, 3, op1_col(2));
    }
    /* Glowing musical step dots */
    for (i = 0; i < 16 && i < len; i++) {
        int32_t px = 14 + i * 14;
        int32_t on = is_drum(t) ? (dstep_mask(&t->dstep[i]) != 0u) : (t->step[i].n > 0u);
        int32_t cur = song.playing && ((int32_t)(t->seq_idx % (uint32_t)len) == i);
        cv_disk(px, 88, cur ? 4 : on ? 3 : 1, cur ? op1_col(2) : on ? op1_col(0) : C_LINE);
    }
}

/* 8. Isfahan Naqsh-e Jahan Skyline: Twin Minarets, Iwan, Bazaar Arcades & Onion Dome */
UI_SMALL static void op1_draw_skyline_glo(void)
{
    int32_t by = 78, i;
    char buf[16];
    /* Starburst fireworks */
    op1_spark(28, 22, 6, op1_col(3));
    op1_spark(132, 16, 7, op1_col(2));
    op1_spark(218, 20, 5, op1_col(0));
    cv_line(6, by, 234, by, op1_col(2));
    /* Left arched gold bazaar arcades (hollow wireframe outlines) */
    for (i = 0; i < 2; i++) {
        int32_t ax = 12 + i * 20;
        op1_rect_o(ax, by - 22, 18, 22, op1_col(2));
        cv_line(ax + 4, by, ax + 4, by - 10, op1_col(2));
        cv_line(ax + 14, by, ax + 14, by - 10, op1_col(2));
        cv_line(ax + 4, by - 10, ax + 9, by - 16, op1_col(2));
        cv_line(ax + 14, by - 10, ax + 9, by - 16, op1_col(2));
    }
    /* Central pointed Iwan portal & twin minarets (hollow wireframe outlines) */
    op1_rect_o(58, 36, 48, by - 36, op1_col(0));
    cv_line(68, by, 68, 54, op1_col(0));
    cv_line(96, by, 96, 54, op1_col(0));
    cv_line(68, 54, 82, 42, op1_col(0));
    cv_line(96, 54, 82, 42, op1_col(0));
    op1_rect_o(54, 18, 7, by - 18, op1_col(0));
    op1_rect_o(52, 15, 11, 4, op1_col(2));
    cv_line(57, 15, 57, 9, op1_col(2));
    op1_rect_o(103, 18, 7, by - 18, op1_col(0));
    op1_rect_o(101, 15, 11, 4, op1_col(2));
    cv_line(106, 15, 106, 9, op1_col(2));
    /* Onion-shaped emerald Mosque Dome (hollow wireframe outline) */
    cv_arc(174, 56, 26, 180, 360, op1_col(3));
    cv_line(174, 30, 174, 18, op1_col(2));
    op1_rect_o(148, 56, 52, by - 56, op1_col(3));
    op1_rect_o(158, 64, 6, 8, op1_col(2));
    op1_rect_o(171, 64, 6, 8, op1_col(0));
    op1_rect_o(184, 64, 6, 8, op1_col(2));
    str_cpy(buf, "BPM ", sizeof buf);
    fmt_int(buf + 4, song.g[G_BPM]);
    cv_text(114, 82, &FONT_S, buf, op1_col(2));
    cv_text(14, 82, &FONT_S, "ISFAHAN", op1_col(0));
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
    /* Concentric tape reels + inner Shamseh hub */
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
    /* Taut ribbon & mini rollers (placed cleanly below text) */
    cv_line(lcx + 12, cy + 23, rcx - 12, cy + 23, C_WHITE);
    cv_circle(lcx + 20, cy + 23, 3, op1_col(0));
    cv_circle(rcx - 20, cy + 23, 3, op1_col(0));
    /* Counter & Mode tags centered with zero overlap */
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

    /* 4 Horizontal Colored Wavy Tape Track Lanes */
    for (i = 0; i < 4; i++) {
        int32_t y = 62 + i * 9;
        uint16_t tc = (tape.mute & (1u << i)) ? C_LINE : op1_col((uint32_t)i);
        /* Mini play triangle */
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
