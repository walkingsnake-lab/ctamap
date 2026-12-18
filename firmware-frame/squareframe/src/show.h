// What plays when: the views rotate (five visualizers, then the clock), the
// palette is the one set, a switch dips to black, UP steps to the next view and
// DOWN toggles the time overlay. Bring-up mode shows test patterns instead.
// No Arduino headers: device.cpp feeds it buttons and the time.
#pragma once
#include "../settings.h"
#include "clock.h"
#include "engine.h"
#include "viz.h"

namespace frame {

struct Input {
  bool up = false, down = false;   // held right now (Show finds the presses)
  bool time_ok = false;            // the clock has been set
  Hms now{};                       // local time, when time_ok
};

enum Mode { kModeRun, kModeBringUp };
constexpr int kViewClock = kVizCount;      // views 0..4 are the visualizers, 5 the clock
constexpr int kPatternCount = 6;           // bring-up: 0 red 1 green 2 blue 3 white 4 border 5 sweep

class Show {
 public:
  Show(Mode m, Settings* s);                                 // s outlives Show; changes apply on the next frame
  void step(float dt_real, const Input& in, uint8_t* out);   // one frame into out[N*3]
  int view() const { return view_; }
  int palette() const { return pal_; }
  bool overlay() const { return set_->overlay && time_ok_; } // the overlay is being shown
  int pattern() const { return pattern_; }
  double anim_seconds() const { return anim_t_; }
  float cap_scale() const { return cap_scale_; }             // the last frame's cap scale (1 = not capped)

 private:
  void start_view(int v);
  void restart_anim();
  float model_cap(float amps) const { return amps * 4 / kPanelFullAmps; }   // present() models the panel as 4 A at full white
  void next_view();
  void draw_pattern();

  Mode mode_;
  Settings* set_;
  Presenter presenter_;
  int view_ = 0, pal_ = kPalNebula, pattern_ = 0;
  unsigned seen_seq_ = 0;                                    // Settings::view_seq as last seen
  bool want_clock_ = false;                                  // the clock was asked for before the time was set
  bool was_up_ = false, was_down_ = false, time_ok_ = false;
  double anim_t_ = 0;
  double since_view_ = 0;                                    // doubles: a float sum of small steps runs slow past an hour
  float drift_ = 0, blackout_ = 0, sweep_t_ = 0, cap_scale_ = 1;
  float since_up_ = 1, since_down_ = 1;                      // seconds since each button's last accepted press
};

}  // namespace frame
