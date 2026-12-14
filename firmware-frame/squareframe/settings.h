// The frame's settings and their defaults. Settings is what a control page
// will change while the frame runs (show.cpp reads it every frame); the
// constants below it are fixed at build time.
#pragma once

namespace frame {

// The highest brightness cap, and the default: the most the panel may draw,
// in amps (see kPanelFullAmps). The control page can only go lower.
constexpr float kCapMaxAmps = 1.6f;
constexpr float kCapMinAmps = 0.2f;

constexpr int kSpeedMin = 10;                // percent: the slowest the animation may run
constexpr int kBrightnessMin = 5;            // percent: the dimmest the control page offers

struct Settings {
  float cap_amps = kCapMaxAmps; // brightness cap, kCapMinAmps..kCapMaxAmps
  int brightness = 100;         // percent, kBrightnessMin..100, even steps to the eye; applied before the cap
  int speed = 100;              // percent of the animation's normal speed, kSpeedMin..100 (views still rotate on real time)
  float view_seconds = 600;     // how long each view stays up
  float pal_seconds = 120;      // how long each palette stays
  bool overlay = false;         // the time over the visualizers
  bool rotate = true;           // false: stay on the current view
  int view = 0;                 // the view asked for (0..4 visualizers, 5 the clock): where the frame starts at power-on
  unsigned view_seq = 0;        // bumped with each request for a view, so asking for the same one again counts (not saved)
  int palette = -1;             // -1: palettes rotate; 0..5: hold that one
};


constexpr float kBlackout = 0.35f;          // the dip between views, seconds
constexpr float kDriftRate = 0.012f;        // palette drift per second
constexpr float kMaxDt = 0.05f;             // the longest step the animation takes for one frame
constexpr double kMaxAnimSeconds = 10800;   // the animation clock starts over here (float maths judders past a few hours)
constexpr float kSweepSeconds = 0.05f;      // bring-up sweep: one pixel per this
constexpr float kDebounceSeconds = 0.03f;   // a second button edge sooner than this is contact bounce

// What the panel draws at full white, in amps: the brightness cap's model.
// 4 A is the panel's rating; set it from the bring-up reading (README).
constexpr float kPanelFullAmps = 4.0f;
// Bring-up patterns are capped here whatever the settings say, so the first
// white frame is a known, modest load: it should read about this.
constexpr float kBringUpAmps = 1.0f;

// Panel tuning, settled at bring-up (README).
constexpr bool kClkPhase = false;
constexpr int kColorOrder = 0;              // 0 RGB, 1 RBG, 2 GRB, 3 GBR, 4 BRG, 5 BGR

}  // namespace frame
