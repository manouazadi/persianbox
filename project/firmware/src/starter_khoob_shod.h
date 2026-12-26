/* SPDX-License-Identifier: GPL-3.0-only */
/* PersianBox: Built-in starter chamber arrangement inspired by
 * Homayoun Shajarian & Sohrab Pournazeri's "Khoob Shod" (خوب شد).
 * Key: C Bayat-e Kord (KURD-AR, scale 61: C Db Eb F G Ab Bb), 76 BPM, 4/4, 64 steps (4 bars).
 * Pure integer compact ROM tables; loaded on fresh boot only (never overwrites user autosave). */

static void pbox_set_note(track_t *t, uint32_t s, uint8_t note, uint8_t vel, uint8_t lvl, uint8_t flags)
{
    if (s >= NSTEP)
        return;
    t->step[s].note[0] = note;
    t->step[s].n = 1;
    t->step[s].time = ST_NOTE;
    t->step[s].vel = vel;
    t->step[s].lvl = lvl;
    t->step[s].flags = flags;
    t->step[s].rat = 0;
}

static void pbox_set_tie(track_t *t, uint32_t s)
{
    if (s >= NSTEP)
        return;
    t->step[s].n = 0;
    t->step[s].time = ST_TIE;
    t->step[s].flags = 0;
    t->step[s].rat = 0;
}

