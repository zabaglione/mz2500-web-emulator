// Run with em++ (wasm32) against libmz2500_core.a. A CPU-only reset must
// preserve the device timeline, including all bits above the 32-bit boundary.
#include "core/mz2500.h"
#include <cstdio>
#include <memory>

int main() {
    auto machine = std::make_unique<mz::Mz2500>();
    constexpr uint64_t ticks = (uint64_t{1} << 32) + 2;
    machine->test_set_cycles(ticks);
    machine->system_reset();
    if (machine->cycles() != ticks) {
        std::fprintf(stderr, "CPU reset truncated the cycle counter\n");
        return 1;
    }
    std::puts("64-bit CPU reset passed");
}
