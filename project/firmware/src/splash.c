/* SPDX-License-Identifier: GPL-3.0-only */
/* PersianBox boot splash: procedural Persian Iwan pointed arch and 8-pointed
 * Shamseh / Girih geometric star rosette in Lapis, Turquoise, Saffron Gold, and Crimson.
 * Drawn in two 120-row canvas strips (zero extra RAM; pure integer math). */
#ifndef UI_SMALL
#define UI_SMALL
#endif
#include "boopbox_logo.h"

/* Integer octagram / Shamseh star SDF at (dx, dy) from rosette center (cx, cy) */
UI_SMALL static uint16_t splash_px(int32_t x, int32_t y)
{
    uint16_t bg = pal_bg ? pal_bg : RGB(9, 20, 43);
    uint16_t lapis = rgb565_mix(bg, RGB(22, 46, 92), 1, 2);
    uint16_t turq = pal[3] ? pal[3] : RGB(20, 200, 200);
    uint16_t gold = pal_hi ? pal_hi : RGB(245, 196, 67);
    uint16_t crim = UI_COL[1] ? UI_COL[1] : RGB(230, 57, 86);
    uint16_t emr = UI_COL[3] ? UI_COL[3] : RGB(40, 199, 123);
    uint16_t ivory = pal[4] ? pal[4] : RGB(247, 239, 224);
    int32_t dx = x - 120, ax = dx < 0 ? -dx : dx;

    /* Outer geometric tile border */
    if (x < 3 || x >= 237 || y < 3 || y >= 237)
        return gold;
    if (x < 6 || x >= 234 || y < 6 || y >= 234)
        return bg;
    if (x < 8 || x >= 232 || y < 8 || y >= 232)
        return turq;
    /* Corner Girih diamond ticks */
    if ((x < 24 || x >= 216) && (y < 24 || y >= 216)) {
        int32_t lx = x < 120 ? x - 14 : 226 - x;
        int32_t ly = y < 120 ? y - 14 : 226 - y;
        int32_t md = (lx < 0 ? -lx : lx) + (ly < 0 ? -ly : ly);
        if (md == 6 || md == 7)
            return gold;
        if (md < 4)
            return crim;
    }

    /* Pointed Persian Iwan arch framing the rosette (top region y = 14..138) */
    if (y >= 14 && y <= 140) {
        int32_t arch_w;
        if (y < 64) {
            /* Pointed arch curve: widens cleanly from apex at y=14 to shoulder at y=64 */
            int32_t t = y - 14;
            arch_w = (t * 2) + (t * (50 - t)) / 42;
            if (arch_w > 96)
                arch_w = 96;
        } else {
            arch_w = 96;
        }
        if (ax == arch_w || ax == arch_w + 1)
            return gold;
        if (ax == arch_w - 3)
            return turq;
        if (ax > arch_w + 1)
            return ((x + y) & 15) == 0 ? lapis : bg;
    }

    /* 8-pointed Shamseh star rosette centered at (120, 82) */
    if (y >= 24 && y <= 140) {
        int32_t dy = y - 82, ay = dy < 0 ? -dy : dy;
        /* Rotated 45 deg coordinates (scaled by ~1024/724 ≈ 1.414) */
        int32_t rx = ((ax + ay) * 181) >> 8;
        int32_t ry = ((ax > ay ? ax - ay : ay - ax) * 181) >> 8;
        /* Max-norm of two overlapping squares forms a crisp Islamic 8-pointed star (Rub el Hizb) */
        int32_t s1 = ax > ay ? ax : ay;
        int32_t s2 = rx > ry ? rx : ry;
        int32_t star = s1 < s2 ? s1 : s2;
        int32_t r2 = dx * dx + dy * dy;

        if (r2 <= 8 * 8)
            return gold;
        if (r2 <= 11 * 11)
            return crim;
        if (r2 <= 16 * 16)
            return bg;
        if (star <= 22 && star >= 19)
            return gold;
        if (star < 19)
            return ((ax + ay) & 7) < 4 ? turq : emr;
        if (star <= 34 && star >= 31)
            return ivory;
        if (star < 31 && star > 22)
            return ((s1 ^ s2) & 4) ? turq : lapis;
        if (star <= 44 && star >= 41)
            return gold;
        if (star <= 48 && star > 44)
            return crim;
        /* Outer halo ring */
        if (r2 >= 49 * 49 && r2 <= 51 * 51)
            return turq;
    }
    return bg;
}

/* Kept as boopbox_word() for MENU > ABOUT compatibility */
UI_SMALL static void boopbox_word(int32_t x, int32_t y)
{
    const char *w = "PERSIANBOX";
    int32_t i, px = x;
    for (i = 0; w[i]; i++) {
        char ch[2] = {w[i], 0};
        uint16_t col = i < 7 ? (i == 0 || i == 4 ? pal_hi : pal[3]) : pal[4];
        cv_text(px, y, &FONT_L, ch, col);
        px += 16;
    }
}

/* the boot screen: Persian Shamseh rosette inside an Iwan arch, title, version, subtitle */
UI_SMALL static void boopbox_splash(void)
{
    const char *v = FELUCCA_VERSION;
    const char *sub = "PERSIAN \xB7 OTTOMAN \xB7 ARABIC";
    const char *sub2 = "PERSIAN - OTTOMAN - ARABIC";
    uint32_t r0, x, y;
    uint16_t bg = pal_bg ? pal_bg : RGB(9, 20, 43);
    (void)sub;
    lcd_clear();
    for (r0 = 0; r0 < 240u; r0 += 120u) {
        cv_begin(240, 120, bg);
        for (y = 0; y < 120u; y++)
            for (x = 0; x < 240u; x++)
                cv_px[y * 240u + x] = swap16(splash_px((int32_t)x, (int32_t)(r0 + y)));
        /* Overlay title, version, and subtitle on the lower strip */
        if (r0 == 120u) {
            const char *t = "PERSIANBOX";
            int32_t tw = text_w(&FONT_L, t);
            int32_t sx = (240 - tw) / 2, i;
            cv_rule(26, 26, 188, pal_hi ? pal_hi : RGB(245, 196, 67));
            for (i = 0; t[i]; i++) {
                char ch[2] = {t[i], 0};
                uint16_t col = i < 7 ? (i & 1 ? (pal[3] ? pal[3] : RGB(20, 200, 200))
                                              : (pal_hi ? pal_hi : RGB(245, 196, 67)))
                                     : (pal[4] ? pal[4] : RGB(247, 239, 224));
                cv_text(sx + i * 16, 36, &FONT_L, ch, col);
            }
            cv_text(120 - text_w(&FONT_S, sub2) / 2, 74, &FONT_S, sub2, pal[3] ? pal[3] : RGB(20, 200, 200));
            cv_text(120 - text_w(&FONT_S, v) / 2, 92, &FONT_S, v, pal[4] ? pal[4] : RGB(247, 239, 224));
        }
        cv_blit(0, r0);
    }
}
