/* SPDX-License-Identifier: GPL-3.0-only */
/* PersianBox: 76-scale catalog across Western (12-TET), Persian (koron/sori),
 * Ottoman/Turkish (53-TET AEU Holdrian commas), and Arabic (24-TET quarter-tones).
 * Pure integer tables; ~1.8 KB ROM. */
#pragma once

enum { TR_WEST = 0, TR_PERS = 1, TR_TURK = 2, TR_ARAB = 3, TR_COUNT = 4 };
enum { TM_TRAD = 0, TM_24TET = 1, TM_12TET = 2, TM_COUNT = 3 }; /* P_TMODE */

typedef struct {
    const char *name;     /* <= 9 chars for 240x240 LCD */
    uint16_t mask;        /* 12-bit pitch-class membership mask (bit 0 = root) */
    uint8_t trad;         /* TR_WEST / TR_PERS / TR_TURK / TR_ARAB */
    uint8_t shahid;       /* modal pivot / guclu / ghammaz degree index (0..6) */
    int8_t cents[12];     /* per pitch-class offset in cents [-100..+100] from 12-TET */
} maqam_scale_t;

#define NSCALES 76u

static const char *const TR_NAME[TR_COUNT] = {"WEST", "PERS", "TURK", "ARAB"};
static const uint8_t TR_START[TR_COUNT] = {0u, 16u, 32u, 56u};
static const uint8_t TR_LEN[TR_COUNT] = {16u, 16u, 24u, 20u};

