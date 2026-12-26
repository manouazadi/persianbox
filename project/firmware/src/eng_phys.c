/* SPDX-License-Identifier: GPL-3.0-only
 * Copyright (C) 2026 Leo Kuroshita (@kurogedelic), Hügelton Instruments */
/* PHYS: physical models. The DSP is ported to fixed point from DaisySP (Electrosmith, Emilie Gillet;
 * MIT: phys_dsp.c) and Rings' sympathetic strings (Emilie Gillet; MIT: phys_symp.c); this file is the
 * Felucca engine around them.
 *
 * MODEL picks one of four (the values are stored: new ones are appended):
 *   MODAL   a bank of 12 band-pass modes (bells, bars, plates): STRC stretches the partials
 *           (below 0.25 compressed, 0.25..0.3 harmonic, above more and more inharmonic), BRIT
 *           keeps the high modes ringing and opens the strike, DAMP the decay (127 rings on),
 *           POS the strike position (the mode amplitudes follow cos(2 pi pos i), 0..1/4).
 *           Struck by an impulse into a low-pass; with BOW > 0 sustained by random hits (bowed /
 *           blown) at that level instead
 *   STRNG   an extended Karplus-Strong string, plucked by a noise burst one period long: STRC
 *           below ~0.25 a curved bridge (buzzy, sitar-like), above it dispersion (stiff, piano-
 *           like), BRIT the burst's tone and the loop filter, DAMP the decay, POS the pluck
 *           position (a comb on the burst, 0 = none); BOW > 0 again sustains it by random hits
 *   MEMB    a struck drum head: the modal bank with the modes of a circular membrane. HARM blends an
 *           ideal head (inharmonic: toms, timpani) into a loaded one (harmonic overtones: a tabla-like
 *           hand drum), POS goes from the centre (round, only the circular modes) to the rim, BEND
 *           drops the pitch after the strike (up to 12 semitones); BRIT, DAMP as MODAL
 *   SYMP    the plucked string with three sympathetic strings that ring along (a sitar's, a
 *           harp's): CHRD tunes them (OCT 5TH 4TH MAJ MIN SUS 7TH above the note, ROOT: the track's
 *           scale root, its fifth and octave around C3), SYMP how much they take from the string, BUZZ
 *           the curved bridge; BRIT, DAMP as STRNG
 * ACC is the accent at full velocity (brighter, longer, louder strike; velocity scales it), EXC
 * mixes the exciter itself into the output (the mallet / pick). The track's ENV / LFO -> FLT move BRIT.
 *
 * Polyphony 3 per part (engine_t.poly): each part's voices 0..2 own a state slot (SYMP's, the largest:
 * the string's 512 + 128 sample lines, Q20, and three 256-sample sympathetic lines, 16-bit). SLOOP 2.5:
 * the slots live in the part's engine arena (engines.c eng_arena_of), shared with GRAIN and FM6. Voice amplitude: the track's ADSR as for every
 * engine; the presets hold SUS at 127 so the model's own decay is heard and REL damps it after the key.
 * Cost (host, 8 notes asked = 3 voices): see the README and cpu_baseline.txt. */
#include "phys_dsp.c"
#include "phys_symp.c"

enum { PM_MODAL, PM_STRING, PM_MEMB, PM_SYMP, PM_BOW, PM_REED, PM_COUNT };
#define PHYS_POLY 3
/* output: model 1.0 -> this (VOICE_FS scale), then a soft knee; per model (a strike of all the modes in
 * phase peaks high but is short) */
static const int32_t PHYS_GAIN[PM_COUNT] = {56000, 48000, 135000, 36000, 62000, 58000};   /* (SLOOP 2.5: x2, x4, x1.5, x3: the
                                                                               * level of SLOOP's other engines) */

typedef struct {
    uint8_t model;               /* PM_* the state belongs to */
    union {
        px_modal_t m;            /* MODAL, MEMB */
        px_string_t s;
        px_symp_t y;
        px_bow_t b;              /* BOW: Kamancheh, Kemenche, Rebab */
        px_reed_t r;             /* REED: Ney, Duduk, Zurna */
    } u;
} phys_slot_t;


