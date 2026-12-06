// Current limiter: keeps the panels' LEDs under a budget, one frame at a time.
//
// An LED panel's current follows how much light it shows. The driver lights
// each channel for a share of every row's time set by its output level (the
// color pipeline's levels(), 0-255, color.h), inside the output-enable window
// (OE 0-255, color::hw_dim). So a frame draws about
//
//   panels x full_ma x (sum of every pixel's three levels / (pixels x 3 x 255)) x OE / 255
//
// where full_ma is one panel's LED current at full white with the window full
// open (Waveshare rates a P4 at 5 V / 4 A; measure it: a USB meter on a full
// white test screen). The panel's own logic draws a little on top, at any
// picture: leave room for it in the budget.
//
// Before a frame is shown, Panel::show() sums its levels and asks cap() for
// the largest window that keeps it under max_ma. A frame under budget keeps
// the window the brightness asked for; a heavy one (full white, the gradient
// clock face) is shown with a narrower window, so it is only dimmer. The cap
// drops at once (the supply is protected on the first heavy frame) and comes
// back up over RELEASE_MS, so a screen changing from heavy to light doesn't
// jump.
//
// max_ma 0: off (the default; config max_ma). Plain C++: tested natively
// (firmware-s3/tests/power_test.cpp).
#pragma once

#include <stdint.h>

namespace power {

const int RELEASE_MS = 500;  // the cap's way back up, from shut to full open
const int MIN_OE = 1;        // never cap a frame to black

// A frame's LED current, mA, at window oe. level_sum: the sum of every
// shown pixel's three output levels; pixels: how many the panels show.
inline double estimate_ma(uint64_t level_sum, int pixels, int panels, int full_ma, int oe) {
  if (pixels <= 0) return 0;
  double light = (double)level_sum / ((double)pixels * 3 * 255);
  return panels * full_ma * light * oe / 255.0;
}

class Limiter {
 public:
  Limiter(int max_ma = 0, int full_ma = 4000) : max_ma_(max_ma), full_ma_(full_ma) {}
  bool on() const { return max_ma_ > 0 && full_ma_ > 0; }

  // The window to show this frame with: oe (what the brightness asked for)
  // or less. ms: the time now.
  int cap(uint64_t level_sum, int pixels, int panels, int oe, int64_t ms) {
    if (!on()) return oe;
    double full = estimate_ma(level_sum, pixels, panels, full_ma_, 255);   // the frame at a full window
    double allowed = full > 0 ? 255.0 * max_ma_ / full : 255.0;            // the widest window under budget
    if (allowed > 255) allowed = 255;
    if (held_ < 0 || allowed < held_) {
      held_ = allowed;                                                     // down at once
    } else if (allowed > held_) {
      double up = 255.0 * (double)(ms - at_) / RELEASE_MS;                 // back up gradually
      held_ = held_ + up < allowed ? held_ + up : allowed;
    }
    at_ = ms;
    int c = (int)held_;
    if (c < MIN_OE) c = MIN_OE;
    limited_ = c < oe;
    return limited_ ? c : oe;
  }

  bool limited() const { return limited_; }  // the last frame was dimmed by the cap
  int max_ma() const { return max_ma_; }
  int full_ma() const { return full_ma_; }

 private:
  int max_ma_, full_ma_;
  double held_ = -1;  // the cap, as a window (fractional, so the way up is smooth)
  int64_t at_ = 0;
  bool limited_ = false;
};

}  // namespace power