static const maqam_scale_t MAQAM_SCALES[NSCALES] = {
    /* Bank 0: Western (0..15, exact upstream BoopBox compatibility) */
    {"CHR", 0xFFFu, TR_WEST, 4, {  0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0}},
    {"MAJ", 0xAB5u, TR_WEST, 4, {  0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0}},
    {"MIN", 0x5ADu, TR_WEST, 4, {  0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0}},
    {"DOR", 0x6ADu, TR_WEST, 4, {  0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0}},
    {"MIX", 0x6B5u, TR_WEST, 4, {  0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0}},
    {"PEN", 0x295u, TR_WEST, 3, {  0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0}},
    {"MPEN", 0x4A9u, TR_WEST, 3, {  0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0}},
    {"HARM", 0x9ADu, TR_WEST, 4, {  0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0}},
    {"PHRY", 0x5ABu, TR_WEST, 3, {  0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0}},
    {"LYD", 0xAD5u, TR_WEST, 4, {  0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0}},
    {"LOC", 0x56Bu, TR_WEST, 4, {  0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0}},
    {"MEL", 0xAADu, TR_WEST, 4, {  0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0}},
    {"BLUES", 0x4E9u, TR_WEST, 4, {  0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0}},
    {"WHOLE", 0x555u, TR_WEST, 3, {  0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0}},
    {"DIMHW", 0x6DBu, TR_WEST, 4, {  0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0}},
    {"DIMWH", 0xB6Du, TR_WEST, 4, {  0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0}},
    /* Bank 1: Persian Dastgahha / Avazha / 16th-c. modes (16..31) */
    {"SHUR", 0x5ADu, TR_PERS, 3, {  0,   0, -50,   0,   0,   0,   0,   0,   0,   0,   0,   0}},
    {"SEGAH", 0xAB5u, TR_PERS, 2, {  0,   0,   0,   0, -50,   0,   0,   0,   0, -50,   0, -50}},
    {"CHAHARGAH", 0xAB5u, TR_PERS, 4, {  0,   0, -60,   0,   0,   0,   0,   0,   0, -60,   0,   0}},
    {"HOMAYUN", 0x5B5u, TR_PERS, 3, {  0,   0, -60,   0,   0,   0,   0,   0,   0,   0,   0,   0}},
    {"MAHUR", 0xAB5u, TR_PERS, 4, {  0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0, -10}},
    {"RAST-PANJ", 0xAB5u, TR_PERS, 4, {  0,   0,   0,   0, -15,   0,   0,   0,   0,   0,   0, -15}},
    {"NAVA", 0x5ADu, TR_PERS, 3, {  0,   0, -50,   0,   0,   0,   0,   0, -10,   0,   0,   0}},
    {"ABU-ATA", 0x5ADu, TR_PERS, 3, {  0,   0, -50,   0,   0,   0,   0,   0,   0,   0,   0,   0}},
    {"DASHTI", 0x5ADu, TR_PERS, 4, {  0,   0, -50,   0,   0,   0,   0,   0, -40,   0,   0,   0}},
    {"AFSHARI", 0x5ADu, TR_PERS, 3, {  0,   0, -50,   0,   0,   0,   0, -15,   0,   0,   0,   0}},
    {"BAYAT-TRK", 0x6B5u, TR_PERS, 4, {  0,   0,   0,   0, -50,   0,   0,   0,   0, -50,   0,   0}},
    {"ESFAHAN", 0xAADu, TR_PERS, 4, {  0,   0,   0,   0,   0,   0,   0,   0,   0, -60,   0,   0}},
    {"CHAKAVAK", 0x6B5u, TR_PERS, 3, {  0,   0, -55,   0,   0,   0,   0,   0,   0, -50,   0,   0}},
    {"ZABOL", 0xAB5u, TR_PERS, 3, {  0,   0, -45,   0, -50,   0,   0,   0,   0, -50,   0,   0}},
    {"MOKHALEF", 0x6B5u, TR_PERS, 5, {  0,   0,   0,   0, -50,   0,   0,   0,   0, -50,   0,   0}},
    {"ZANGULEH", 0x6B5u, TR_PERS, 4, {  0,   0, -60,   0,   0,   0,   0, -55,   0,   0,   0,   0}},
    /* Bank 2: Ottoman / Turkish Makamlar in 53-TET AEU commas (32..55) */
    {"RAST", 0xAB5u, TR_TURK, 4, {  0,   0,   4,   0, -15,  -2,   0,   2,   0,   6,   0, -13}},
    {"HICAZ", 0x5B3u, TR_TURK, 3, {  0,  13,   0,   0, -15,  -2,   0,   2,  83,   0,  -4,   0}},
    {"HICAZKAR", 0x9B3u, TR_TURK, 4, {  0,  13,   0,   0, -15,  -2,   0,   2,  -8,   0,   0, -13}},
    {"USSAK", 0x5ADu, TR_TURK, 3, {  0,   0, -19,  -6,   0,  -2,   0,   2,  15,   0,  -4,   0}},
    {"HUSEYNI", 0x6ADu, TR_TURK, 4, {  0,   0, -19,  -6,   0,  -2,   0,   2,   0, -17,  -4,   0}},
    {"NIHAVEND", 0x9ADu, TR_TURK, 4, {  0,   0,   4,  -6,   0,  -2,   0,   2,  -8,   0,   0, -13}},
    {"SEGAH-TR", 0xAB5u, TR_TURK, 2, {  0,   0,   4,   0,   8,  -2,   0,   2,   0, -17,   0, -13}},
    {"HUZZAM", 0x9B5u, TR_TURK, 2, {  0,   0,   4,   0,   8,  -2,   0,   2,  -8,   0,   0, -13}},
    {"SABA-TR", 0x59Du, TR_TURK, 3, {  0,   0, -19,  -6,   8,   0,   0,   2,  15,   0,  -4,   0}},
    {"KURDI", 0x5ABu, TR_TURK, 3, {  0,  -9,   0,  -6,   0,  -2,   0,   2,  -8,   0,  -4,   0}},
    {"KARCIGAR", 0x9ADu, TR_TURK, 3, {  0,   0, -19,  -6,   0,  -2,   0,   2,  -8,   0,   0, -13}},
    {"SUZINAK", 0x9B5u, TR_TURK, 4, {  0,   0,   4,   0, -15,  -2,   0,   2,  -8,   0,   0, -13}},
    {"MAHUR-TR", 0xAB5u, TR_TURK, 4, {  0,   0,   4,   0,   8,  -2,   0,   2,   0,   6,   0,   9}},
    {"NEVA", 0x6ADu, TR_TURK, 4, {  0,   0, -19,  -6,   0,  -2,   0,   2,   0,   6,  -4,   0}},
    {"ACEMASIR", 0x6B5u, TR_TURK, 5, {  0,   0,   4,   0,   8,  -2,   0,   2,   0,   6,  -4,   0}},
    {"BESTENIG", 0x5ADu, TR_TURK, 2, {  0,   0, -19,  -6,   0,  -2,   0,   2,  -8,   0,  -4,   0}},
    {"FERAHNAK", 0xAD5u, TR_TURK, 4, {  0,   0,   4,   0,   8,   0,  11,   2,   0,   6,   0,   9}},
    {"SEHNAZ", 0x9B3u, TR_TURK, 4, {  0,  13,   0,   0, -15,  -2,   0,   2,  -8,   0,   0, -13}},
    {"ZIRGULE", 0x9B3u, TR_TURK, 4, {  0,  13,   0,   0, -15,  -2,   0,   2,  15,   0,   0, -13}},
    {"MUHAYYER", 0x6ADu, TR_TURK, 5, {  0,   0, -19,  -6,   0,  -2,   0,   2,   0, -17,  -4,   0}},
    {"BUSELIK", 0x9ADu, TR_TURK, 4, {  0,   0,   4,  -6,   0,  -2,   0,   2,  15,   0,   0, -13}},
    {"BAYATI-TR", 0x5ADu, TR_TURK, 3, {  0,   0, -19,  -6,   0,  -2,   0,   2,  -8,   0,  -4,   0}},
    {"ISFAHAN-T", 0x6ADu, TR_TURK, 3, {  0,   0, -19,  -6,   0,  -2,   0,   2,   0, -17,  -4,   0}},
    {"RAHATUL", 0x5B3u, TR_TURK, 2, {  0,  13,   0,   0, -15,  -2,   0,   2,  -8,   0,  -4,   0}},
    /* Bank 3: Arabic Maqamat in 24-TET quarter-tones (56..75) */
    {"RAST-AR", 0xAB5u, TR_ARAB, 4, {  0,   0,   0,   0, -50,   0,   0,   0,   0,   0,   0, -50}},
    {"BAYATI", 0x5ADu, TR_ARAB, 3, {  0,   0, -50,   0,   0,   0,   0,   0,   0,   0,   0,   0}},
    {"HIJAZ", 0x5B3u, TR_ARAB, 3, {  0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0}},
    {"HIJAZ-KAR", 0x9B3u, TR_ARAB, 4, {  0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0}},
    {"NAHAWAND", 0x9ADu, TR_ARAB, 4, {  0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0}},
    {"KURD-AR", 0x5ABu, TR_ARAB, 3, {  0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0}},
    {"SABA-AR", 0x59Du, TR_ARAB, 2, {  0,   0, -50,   0,   0,   0,   0,   0,   0,   0,   0,   0}},
    {"SIKAH", 0xAB5u, TR_ARAB, 2, {  0,   0,   0,   0, -50,   0,   0,   0,   0, -50,   0, -50}},
    {"HUZAM-AR", 0x9B5u, TR_ARAB, 2, {  0,   0,   0,   0, -50,   0,   0,   0,   0,   0,   0,   0}},
    {"AJAM", 0xAB5u, TR_ARAB, 4, {  0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0}},
    {"NAKRIZ", 0x6CDu, TR_ARAB, 4, {  0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0}},
    {"ATHAR-KRD", 0x9CBu, TR_ARAB, 4, {  0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0}},
    {"JIHARKAH", 0x6B5u, TR_ARAB, 3, {  0,   0,   0,   0, -50,   0,   0,   0,   0,   0, -50,   0}},
    {"LAMI", 0x5ABu, TR_ARAB, 2, {  0,   0,   0,   0,   0,   0,   0, -50,   0,   0,   0,   0}},
    {"NAWA-ATHR", 0x9CDu, TR_ARAB, 4, {  0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0}},
    {"SHAWQ-AFZ", 0x9B5u, TR_ARAB, 4, {  0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0}},
    {"SUZDALARA", 0x5B5u, TR_ARAB, 4, {  0,   0,   0,   0, -50,   0,   0,   0,   0,   0,   0,   0}},
    {"IRAQ", 0x6B5u, TR_ARAB, 2, {  0,   0,   0,   0, -50,   0,   0,   0,   0, -50,   0,   0}},
    {"BASTANIKR", 0x5B5u, TR_ARAB, 2, {  0,   0,   0,   0, -50,   0,   0,   0,   0,   0,   0,   0}},
    {"ZANJARAN", 0x6B3u, TR_ARAB, 3, {  0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0,   0}},
};

