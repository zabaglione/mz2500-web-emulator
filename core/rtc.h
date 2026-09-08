// Ricoh RP5C15 calendar registers (datasheet EK-086-9908, pp.6-7).
// Wall time advances this instance only; guest writes never set the host clock.
#pragma once
#include <array>
#include <cstdint>
#include <ctime>

namespace mz {
class Rp5c15 {
public:
    explicit Rp5c15(std::time_t now = std::time(nullptr)) : last_(now) {
        std::tm local{};
        localtime_r(&now, &local);
        pair(0, local.tm_sec); pair(2, local.tm_min); pair(4, local.tm_hour);
        digits_[6] = static_cast<uint8_t>(local.tm_wday);
        pair(7, local.tm_mday); pair(9, local.tm_mon+1); pair(11, local.tm_year%100);
        bank1_[10] = 1; // D0=1: 24 hours (not D1).
        bank1_[11] = static_cast<uint8_t>((local.tm_year+1900)%4);
    }
    uint8_t read(int reg, std::time_t now = std::time(nullptr)) {
        sync(now); reg &= 15;
        if (reg == 13) return mode_;
        if (reg >= 14) return 0; // write-only TEST/RESET
        if (mode_ & 1) return bank1_[reg];
        return digits_[reg];
    }
    void write(int reg, uint8_t value, std::time_t now = std::time(nullptr)) {
        sync(now); reg &= 15; value &= 15;
        if (reg == 13) {
            const bool resume = !(mode_ & 8) && (value & 8);
            mode_ = value & 13;
            if (resume && pending_) { pending_ = false; advance(1); }
            return;
        }
        if (reg == 14) return; // factory test modes are not emulated
        if (reg == 15) {
            if (value & 1) for (int r=2;r<=8;++r) bank1_[r]=0;
            if (value & 2) pending_=false; // reset sub-second divider carry
            return;
        }
        if (mode_ & 1) {
            static constexpr uint8_t mask[13] = {7,1,15,7,15,3,7,15,3,0,1,3,0};
            if (reg == 1) {
                if (value & 1) { const auto sec=number(0); pair(0,0); if(sec>=30) advance(60); pending_=false; }
            } else if (reg == 10) {
                const int hour=hours(); bank1_[10]=value&1; set_hours(hour);
            } else bank1_[reg]=value&mask[reg];
        } else {
            static constexpr uint8_t mask[13] = {15,7,15,7,15,3,7,15,3,15,1,15,15};
            digits_[reg]=value&mask[reg];
        }
    }
private:
    std::array<uint8_t,13> digits_{};
    std::array<uint8_t,13> bank1_{};
    uint8_t mode_=8;
    std::time_t last_;
    bool pending_=false;
    int number(int index) const { return digits_[index]+10*digits_[index+1]; }
    void pair(int index,int value) { digits_[index]=value%10; digits_[index+1]=value/10; }
    int hours() const {
        if(bank1_[10]&1) return number(4);
        return (digits_[4]+10*(digits_[5]&1))%12 + ((digits_[5]&2)?12:0);
    }
    void set_hours(int h) {
        if(bank1_[10]&1) { pair(4,h); return; }
        const int hour=(h%12)?h%12:12;
        digits_[4]=hour%10; digits_[5]=(hour/10)|((h>=12)?2:0);
    }
    void sync(std::time_t now) {
        const auto elapsed=now>last_ ? static_cast<uint64_t>(now-last_) : 0;
        last_=now;
        if(mode_&8) advance(elapsed); else if(elapsed) pending_=true;
    }
    void advance(uint64_t seconds) {
        if (!seconds) return;
        int month=number(9), day=number(7);
        // Partially written invalid dates remain writable, without indexing past tables.
        if(month<1 || month>12 || day<1 || day>31 || number(0)>59 || number(2)>59 || hours()>23) return;
        uint64_t count=seconds+number(0); pair(0,count%60); count=count/60+number(2);
        pair(2,count%60); count=count/60+hours(); set_hours(count%24); count/=24;
        while(count--) {
            static constexpr int lengths[12]={31,28,31,30,31,30,31,31,30,31,30,31};
            const int days=lengths[month-1]+((month==2 && bank1_[11]==0)?1:0);
            digits_[6]=(digits_[6]+1)%7;
            if(++day>days) {
                day=1;
                if(++month>12) { month=1; pair(11,(number(11)+1)%100); bank1_[11]=(bank1_[11]+1)&3; }
            }
        }
        pair(7,day); pair(9,month);
    }
};
} // namespace mz
