#include "show.h"

namespace frame {

Show::Show(Mode m, Settings* s) : mode_(m), set_(s) {
  was_up_ = m == kModeBringUp;                    // the mode is entered by holding UP: that hold is not a press
  viz_init();
  set_pal(kPalNebula);
  set_drift(0);
  seen_seq_ = s->view_seq;
  if (s->view > 0 && s->view < kViewClock) view_ = s->view;    // start where it was asked to (no dip at power-on)
  want_clock_ = s->view == kViewClock;            // the time isn't set yet at power-on: the clock follows when it is
}

// Animation time starts over, behind the dip to black.
void Show::restart_anim() {
  blackout_ = kBlackout;
  anim_t_ = 0;
  if (view_ < kVizCount) viz_restart((Viz)view_);
}

// A new view: its time on screen and its animation time both start over.
void Show::start_view(int v) {
  view_ = v;
  since_view_ = 0;
  restart_anim();
}

void Show::next_view() {
  int v = (view_ + 1) % (kViewClock + 1);
  if (v == kViewClock && !time_ok_) v = 0;        // no clock face until the time is set
  start_view(v);
}

void Show::draw_pattern() {
  clear_fb();
  const float r = pattern_ == 0 || pattern_ == 3, g = pattern_ == 1 || pattern_ == 3, b = pattern_ == 2 || pattern_ == 3;
  if (pattern_ <= 3) {
    for (int i = 0; i < N; i++) { fb[i * 3] = r; fb[i * 3 + 1] = g; fb[i * 3 + 2] = b; }
  } else if (pattern_ == 4) {
    for (int i = 0; i < W; i++) { put(i, 0, 1, 1, 1); put(i, H - 1, 1, 1, 1); }
    for (int i = 1; i < H - 1; i++) { put(0, i, 1, 1, 1); put(W - 1, i, 1, 1, 1); }
  } else {
    const int at = (int)(sweep_t_ / kSweepSeconds) % W;
    for (int i = 0; i < W; i++) { fb[(at * W + i) * 3] = fb[(at * W + i) * 3 + 1] = fb[(at * W + i) * 3 + 2] = 1; }
    for (int i = 0; i < H; i++) { fb[(i * W + at) * 3] = fb[(i * W + at) * 3 + 1] = fb[(i * W + at) * 3 + 2] = 1; }
  }
}

void Show::step(float dt_real, const Input& in, uint8_t* out) {
  if (dt_real < 0) dt_real = 0;
  float dt = dt_real > kMaxDt ? kMaxDt : dt_real;           // a stalled frame must not make the animation jump
  if (mode_ == kModeRun && set_->speed < 100) dt *= (set_->speed < kSpeedMin ? kSpeedMin : set_->speed) / 100.0f;   // the speed setting
  // A press is a rising edge, and not one that follows the last press within the debounce time.
  if (since_up_ < 1) since_up_ += dt_real;
  if (since_down_ < 1) since_down_ += dt_real;
  const bool up = in.up && !was_up_ && since_up_ >= kDebounceSeconds, down = in.down && !was_down_ && since_down_ >= kDebounceSeconds;
  if (up) since_up_ = 0;
  if (down) since_down_ = 0;
  was_up_ = in.up; was_down_ = in.down;
  time_ok_ = in.time_ok;

  if (mode_ == kModeBringUp) {
    if (up) { pattern_ = (pattern_ + 1) % kPatternCount; sweep_t_ = 0; }
    else sweep_t_ += dt_real;
    if (sweep_t_ > 3600) sweep_t_ = 0;
    draw_pattern();
    const float cap = set_->cap_amps < kBringUpAmps ? set_->cap_amps : kBringUpAmps;
    cap_scale_ = presenter_.present(dt_real, 0, model_cap(cap), out);
    return;
  }

  if (down) set_->overlay = !set_->overlay;
  since_view_ += dt_real;
  since_pal_ += dt_real;
  bool asked = false;
  if (set_->view_seq != seen_seq_) {                          // the control page asked for a view
    seen_seq_ = set_->view_seq;
    const int v = set_->view;
    want_clock_ = v == kViewClock && !time_ok_;               // no time yet: leave the view alone, show the clock when it comes
    if (v >= 0 && v <= kViewClock && v != view_ && !want_clock_) { start_view(v); asked = true; }
  }
  if (up) want_clock_ = false;                                // moving on by hand drops the request
  if (want_clock_ && time_ok_) { want_clock_ = false; start_view(kViewClock); asked = true; }
  if (!asked) {
    if (up || (set_->rotate && since_view_ > set_->view_seconds) || (view_ == kViewClock && !time_ok_)) next_view();
    else if (view_ != kViewClock && anim_t_ + dt > kMaxAnimSeconds) restart_anim();   // the clock face keeps no animation time
  }
  if (set_->palette >= 0 && set_->palette < kPalCount) { pal_ = set_->palette; since_pal_ = 0; }   // held
  else if (since_pal_ > set_->pal_seconds) { pal_ = (pal_ + 1) % kPalCount; since_pal_ = 0; }

  if (view_ != kViewClock) anim_t_ += dt;
  drift_ += dt * kDriftRate;
  if (drift_ >= 2) drift_ -= 2;                              // the palette lookup mirrors with period 2
  if (blackout_ > 0) blackout_ = blackout_ > dt_real ? blackout_ - dt_real : 0;

  set_pal((Pal)pal_);
  set_drift(drift_);
  if (view_ == kViewClock) {
    draw_analog(in.now);
  } else {
    viz_draw((Viz)view_, anim_t_, dt);
    if (overlay()) draw_overlay(in.now);
  }
  // The brightness slider in even steps to the eye: light goes as its 2.2 power.
  const int pct = set_->brightness < kBrightnessMin ? kBrightnessMin : set_->brightness > 100 ? 100 : set_->brightness;
  const float gain = pct == 100 ? 1 : powf(pct / 100.0f, 2.2f);
  cap_scale_ = presenter_.present(dt_real, blackout_, model_cap(set_->cap_amps), out, gain);
}

}  // namespace frame