static const char *const N_SCALE[NSCALES] = {
    "CHR", "MAJ", "MIN", "DOR", "MIX", "PEN", "MPEN", "HARM",
    "PHRY", "LYD", "LOC", "MEL", "BLUES", "WHOLE", "DIMHW", "DIMWH",
    "SHUR", "SEGAH", "CHAHARGAH", "HOMAYUN", "MAHUR", "RAST-PANJ", "NAVA", "ABU-ATA",
    "DASHTI", "AFSHARI", "BAYAT-TRK", "ESFAHAN", "CHAKAVAK", "ZABOL", "MOKHALEF", "ZANGULEH",
    "RAST", "HICAZ", "HICAZKAR", "USSAK", "HUSEYNI", "NIHAVEND", "SEGAH-TR", "HUZZAM",
    "SABA-TR", "KURDI", "KARCIGAR", "SUZINAK", "MAHUR-TR", "NEVA", "ACEMASIR", "BESTENIG",
    "FERAHNAK", "SEHNAZ", "ZIRGULE", "MUHAYYER", "BUSELIK", "BAYATI-TR", "ISFAHAN-T", "RAHATUL",
    "RAST-AR", "BAYATI", "HIJAZ", "HIJAZ-KAR", "NAHAWAND", "KURD-AR", "SABA-AR", "SIKAH",
    "HUZAM-AR", "AJAM", "NAKRIZ", "ATHAR-KRD", "JIHARKAH", "LAMI", "NAWA-ATHR", "SHAWQ-AFZ",
    "SUZDALARA", "IRAQ", "BASTANIKR", "ZANJARAN",
};