static const char *const N_PHYS_MODEL[] = {"MODAL", "STRNG", "MEMB", "SYMP", "BOW", "REED"};
static const char *const N_PHYS_CHORD[] = {"OCT", "5TH", "4TH", "MAJ", "MIN", "SUS", "7TH", "ROOT", "SHUR", "RAST", "HIJZ", "SEGH", 0};
/* per model: STRC .. EXC under their own names (phys_desc; range and default as edit[], 0 = edit[]) */
static const param_desc_t PHYS_D_HARM = {"HARM", F_PCT, 0, 127, 64, 0, 0};
static const param_desc_t PHYS_D_BEND = {"BEND", F_PCT, 0, 127, 0, 0, 0};
static const param_desc_t PHYS_D_CHRD = {"CHRD", F_INT, 0, 127, 64, N_PHYS_CHORD, 0};
static const param_desc_t PHYS_D_SYMP = {"SYMP", F_PCT, 0, 127, 20, 0, 0};
static const param_desc_t PHYS_D_BUZZ = {"BUZZ", F_PCT, 0, 127, 0, 0, 0};
static const param_desc_t *const PHYS_DESC[PM_COUNT][8] = {
    [PM_MEMB] = {0, &PHYS_D_HARM, 0, 0, 0, 0, &PHYS_D_BEND, 0},
    [PM_SYMP] = {0, &PHYS_D_CHRD, 0, 0, &PHYS_D_SYMP, 0, &PHYS_D_BUZZ, 0},
};

CTL_SMALL static const param_desc_t *phys_desc(const track_t *t, uint32_t k)
{
    return k < 8u ? PHYS_DESC[(uint32_t)t->p[P_E0] % PM_COUNT][k] : 0;
}

/* SYMP: the sympathetic strings above the note, cents (CHRD's names) */
static const int16_t PHYS_CHORDS[11][PX_NSYMP] = {
    {-1200, 1200, 2400}, {700, 1200, 1900}, {500, 1200, 1700}, {400, 700, 1200},
    {300, 700, 1200}, {200, 700, 1400}, {400, 700, 1000},
    {150, 500, 700},     /* SHUR (E-koron, F, G) */
    {350, 700, 1050},    /* RAST (E-koron, G, B-koron) */
    {113, 385, 702},     /* HIJAZ (53-TET Ottoman) */
    {350, 700, 850},     /* SEGAH (koron 3rd, 5th, 6th) */
};
static const int8_t PHYS_DETUNE[PX_NSYMP] = {1, -1, 0};   /* 1/16 semitone (6 cents): the strings beat a little */

/* SLOOP 2.5: the slots live in the part's engine arena (engines.c), in one of two layouts over the same
 * bytes: SYMP (the largest: a string and three sympathetic lines) two slots, the other models three
 * smaller ones (a string or a modal bank). A switch of layout starts the part's notes over, as a MODEL
 * change under a note always did. SYMP plays two voices (phys_poly), the others three. */
#define PHYS_SLOT_BIG ((sizeof(phys_slot_t) + 7u) & ~7u)
#define PHYS_SLOT_SMALL ((__builtin_offsetof(phys_slot_t, u) + sizeof(px_string_t) + 7u) & ~7u)
#define PHYS_ARENA (2u * PHYS_SLOT_BIG > 3u * PHYS_SLOT_SMALL ? 2u * PHYS_SLOT_BIG : 3u * PHYS_SLOT_SMALL)
_Static_assert(sizeof(px_modal_t) <= sizeof(px_string_t) && sizeof(px_bow_t) <= sizeof(px_string_t) && sizeof(px_reed_t) <= sizeof(px_string_t), "a small PHYS slot holds MODAL, MEMB, BOW, and REED");
static uint8_t phys_lay[NTRK];          /* 1 + the layout the slots are in (0 small, 1 SYMP), 0 = none yet */
static uint32_t phys_poly(const track_t *t)
{
    return (uint32_t)t->p[P_E0] % PM_COUNT == PM_SYMP ? 2u : 3u;
}
static phys_slot_t *phys_slot_of(track_t *t, voice_t *v)
{
    uint32_t i, p, big, k, sz;
    uint8_t *a;
    if (t < &trk[0] || t >= &trk[NTRK])
        return 0;
    p = (uint32_t)(t - trk);
    i = (uint32_t)(v - t->v);
    big = (uint32_t)t->p[P_E0] % PM_COUNT == PM_SYMP;
    if (i >= phys_poly(t))
        return 0;
    a = (uint8_t *)eng_arena_of(t, ENGI_PHYS);
    if (!a)
        return 0;                                        /* (no arena lent to the track: silent, engines.c) */
    sz = big ? PHYS_SLOT_BIG : PHYS_SLOT_SMALL;
    if (phys_lay[p] != big + 1u) {                       /* the other layout: every slot starts over */
        for (k = 0; k < phys_poly(t); k++)
            ((phys_slot_t *)(a + k * sz))->model = 0xFF;
        phys_lay[p] = (uint8_t)(big + 1u);
    }
    return (phys_slot_t *)(a + i * sz);
}

