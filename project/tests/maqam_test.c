/* SPDX-License-Identifier: GPL-3.0-only */
/* Unit test for PersianBox 76-scale microtonal catalog and pitch math. */
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include "scales_maqam.h"

static int fail = 0;
#define CHK(cond, ...) do { if (!(cond)) { fprintf(stderr, "FAIL: " __VA_ARGS__); fprintf(stderr, "\n"); fail = 1; } } while (0)

int main(void)
{
    uint32_t i, pc, n_west = 0, n_pers = 0, n_turk = 0, n_arab = 0;
    CHK(NSCALES == 76u, "expected 76 scales, got %u", (unsigned)NSCALES);
    for (i = 0; i < NSCALES; i++) {
        const maqam_scale_t *sc = &MAQAM_SCALES[i];
        CHK(sc->name && sc->name[0] != 0, "scale %u has empty name", (unsigned)i);
        CHK((sc->mask & 1u) != 0, "scale %s missing root bit 0", sc->name);
        CHK(sc->shahid < 7u, "scale %s invalid shahid %u", sc->name, (unsigned)sc->shahid);
        for (pc = 0; pc < 12u; pc++) {
            if (sc->cents[pc] != 0)
                CHK(((sc->mask >> pc) & 1u) != 0, "scale %s has cent offset on inactive pc %u", sc->name, (unsigned)pc);
            CHK(sc->cents[pc] >= -100 && sc->cents[pc] <= 100, "scale %s cent out of range on pc %u", sc->name, (unsigned)pc);
        }
        if (sc->trad == TR_WEST) {
            n_west++;
            for (pc = 0; pc < 12u; pc++)
                CHK(sc->cents[pc] == 0, "Western scale %s must have 0 cents", sc->name);
        } else if (sc->trad == TR_PERS) n_pers++;
        else if (sc->trad == TR_TURK) n_turk++;
        else if (sc->trad == TR_ARAB) n_arab++;
    }
    CHK(n_west == 16u && n_pers == 16u && n_turk == 24u && n_arab == 20u,
        "bank counts mismatch: %u/%u/%u/%u", n_west, n_pers, n_turk, n_arab);

    /* Persian Shur (16) on D (2): E (MIDI 64 -> pc 2 above D) is -50c koron */
    CHK(scale_cents_at(16, 2, 64, TM_TRAD) == -50, "SHUR E-koron expected -50c, got %d", scale_cents_at(16, 2, 64, TM_TRAD));
    CHK(scale_cents_at(16, 2, 64, TM_24TET) == -50, "SHUR 24-TET expected -50c");
    CHK(scale_cents_at(16, 2, 64, TM_12TET) == 0, "SHUR 12-TET must snap to 0c");

    /* Ottoman Rast (32) on C (0): Segah (E=4) = 17 commas -> -15c (<= 0.5c error vs 17*1200/53 - 400 = -15.09c) */
    int32_t rast_e = scale_cents_at(32, 0, 64, TM_TRAD);
    double exact_17k = 17.0 * 1200.0 / 53.0 - 400.0;
    CHK(fabs((double)rast_e - exact_17k) <= 0.5, "RAST 17k accuracy error: got %d vs %.2f", rast_e, exact_17k);
    CHK(scale_cents_at(32, 0, 64, TM_24TET) == 0, "RAST -15c should quantize to 0c in 24-TET");

    /* Arabic Bayati (57) on D (2): E-half-flat = -50c */
    CHK(scale_cents_at(57, 2, 64, TM_TRAD) == -50, "BAYATI E-half-flat expected -50c");
    CHK(scale_cents_at(57, 2, 64, TM_12TET) == 0, "BAYATI 12-TET must snap to 0c");

    /* cents_to_q4096 precision: +-100c == +-4096, +-50c == +-2048 */
    CHK(cents_to_q4096(100) == 4096, "100c -> %d (expected 4096)", cents_to_q4096(100));
    CHK(cents_to_q4096(-100) == -4096, "-100c -> %d (expected -4096)", cents_to_q4096(-100));
    CHK(cents_to_q4096(50) == 2048, "50c -> %d (expected 2048)", cents_to_q4096(50));
    CHK(cents_to_q4096(-50) == -2048, "-50c -> %d (expected -2048)", cents_to_q4096(-50));
    CHK(cents_to_q4096(-15) == -614, "-15c -> %d (expected -614)", cents_to_q4096(-15));

    if (!fail)
        printf("maqam_test: PASS (76 scales: 16 WEST / 16 PERS / 24 TURK / 20 ARAB, sub-cent math exact)\n");
    return fail;
}