/* Per-note microtonal cent offset for scale scl, root 0..11, MIDI note, and tuning mode TM_*. */
static inline int32_t scale_cents_at(uint32_t scl, uint32_t root, uint32_t note, uint32_t tmode)
{
    int32_t c;
    if (tmode == TM_12TET || scl >= NSCALES || MAQAM_SCALES[scl].trad == TR_WEST)
        return 0;
    c = (int32_t)MAQAM_SCALES[scl].cents[(note + 120u - (root % 12u)) % 12u];
    if (tmode == TM_24TET && c != 0)
        c = c < -25 ? -50 : c > 25 ? 50 : 0;
    return c;
}

/* Convert cents -> 1/4096 semitone (exact to 0.024 cents, zero division, symmetric rounding). */
static inline int32_t cents_to_q4096(int32_t c)
{
    int32_t a = c < 0 ? -c : c;
    int32_t r = (a * 41943 + 512) >> 10;
    return c < 0 ? -r : r;
}

/* 12-bit scale mask (CHR returns 0xFFF). */
static inline uint32_t maqam_mask(uint32_t scl)
{
    uint32_t m = scl < NSCALES ? (uint32_t)MAQAM_SCALES[scl].mask & 0xFFFu : 0xFFFu;
    return m ? m : 0xFFFu;
}
