// Native replacement for the MZ-2500 IPL ROM boot sequence.
//
// This is host-side code, not Z80 code, and contains no ROM-derived bytes.
// It re-implements the documented IPLPRO floppy boot convention used by this
// repository's build tools (games/neko_can_run/tools/make_d88.py,
// shared/mz2500/d88.py):
//
//   C=0/H=1/R=1: header 01h "IPLPRO", 12-byte title,
//     [0x18:0x1A] entry address, [0x20:0x30] physical destination banks
//     terminated by FFh, [0x30:0x37] CPU block 0-6 bank assignments
//   source bank n: C=n/H=0/R=1..16 followed by C=n+1/H=1/R=1..16
//
// Single-bank images made by this repository before multi-bank support used
// C=0/H=0 followed by C=1/H=0.  That layout remains supported so existing
// ROM-free software keeps booting unchanged.
//
// It also establishes the initial device state the real IPL leaves behind:
// CPU block 7 mapped to bank 0Fh, kanji bank register = 0 (bank 39h reads as
// PCG RAM), PCG/VRAM zero-cleared, interrupts masked.
#include <cstdio>
#include <cstring>

#include "core/mz1m10.h"
#include "core/mz2500.h"

namespace mz {

void Mz2500::reset_peripherals_for_boot() {
    // IPL starts a new machine-time epoch. Establish it before any device
    // reset calls update_ppi_outputs(), which flushes the OPN to cpu_.cyc.
    // Leaving the previous session's cycle count here made a freshly reset
    // OPN regenerate that entire elapsed interval as stale audio.
    cpu_.cyc = 0;
    video_writes_.clear();
    fdc_.reset();
    opn_.reset();
    update_boot_sense_inputs();
    adpcm_.reset();
    opn_addr_ = 0;
    std::memset(opn_regs_, 0, sizeof(opn_regs_));
    std::memset(fm_keyon_, 0, sizeof(fm_keyon_));

    mouse_.reset();
    sio_.reset();
    sio_dtr_[0] = sio_dtr_[1] = false;
    write_sio_clock_control(0);

    pit_counting_ = false;
    for (auto& channel : pit_) channel = PitChannel{};
    pit_next_fire_ = 0;
    for (auto& pending : int_pending_) pending = false;
    for (auto& vector : int_vectors_) vector = 0;
    int_select_ = 0;
    tick_next_[0] = tick_next_[1] = 0;
    last_vblank_frame_ = ~0ULL;

    pio_a_ = 0;
    std::memset(pio_ctrl_, 0, sizeof(pio_ctrl_));
    std::memset(ppi_, 0, sizeof(ppi_));
    // The firmware's no-media CMT path sends STOP/PLAY through port A
    // without first writing a mode-set word. Start the IPL-visible recorder
    // wiring in its normal configuration: A/C output and B input.
    ppi_control_ = 0x82;
    cmt_.reset(0);       // media and head position survive RESET; motor stops
    update_ppi_outputs();
    printer_.reset(0);   // external output already accepted survives RESET
    sasi_.reset_machine(); // target media and option ROM survive RESET
    bank_mode_ = 0;
    compat_vram_control_ = 0;
    compat_background_ = 0;
    compat_text_colour_ = 7;
    compat_graphics_mask_ = 0;
    joy_enable_ = 0;
    joy_mask_ = 0;

    crtc_index_ = 0;
    font_size_ = 0;
    std::memset(crtc_regs_, 0, sizeof(crtc_regs_));
    crtc_vwin_written_ = false;
    crtc_hwin_written_ = false;
    cg_mask_ = 0;

    std::memset(gde_regs_, 0, sizeof(gde_regs_));
    gde_index_ = 0;
    gde_autoinc_ = false;
    gde_busy_until_ = 0;
    std::memset(gvram_latch_, 0, sizeof(gvram_latch_));
    for (auto& line : raster_line_) line = RasterLineState{};
    cpu_half_cycle_ = 0;
    step_external_wait_ = 0;
    cpu_step_active_ = false;
    cpu_reset_pending_ = false;
}

bool Mz2500::native_boot_with_header(
    const uint8_t* header,
    const std::function<bool(int, int, uint8_t*)>& load_bank,
    const char* source_name) {
    mem_.clear(); // native bootstrap policy: clear main RAM, VRAM, and PCG
    real_ipl_ram_init_pending_ = false;
    reset_peripherals_for_boot();

    // The native bootstrap replaces firmware which programs the 8255 to
    // MZ-2500 mode: A and both halves of C output, B input (82h).
    ppi_control_ = 0x82;
    update_ppi_outputs();
    // CRTC reg 00h as real firmware leaves it: 25 rows, one text
    // page, 8-colour text over 16-colour graphics.
    crtc_regs_[0x00] = 0x05;
    // port F6h graphic mask: all three guns on, matching what the real IPL
    // leaves behind.
    cg_mask_ = 0x07;
    // MZ-1M10 palette RAM as the firmware leaves it (core/mz1m10.h). It is
    // not cleared: the board keeps whatever was written to it, and the
    // firmware writes a full table on the way through, so a program that
    // programs only the entries it uses finds the rest already sensible.
    // Zeroing it here instead put every unwritten entry at black, and the
    // renderer switches the whole screen - text included - to the board as
    // soon as one entry is written, so such a program came up blank.
    mz1m10_firmware_palette(palette_);
    // ...and the flag that says a *program* has written the board. The
    // renderer routes the screen through the RGB444 entries only from then
    // on, so until it flips, a machine whose program never touches the
    // board (one running in its "no palette board" mode, say) shows the
    // fixed digital colours rather than the table above.
    palette_written_ = false;
    // This path skips the real firmware, so provide the handoff observed
    // from a real-ROM boot: mixer/direction 7Fh (port A output, port B input)
    // and port A 04h (digital palette). Keep these platform bootstrap writes
    // out of the program-write trace.
    opn_.set_ssg_io_handoff(0x7F, 0x04);
    opn_regs_[0x07] = 0x7F;
    opn_regs_[0x0E] = 0x04;
    fdc_.set_internal_drive_bank(false, cpu_.cyc);

    uint8_t payload_banks[16] = {};
    int payload_count = 0;
    bool bank_list_terminated = false;
    for (int index = 0; index < 16; index++) {
        const uint8_t value = header[0x20 + index];
        if (value == 0xFF) {
            bank_list_terminated = true;
            break;
        }
        if (value >= BankedMemory::NUM_BANKS) {
            std::fprintf(stderr, "[ipl] unsupported destination bank %02Xh\n", value);
            return false;
        }
        payload_banks[payload_count++] = value;
    }
    if (!bank_list_terminated || payload_count == 0) {
        std::fprintf(stderr, "[ipl] invalid or unterminated payload bank list\n");
        return false;
    }

    for (int index = 0; index < payload_count; index++) {
        uint8_t* dest = mem_.bank_ptr(payload_banks[index]);
        if (!load_bank(index, payload_count, dest)) {
            std::fprintf(stderr, "[ipl] payload bank %d unreadable (%s)\n",
                         index, source_name);
            return false;
        }
    }

    for (int block = 0; block < 7; block++) mem_.set_map(block, header[0x30 + block]);
    mem_.set_map(7, 0x0F);
    mem_.set_kanji_bank(0);
    int_select_ = 0;
    // the real IPL leaves an identity text CLUT behind (text works from the
    // firmware onward); the game only rewrites it in set_palette
    for (int i = 0; i < 16; i++) crtc_regs_[0x80 + i] = static_cast<uint8_t>(i);

    // CPU state at the IPL's jump: interrupts disabled, IM 0.
    z80_init(&cpu_);
    cpu_.read_byte = cb_read;
    cpu_.write_byte = cb_write;
    cpu_.port_in = cb_in;
    cpu_.port_out = cb_out;
    cpu_.reti = cb_reti;
    cpu_.userdata = this;
    cpu_.pc = static_cast<uint16_t>(header[0x18] | (header[0x19] << 8));
    frame_origin_ = 0;
    frames_ = 0;
    cpu_half_cycle_ = 0;
    idle_frames_remaining_ = boot_delay_frames_;

    if (trace_boot_) {
        char title[13] = {};
        std::memcpy(title, header + 7, 12);
        std::fprintf(stderr,
                     "[ipl] IPLPRO \"%s\" (%s) -> %d x 8KB, entry bank %02Xh, "
                     "blocks 0-6 = %02X %02X %02X %02X %02X %02X %02X, PC=%04Xh\n",
                     title, source_name, payload_count,
                     payload_banks[payload_count - 1],
                     header[0x30], header[0x31], header[0x32],
                     header[0x33], header[0x34], header[0x35], header[0x36], cpu_.pc);
    }
    return true;
}

bool Mz2500::boot_from_disk() {
    D88Disk& boot_disk = disks_[0]; // the IPL boots from drive FD1
    uint8_t header[D88Disk::SECTOR_SIZE];
    bool fd_bootable = boot_disk.loaded();
    if (fd_bootable && !boot_disk.read_decoded(0, 1, 1, header, sizeof(header))) {
        std::fprintf(stderr, "[ipl] cannot read boot header sector (C=0 H=1 R=1)\n");
        fd_bootable = false;
    }
    if (fd_bootable &&
        (header[0] != 0x01 || std::memcmp(header + 1, "IPLPRO", 6) != 0)) {
        std::fprintf(stderr, "[ipl] not a bootable disk (IPLPRO signature missing)\n");
        fd_bootable = false;
    }
    if (!fd_bootable) {
        // No bootable floppy: fall back to the SASI hard disk, like a
        // machine whose option ROM boots the priority partition.
        if (boot_from_sasi_hdd()) return true;
        if (!boot_disk.loaded())
            std::fprintf(stderr, "[ipl] no bootable floppy or hard disk\n");
        return false;
    }

    auto load_bank = [&](int index, int payload_count, uint8_t* dest) -> bool {
        const bool legacy_single_bank = payload_count == 1;
        const int first_cylinder = legacy_single_bank ? 0 : index;
        const int second_cylinder = legacy_single_bank ? 1 : index + 1;
        const int second_side = legacy_single_bank ? 0 : 1;
        for (int r = 1; r <= D88Disk::SECTORS_PER_TRACK; r++) {
            if (!boot_disk.read_decoded(first_cylinder, 0, r,
                                        dest + (r - 1) * D88Disk::SECTOR_SIZE,
                                        D88Disk::SECTOR_SIZE))
                return false;
            if (!boot_disk.read_decoded(
                    second_cylinder, second_side, r,
                    dest + (D88Disk::SECTORS_PER_TRACK + r - 1) *
                        D88Disk::SECTOR_SIZE,
                    D88Disk::SECTOR_SIZE))
                return false;
        }
        return true;
    };
    return native_boot_with_header(header, load_bank, "FD1");
}

bool Mz2500::boot_from_sasi_hdd() {
    if (!sasi_present_ || !sasi_.loaded() || sasi_.block_size() != 256) return false;
    const std::vector<uint8_t>& image = sasi_.image();
    auto block = [&](uint32_t lba) -> const uint8_t* {
        const size_t offset = size_t(lba) * 256;
        return offset + 256 <= image.size() ? image.data() + offset : nullptr;
    };

    // partition table at LAD 3: "EHSASI " signature, then 16-byte entries
    // (CTRL bit7 = priority boot, ID bit mask, TOP-LUN<<5, TOP-LAD hi/mid/lo)
    const uint8_t* table = block(3);
    if (!table || std::memcmp(table, "EHSASI ", 7) != 0) return false;
    uint32_t base = 0;
    bool found = false;
    for (int entry = 0; entry < 15; entry++) {
        const uint8_t* e = table + 0x10 + entry * 16;
        if (!(e[0] & 0x80)) continue;   // not the priority-boot partition
        if (e[3] == 0) continue;        // no target ID: inactive entry
        if (e[4] != 0) continue;        // flat image: LUN 0 only
        base = (uint32_t(e[5]) << 16) | (uint32_t(e[6]) << 8) | e[7];
        found = true;
        break;
    }
    if (!found) {
        std::fprintf(stderr, "[ipl] hard disk has no priority-boot partition\n");
        return false;
    }

    const uint8_t* record0 = block(base);
    if (!record0 || record0[0] != 0x01 ||
        std::memcmp(record0 + 1, "IPLPRO", 6) != 0) {
        std::fprintf(stderr,
                     "[ipl] partition at LAD %06Xh is not bootable (no IPLPRO)\n",
                     base);
        return false;
    }
    uint8_t header[256];
    std::memcpy(header, record0, sizeof(header));

    // measured device-boot contract: one contiguous run of banks*32
    // records starting at the header's start-record field (+1Eh)
    const uint32_t start = header[0x1E] | (uint32_t(header[0x1F]) << 8);
    auto load_bank = [&](int index, int, uint8_t* dest) -> bool {
        const uint32_t first = base + start + uint32_t(index) * 32;
        for (int s = 0; s < 32; s++) {
            const uint8_t* src = block(first + s);
            if (!src) return false;
            std::memcpy(dest + s * 256, src, 256);
        }
        return true;
    };
    return native_boot_with_header(header, load_bank, "SASI HD");
}

bool Mz2500::boot_with_real_ipl() {
    if (!mem_.has_ipl_rom()) {
        std::fprintf(stderr, "[ipl] no IPL ROM loaded\n");
        return false;
    }

    // RESET changes the memory-controller latches, not RAM cells. Keep that
    // immediate state observable; run_frame() applies the RAM-check effect
    // before the first ROM frame, matching the point at which the real IPL
    // has initialized main RAM while leaving GRAM/PCG separate.
    mem_.reset_control();
    reset_peripherals_for_boot();

    // Do not pre-apply values observed at the end of firmware startup here.
    // CRTC 00h=05h, F6h=07h, and OPN 07h/0Eh are firmware handoff state.
    // The recorder PPI's 82h boot baseline is the exception: the real IPL's
    // no-media path sends its STOP/PLAY sequence before any PPI mode-set.
    // Every later value is still established by the ROM in emulated time.
    // MZ-1M10 palette RAM is not on the CPU RESET line. Keep both its bytes
    // and the fact that it has been programmed; the real IPL may overwrite
    // the table, but the machine core must not do that before the ROM runs.

    // hardware reset bank map: IPL ROM at 0000-7FFF, RAM 04-07 above
    static const uint8_t reset_map[8] = {0x34, 0x35, 0x36, 0x37, 0x04, 0x05, 0x06, 0x07};
    for (int block = 0; block < 8; block++) mem_.set_map(block, reset_map[block]);

    z80_init(&cpu_);
    cpu_.read_byte = cb_read;
    cpu_.write_byte = cb_write;
    cpu_.port_in = cb_in;
    cpu_.port_out = cb_out;
    cpu_.reti = cb_reti;
    cpu_.userdata = this;
    cpu_.pc = 0x0000;
    frame_origin_ = 0;
    frames_ = 0;
    cpu_half_cycle_ = 0;
    idle_frames_remaining_ = 0; // the real firmware takes its real time
    real_ipl_ram_init_pending_ = true;

    if (trace_boot_) std::fprintf(stderr, "[ipl] real IPL boot, PC=0000h\n");
    return true;
}

} // namespace mz