/* a clean state for model md (only its own part of the union: a small slot holds no more) */
static void phys_reset(phys_slot_t *S, uint32_t md, uint32_t seed)
{
    uint32_t i, *w = (uint32_t *)&S->u;
    uint32_t n = md == PM_SYMP ? sizeof(px_symp_t) : md == PM_STRING ? sizeof(px_string_t) : md == PM_BOW ? sizeof(px_bow_t) : md == PM_REED ? sizeof(px_reed_t) : sizeof(px_modal_t);
    for (i = 0; i < n / 4u; i++)
        w[i] = 0;
    S->model = (uint8_t)md;
    seed |= 1u;
    switch (md) {
    case PM_STRING:
    case PM_SYMP:                                        /* (the main string is the union's px_string_t) */
        S->u.s.rng = seed;
        S->u.s.src = 1u << 30;
        break;
    case PM_BOW:
        S->u.b.rng = seed;
        break;
    case PM_REED:
        S->u.r.rng = seed;
        break;
    default:
        S->u.m.rng = seed;
        break;
    }
}

CTL_SMALL static void phys_note_on(track_t *t, voice_t *v)
{
    phys_slot_t *S = phys_slot_of(t, v);
    uint32_t md = (uint32_t)t->p[P_E0] % PM_COUNT;
    if (!S)
        return;
    if ((!v->env && !v->env_out) || S->model != md)     /* a fresh voice (not a retrigger): from rest */
        phys_reset(S, md, rng());
    switch (md) {
    case PM_MODAL:
    case PM_MEMB:
        S->u.m.trig = 1;                                 /* a retrigger strikes the ringing body again */
        break;
    case PM_BOW:
        S->u.b.trig = 1;
        break;
    case PM_REED:
        S->u.r.trig = 1;
        break;
    default:                                             /* STRNG, SYMP */
        S->u.s.trig = 1;
        break;
    }
}

/* SYMP: the sympathetic strings' pitches (cycles Q32) by CHRD: a chord above the note, or ROOT */
static __attribute__((noinline)) void phys_symp_pitches(const track_t *t, const vmod_t *m, uint32_t *f)
{
    uint32_t c = ((uint32_t)t->p[P_E1] * 12u) >> 7, k;  /* 0..11 */
    if (c >= 12u) c = 11u;
    for (k = 0; k < PX_NSYMP; k++) {
        int32_t p16 = PHYS_DETUNE[k];
        if (c == 7u)
            p16 += (48 + t->p[P_ROOT] + (k == 1u ? 7 : k == 2u ? 12 : 0)) * 16;
        else {
            uint32_t ci = c < 7u ? c : c - 1u;
            p16 += m->pitch16 + ((PHYS_CHORDS[ci][k] * 41) >> 8);
        }
        f[k] = pitch_inc(clamp(p16, 0, 2047));
    }
}

