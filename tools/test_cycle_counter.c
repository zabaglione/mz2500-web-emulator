/* Regression: a NOP must cross the WASM32 unsigned-long boundary. */
#include "z80/z80.h"
#include <inttypes.h>
static uint8_t read_nop(void *data, uint16_t address) {
    (void)data; (void)address; return 0;
}
int main(void) {
    z80 cpu;
    z80_init(&cpu);
    cpu.read_byte = read_nop;
    cpu.cyc = UINT64_C(4294967294);
    z80_step(&cpu);
    if (cpu.cyc != UINT64_C(4294967298)) {
        fprintf(stderr, "cycle counter rollover: %" PRIu64 "\n", cpu.cyc);
        return 1;
    }
    puts("64-bit cycle boundary passed");
    return 0;
}
