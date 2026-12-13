// The frame's settings and their defaults. Settings is what a control page
// will change while the frame runs (show.cpp reads it every frame); the
// constants below it are fixed at build time.
#pragma once

namespace frame {

// The highest brightness cap, and the default: what the panel may draw at
// most (model: 4 A at full white). Set at bring-up from the measured
// current (README); the control page can only go lower.
constexpr float kCapMaxAmps = 1.6f;
constexpr float kCapMinAmps = 0.2f;

struct Settings {
  float cap_amps = kCapMaxAmps; // brightness cap, kCapMinAmps..kCapMaxAmps
  float view_seconds = 600;     // how long each view stays up
  float pal_seconds = 120;      // how long each palette stays
  bool overlay = false;         // the time over the visualizers
  bool rotate = true;           // false: stay on the current view
  int view = 0;                 // the view asked for (0..4 visualizers, 5 the clock): shown when it changes, and at power-on
  int palette = -1;             // -1: palettes rotate; 0..5: hold that one
};


constexpr float kBlackout = 0.35f;          // the dip between views, seconds
constexpr float kDriftRate = 0.012f;        // palette drift per second
constexpr float kMaxDt = 0.05f;             // the longest step the animation takes for one frame
constexpr double kMaxAnimSeconds = 10800;   // the animation clock starts over here (float maths judders past a few hours)
constexpr float kSweepSeconds = 0.05f;      // bring-up sweep: one pixel per this

// Panel tuning, settled at bring-up (README).
constexpr bool kClkPhase = false;
constexpr int kColorOrder = 0;              // 0 RGB, 1 RBG, 2 GRB, 3 GBR, 4 BRG, 5 BGR

}  // namespace frame