static void pbox_load_khoob_shod(void)
{
    uint32_t i, b, s;
    /* Track 1: TAR SMP - flowing 16th-note mezrab arpeggios across 4 bars (Cm->Db, Fm->Bbm, Db->Cm, Bbm->Db->Cm) */
    static const uint8_t TAR_NOTES[64] = {
        /* Bar 1: Cm (0..7), Db (8..15) */
        48, 55, 60, 63, 55, 60, 63, 55,  49, 56, 61, 65, 56, 61, 65, 56,
        /* Bar 2: Fm (16..23), Bbm (24..31) */
        53, 60, 65, 68, 60, 65, 68, 60,  46, 53, 58, 61, 53, 58, 61, 53,
        /* Bar 3: Db (32..39), Cm (40..47) */
        49, 56, 61, 65, 56, 61, 65, 56,  48, 55, 60, 63, 55, 60, 63, 55,
        /* Bar 4: Bbm (48..51), Db (52..55), Cm (56..63) */
        46, 53, 58, 61, 49, 56, 61, 65,  48, 55, 60, 63, 60, 55, 60, 55,
    };
    /* Track 2: PERS NEY - expressive yearning melody (0 = tie, 1 = rest, >=24 = MIDI note) */
    static const uint8_t NEY_SEQ[64] = {
        /* Bar 1 (Cm -> Db): G4(hold)-Ab4-G4-F4 | Eb4-F4-Eb4-Db4(hold) */
        67, 0,  0,  68, 67, 0,  65, 0,   63, 0,  65, 0,  63, 0,  61, 0,
        /* Bar 2 (Fm -> Bbm): Ab4(hold)-Bb4-C5-Bb4 | Ab4-G4-F4-Eb4(hold) */
        68, 0,  0,  70, 72, 0,  70, 0,   68, 0,  67, 0,  65, 0,  63, 0,
        /* Bar 3 (Db -> Cm): F4(hold)-G4-Ab4-G4 | F4-Eb4-Db4-C4(hold) */
        65, 0,  0,  67, 68, 0,  67, 0,   65, 0,  63, 0,  61, 0,  60, 0,
        /* Bar 4 (Bbm -> Db -> Cm): Eb4-F4-Eb4-Db4 | Db4-Eb4-Db4-C4(hold) */
        63, 0,  65, 0,  63, 0,  61, 0,   61, 0,  63, 0,  61, 0,  60, 0,
    };
    /* Track 3: BARBAT OUD - deep resonant bass roots & fifths (every 4 steps, tied between) */
    static const uint8_t OUD_ROOTS[16] = {
        48, 43, 49, 44,   /* Bar 1: C3/G2, Db3/Ab2 */
        41, 48, 46, 41,   /* Bar 2: F2/C3, Bb2/F2 */
        49, 44, 48, 43,   /* Bar 3: Db3/Ab2, C3/G2 */
        46, 49, 48, 43,   /* Bar 4: Bb2, Db3, C3/G2 */
    };
    /* Track 5: SANTUR SMP - delicate answering upper-register shimmer (0 = rest) */
    static const uint8_t SNTR_SEQ[64] = {
        /* Bar 1 answer */
        0, 0, 0, 0, 0, 0, 75, 0, 72, 0, 77, 0, 73, 0, 80, 0,
        /* Bar 2 answer */
        0, 0, 0, 0, 0, 0, 80, 0, 77, 0, 73, 0, 70, 0, 77, 0,
        /* Bar 3 answer */
        0, 0, 0, 0, 0, 0, 73, 0, 77, 0, 79, 0, 75, 0, 72, 0,
        /* Bar 4 answer */
        0, 0, 0, 0, 0, 0, 73, 0, 77, 0, 75, 0, 72, 0, 79, 0,
    };
    /* Track 6: KAMAN SMP - singing bowed counter-melody entering Bar 2..4 (0=tie, 1=rest, >=24=MIDI) */
    static const uint8_t KAMAN_SEQ[64] = {
        /* Bar 1: tender breathing space */
        1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
        /* Bar 2: F4-G4-Ab4-G4 */
        65, 0, 0, 0, 67, 0, 0, 0, 68, 0, 0, 0, 67, 0, 0, 0,
        /* Bar 3: Ab4-G4-F4-Eb4 */
        68, 0, 0, 0, 67, 0, 0, 0, 65, 0, 0, 0, 63, 0, 0, 0,
        /* Bar 4: Db4-Eb4-Db4-C4 */
        61, 0, 0, 0, 63, 0, 0, 0, 61, 0, 0, 0, 60, 0, 0, 0,
    };

    song.g[G_BPM] = 76;
    song.g[G_HKEY] = 0;         /* C */
    song.g[G_HSCL] = 61;        /* KURD-AR = Persian Bayat-e Kord (C Db Eb F G Ab Bb) */

    for (i = 0; i < NTRK; i++) {
        if (!is_drum(&trk[i])) {
            trk[i].p[P_ROOT] = 0;       /* C */
            trk[i].p[P_SCALE] = 61;     /* KURD-AR (Bayat-e Kord) */
            trk[i].p[P_TMODE] = TM_TRAD;
            trk[i].p[P_QUANT] = (i == 1u || i == 5u) ? 3 : 2;   /* NEY/KAMAN: ORIENT */
        }
    }

    /* Track 1: TAR SMP */
    steps_clear(&trk[0]);
    trk[0].p[P_SLEN] = 64;
    trk[0].p[P_LEVEL] = 96;
    trk[0].p[P_PAN] = -18;
    for (s = 0; s < 64u; s++) {
        uint8_t lvl = (s % 8u == 0u) ? LV_HARD : (s % 4u == 0u) ? LV_NORM : LV_SOFT;
        uint8_t vel = (s % 8u == 0u) ? 108 : (s % 4u == 0u) ? 92 : 76;
        pbox_set_note(&trk[0], s, TAR_NOTES[s], vel, lvl, 0);
    }
    trk[0].seq_active = 1;

    /* Track 2: PERS NEY */
    steps_clear(&trk[1]);
    trk[1].p[P_SLEN] = 64;
    trk[1].p[P_LEVEL] = 108;
    trk[1].p[P_PAN] = 8;
    for (s = 0; s < 64u; s++) {
        uint8_t n = NEY_SEQ[s];
        if (n == 0u)
            pbox_set_tie(&trk[1], s);
        else if (n >= 24u)
            pbox_set_note(&trk[1], s, n, 100, (s % 8u == 0u) ? LV_HARD : LV_NORM,
                          (s > 0u && NEY_SEQ[s - 1u] == 0u) ? SF_LEG : 0);
    }
    trk[1].seq_active = 1;

    /* Track 3: BARBAT OUD bass */
    steps_clear(&trk[2]);
    trk[2].p[P_SLEN] = 64;
    trk[2].p[P_LEVEL] = 100;
    trk[2].p[P_PAN] = -8;
    for (b = 0; b < 16u; b++) {
        uint32_t s0 = b * 4u;
        pbox_set_note(&trk[2], s0, OUD_ROOTS[b], (b & 1u) ? 88 : 106, (b & 1u) ? LV_NORM : LV_HARD, 0);
        pbox_set_tie(&trk[2], s0 + 1u);
        pbox_set_tie(&trk[2], s0 + 2u);
        pbox_set_tie(&trk[2], s0 + 3u);
    }
    trk[2].seq_active = 1;

    /* Track 4: PERSIAN Tombak/Daf 4/4 tasnif groove (16 steps) */
    steps_clear(&trk[3]);
    trk[3].p[P_SLEN] = 16;
    trk[3].p[P_LEVEL] = 94;
    dstep_set(&trk[3].dstep[0],  DL_KICK,  LV_HARD,  0);   /* Tom */
    dstep_set(&trk[3].dstep[2],  DL_RIM,   LV_GHOST, 0);   /* Ka ghost */
    dstep_set(&trk[3].dstep[3],  DL_RIM,   LV_GHOST, 0);
    dstep_set(&trk[3].dstep[4],  DL_SNARE, LV_NORM,  0);   /* Bak */
    dstep_set(&trk[3].dstep[6],  DL_KICK,  LV_NORM,  0);   /* Tom */
    dstep_set(&trk[3].dstep[7],  DL_RIM,   LV_GHOST, 0);
    dstep_set(&trk[3].dstep[8],  DL_KICK,  LV_HARD,  0);   /* Tom */
    dstep_set(&trk[3].dstep[10], DL_RIM,   LV_GHOST, 0);
    dstep_set(&trk[3].dstep[12], DL_SNARE, LV_NORM,  0);   /* Bak */
    dstep_set(&trk[3].dstep[14], DL_RIM,   LV_SOFT,  0);
    dstep_set(&trk[3].dstep[15], DL_RIM,   LV_GHOST, 0);
    /* Subtle Daf ring pulse on off-beat eighths */
    dstep_set(&trk[3].dstep[4],  DL_HAT,   LV_GHOST, 0);
    dstep_set(&trk[3].dstep[12], DL_HAT,   LV_GHOST, 0);
    trk[3].seq_active = 1;

    /* Track 5: SANTUR SMP */
    steps_clear(&trk[4]);
    trk[4].p[P_SLEN] = 64;
    trk[4].p[P_LEVEL] = 86;
    trk[4].p[P_PAN] = 24;
    for (s = 0; s < 64u; s++) {
        uint8_t n = SNTR_SEQ[s];
        if (n >= 24u)
            pbox_set_note(&trk[4], s, n, 86, LV_SOFT, 0);
    }
    trk[4].seq_active = 1;

    /* Track 6: KAMAN SMP */
    steps_clear(&trk[5]);
    trk[5].p[P_SLEN] = 64;
    trk[5].p[P_LEVEL] = 92;
    trk[5].p[P_PAN] = -22;
    for (s = 0; s < 64u; s++) {
        uint8_t n = KAMAN_SEQ[s];
        if (n == 0u)
            pbox_set_tie(&trk[5], s);
        else if (n >= 24u)
            pbox_set_note(&trk[5], s, n, 94, LV_NORM,
                          (s > 16u && KAMAN_SEQ[s - 1u] == 0u) ? SF_LEG : 0);
    }
    trk[5].seq_active = 1;

    /* Tracks 7 & 8 stay empty for live jamming (PHYS PERSIAN TAR / ARABIC kit) */
    song.sel = 0;
}