static void phys_render(track_t *t, voice_t *v, int32_t *out, uint32_t n, const vmod_t *m)
{
    const int16_t *p = t->p;
    phys_slot_t *S = phys_slot_of(t, v);
    uint32_t md = (uint32_t)p[P_E0] % PM_COUNT, i, f0 = m->inc;
    int32_t y[CTL], ax[CTL];
    int32_t strc = p[P_E1] * 516, brit = clamp(p[P_E2] * 516 + m->cutoff * 2, 0, 65536);   /* Q16 0..1 */
    int32_t damp = p[P_E3] * 516, pos = p[P_E4], exc = p[P_E7] * 258;   /* exc Q15 */
    int32_t bow = p[P_E6] * 206;                         /* BOW: Dust at up to 0.4 (DaisySP's sustain: 1) */
    int32_t acc = clamp(p[P_E5] * v->vel * 4, 0, 65536);   /* ACC at full velocity, Q16 */
    int32_t g = PHYS_GAIN[md];
    if (!S)
        return;
    if (n > CTL)
        n = CTL;
    if (S->model != md)                                  /* MODEL changed under a sounding note */
        phys_reset(S, md, rng());
    switch (md) {
    case PM_MODAL: {
        px_modal_blk_t B;
        px_modal_block(&B, &S->u.m, f0, strc, brit, damp, acc, pos * 129, bow);   /* pos 0..1/4 */
        px_modal_run(&B, &S->u.m, y, ax, n);
        break;
    }
    case PM_MEMB: {
        px_modal_blk_t B;
        px_memb_block(&B, &S->u.m, f0, strc, brit, damp, acc, pos * 516, p[P_E6] * 6192);   /* BEND 0..12 st */
        px_modal_run(&B, &S->u.m, y, ax, n);
        break;
    }
    case PM_STRING: {
        px_string_blk_t B;
        px_string_block(&B, &S->u.s, f0, strc, brit, damp, acc, bow, pos * 516);   /* 0..1/2 period */
        px_string_excite(&B, &S->u.s, ax, n);
        px_string_run(&B, &S->u.s, ax, y, n);
        break;
    }
    case PM_BOW: {
        px_bow_run(&S->u.b, f0, strc, brit, damp, acc, bow, pos * 516, y, ax, n);
        break;
    }
    case PM_REED: {
        px_reed_run(&S->u.r, f0, strc, brit, damp, acc, bow, pos * 516, y, ax, n);
        break;
    }
    default: {                                           /* SYMP */
        px_string_blk_t B;
        uint32_t f[PX_NSYMP];
        phys_symp_pitches(t, m, f);
        px_string_block(&B, &S->u.y.s, f0, 16384 - p[P_E6] * 129, brit, damp, acc, 0, 0);   /* BUZZ: STRC 0.25 .. 0 */
        px_string_excite(&B, &S->u.y.s, ax, n);
        px_string_run(&B, &S->u.y.s, ax, y, n);
        px_symp_block(&S->u.y, f, brit, damp, pos * 516);
        px_symp_run(&S->u.y, y, y, n);
        break;
    }
    }
    /* Lightweight acoustic wood/skin soundbox post-filter for PM_STRING & PM_SYMP (~35% wet, .bss only) */
    if (md == PM_STRING || md == PM_SYMP) {
        static struct {
            px_svf_t c1, c2;
            int32_t s1, s2, s3, s4;
        } phys_body[NTRK];
        uint32_t tp = (uint32_t)(t - trk) % NTRK;
        uint32_t fb1 = (uint32_t)(235 + ((brit * 90) >> 16)) * 97391u;
        uint32_t fb2 = (uint32_t)(920 + ((brit * 520) >> 16)) * 97391u;
        px_svf_coef(&phys_body[tp].c1, fb1 > 1800000000u ? 1800000000u : fb1, 320u);
        px_svf_coef(&phys_body[tp].c2, fb2 > 1800000000u ? 1800000000u : fb2, 380u);
        for (i = 0; i < n; i++) {
            int32_t x = y[i];
            int32_t b1 = px_svf_bp(&phys_body[tp].c1, x, &phys_body[tp].s1, &phys_body[tp].s2);
            int32_t b2 = px_svf_bp(&phys_body[tp].c2, x, &phys_body[tp].s3, &phys_body[tp].s4);
            /* ~65% dry + ~35% parallel wood/skin body resonance */
            y[i] = px_m(x, 42600, 16) + px_m(b1 + b2, 18000, 16);
        }
    }
    for (i = 0; i < n; i++) {
        int32_t s = px_m(y[i] + px_m(ax[i], exc, 15), g, 20), a = s < 0 ? -s : s;
        if (a > 24000) {                                 /* soft knee: only peaks saturate */
            a = 24000 + (softclip(clamp(a - 24000, 0, 1 << 20) * 2) >> 1);
            s = s < 0 ? -a : a;
        }
        out[i] += voice_amp(s, m, i) << 1;
    }
}

/* MODAL partials by STRC: 34 harmonic, 70 1 : 2.83 : 5.48 : 8.90 (a free bar, a chime: 1 : 2.76 : 5.40 : 8.93),
 * 98 1 : 3.57 : 7.65, 116 1 : 4.0 : 9.0 (a tuned bar: 1 : 4 : 10) */
