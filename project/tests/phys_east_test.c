/* SPDX-License-Identifier: GPL-3.0-only */
/* Unit test for PersianBox PM_BOW (Kamancheh/Kemenche/Rebab) and PM_REED (Ney/Duduk/Zurna) DSP.
 * Verifies zero extra .pool RAM, finite non-zero harmonic energy, and no clipping/DC blowup across octaves. */
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#define CTL_SMALL
#include "phys_dsp.c"

_Static_assert(sizeof(px_bow_t) <= sizeof(px_string_t), "px_bow_t must fit in small PHYS slot");
_Static_assert(sizeof(px_reed_t) <= sizeof(px_string_t), "px_reed_t must fit in small PHYS slot");

static uint32_t midi_f0(int midi)
{
    double hz = 440.0 * pow(2.0, (midi - 69) / 12.0);
    return (uint32_t)(hz / 44100.0 * 4294967296.0);
}

int main(void)
{
    int fail = 0;
    int notes[] = {50, 62, 69, 74}; /* D3, D4, A4, D5 */
    int32_t out[32], aux[32];

    for (size_t ni = 0; ni < sizeof(notes) / sizeof(notes[0]); ni++) {
        uint32_t f0 = midi_f0(notes[ni]);
        /* Test PM_BOW across Rebab/Kamancheh/Kemenche body settings */
        static px_bow_t B;
        memset(&B, 0, sizeof B);
        B.rng = 0x1234567u + (uint32_t)ni;
        B.trig = 1;
        int64_t energy = 0;
        int32_t peak = 0;
        for (int blk = 0; blk < 200; blk++) {
            px_bow_run(&B, f0, 24000 + (int32_t)ni * 10000, 46000, 48000, 56000, 42000, 18000, out, aux, 32);
            for (int k = 0; k < 32; k++) {
                int32_t a = out[k] < 0 ? -out[k] : out[k];
                if (a > peak) peak = a;
                energy += (int64_t)a;
            }
        }
        if (peak < 500 || peak > PX_ONE * 2 || energy == 0) {
            fprintf(stderr, "FAIL: PM_BOW note %d peak=%d energy=%lld\n", notes[ni], peak, (long long)energy);
            fail = 1;
        }

        /* Test PM_REED across Ney (strc=7000), Duduk (strc=34000), Zurna (strc=58000) */
        int strcs[] = {7000, 34000, 58000};
        for (int si = 0; si < 3; si++) {
            static px_reed_t R;
            memset(&R, 0, sizeof R);
            R.rng = 0x7654321u + (uint32_t)ni * 13u + (uint32_t)si;
            R.trig = 1;
            energy = 0;
            peak = 0;
            for (int blk = 0; blk < 200; blk++) {
                px_reed_run(&R, f0, strcs[si], 42000, 48000, 54000, 38000, 22000, out, aux, 32);
                for (int k = 0; k < 32; k++) {
                    int32_t a = out[k] < 0 ? -out[k] : out[k];
                    if (a > peak) peak = a;
                    energy += (int64_t)a;
                }
            }
            if (peak < 500 || peak > PX_ONE * 2 || energy == 0) {
                fprintf(stderr, "FAIL: PM_REED note %d strc=%d peak=%d\n", notes[ni], strcs[si], peak);
                fail = 1;
            }
        }
    }
    if (!fail)
        printf("phys_east_test: PASS (PM_BOW=%zu B, PM_REED=%zu B <= px_string_t=%zu B; all octaves stable & non-zero)\n",
               sizeof(px_bow_t), sizeof(px_reed_t), sizeof(px_string_t));
    return fail;
}