static const preset_t PHYS_PRESETS[] = {
    /* Persian, Ottoman/Turkish & Arabic instruments (16th c. Safavid/Ottoman court -> modern) */
    {"PERSIAN TAR", {PM_SYMP, 88, 92, 98, 76, 112, 24, 14}, {0, 100, 127, 74}, 0, 0, FX(0, 12, 22, 50)},
    {"SETAR",       {PM_SYMP, 88, 100, 102, 70, 102, 18, 12},{0, 100, 127, 82}, 0, 0, FX(0, 14, 26, 58)},
    {"SANTUR",      {PM_SYMP, 12, 110, 108, 48, 114, 4, 10}, {0, 100, 127, 88}, 0, 0, FX(0, 16, 28, 62)},
    {"BARBAT OUD",  {PM_STRING, 36, 52, 88, 52, 102, 0, 10}, {0, 100, 127, 68}, 0, 0, FX(0, 10, 20, 46)},
    {"16C CHANG",   {PM_SYMP, 75, 80, 108, 64, 96, 0, 6},    {0, 100, 127, 94}, 0, 0, FX(0, 18, 30, 68)},
    {"OTT TANBUR",  {PM_SYMP, 98, 86, 112, 74, 94, 38, 6},   {0, 100, 127, 96}, 0, 0, FX(0, 12, 24, 60)},
    {"BAGLAMA",     {PM_STRING, 48, 94, 90, 20, 110, 0, 8},  {0, 100, 127, 64}, 0, 0, FX(0, 14, 24, 44)},
    {"QANUN",       {PM_STRING, 28, 112, 92, 12, 114, 0, 8}, {0, 100, 127, 76}, 0, 0, FX(0, 16, 26, 54)},
    {"KAMANCHEH",   {PM_BOW, 52, 76, 100, 34, 100, 72, 12},  {28, 100, 127, 76}, 0, 1, FX(0, 14, 24, 60)},
    {"KEMENCHE",    {PM_BOW, 104, 96, 94, 26, 106, 84, 14},  {18, 100, 127, 64}, 0, 1, FX(0, 12, 20, 48)},
    {"16C REBAB",   {PM_BOW, 20, 58, 102, 40, 92, 64, 16},   {34, 100, 127, 80}, 0, 1, FX(0, 10, 24, 62)},
    {"YAYLI TNB",   {PM_BOW, 66, 68, 114, 28, 88, 66, 8},    {42, 100, 127, 88}, 0, 1, FX(0, 18, 30, 74)},
    {"PERSIAN NEY", {PM_REED, 14, 66, 106, 52, 90, 62, 22},  {34, 100, 127, 78}, 0, 1, FX(0, 16, 32, 72)},
    {"TURK NEY",    {PM_REED, 8, 58, 110, 46, 84, 54, 26},   {40, 100, 127, 86}, 0, 1, FX(0, 18, 36, 78)},
    {"DUDUK",       {PM_REED, 66, 50, 106, 26, 92, 58, 10},  {44, 100, 127, 82}, 0, 1, FX(0, 12, 28, 70)},
    {"16C ZURNA",   {PM_REED, 114, 104, 98, 34, 112, 86, 12},{14, 100, 127, 56}, 0, 1, FX(10, 8, 20, 48)},
    {"TOMBAK PM",   {PM_MEMB, 114, 78, 58, 46, 106, 18, 22}, {0, 100, 127, 58}, 0, 0, FX(0, 0, 10, 30)},
    {"DAF FRAME",   {PM_MEMB, 96, 66, 76, 62, 102, 10, 28},  {0, 100, 127, 68}, 0, 0, FX(0, 0, 14, 42)},
    /* Essential classics retained */
    {"NYLON GTR",   {PM_STRING, 40, 50, 80, 30, 80, 0, 10},  {0, 100, 127, 50}, 0, 0, FX(0, 10, 15, 35)},
    {"SITAR",       {PM_SYMP, 127, 80, 88, 64, 100, 92, 0},  {0, 100, 127, 90}, 0, 0, FX(0, 10, 20, 50)},
    {"TANPURA",     {PM_SYMP, 0, 70, 120, 90, 80, 110, 0},   {0, 100, 127, 100}, 0, 0, FX(0, 10, 10, 60)},
    {"BELL TREE",   {PM_MODAL, 70, 100, 106, 12, 100, 0, 6}, {0, 100, 127, 96}, 0, 0, FX(0, 20, 30, 60)},
    {"TABLA",       {PM_MEMB, 120, 70, 70, 50, 110, 20, 30}, {0, 100, 127, 50}, 0, 0, FX(0, 0, 10, 25)},
};

static const engine_t ENG_PHYS = {
    .name = "PHYS",
    .page_title = {"BODY", "EXCT"},
    .edit = {
        {"MODEL", F_ENUM, 0, PM_COUNT - 1, 0, N_PHYS_MODEL, 0},
        {"STRC", F_PCT, 0, 127, 64, 0, 0},
        {"BRIT", F_PCT, 0, 127, 80, 0, 0},
        {"DAMP", F_PCT, 0, 127, 80, 0, 0},
        {"POS", F_PCT, 0, 127, 20, 0, 0},
        {"ACC", F_PCT, 0, 127, 90, 0, 0},
        {"BOW", F_PCT, 0, 127, 0, 0, 0},
        {"EXC", F_PCT, 0, 127, 0, 0, 0},
    },
    .presets = PHYS_PRESETS,
    .npresets = NELEM(PHYS_PRESETS),
    .note_on = phys_note_on,
    .render = phys_render,
    .fil_page = -1,
    .color = 0xFD8F,
    .macro = {P_E1, P_E2, P_E3, P_E4},
    .poly = PHYS_POLY,
    .desc = phys_desc,
};
