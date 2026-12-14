// What plays when: rotation, the dip between views, palettes, the buttons,
// running without the time, stalls, bring-up mode and live settings.
// Run as `show_test --list` or `show_test <case>` (show.test.js does both).
#include <cmath>
#include <cstdio>
#include <cstring>
#include <string>
#include <vector>

#include "../squareframe/src/show.h"

using namespace frame;

static int fails = 0;
#define CHECK(c) do { if (!(c)) { fails++; fprintf(stderr, "  line %d: CHECK(%s)\n", __LINE__, #c); } } while (0)

static uint8_t px[N * 3];
static long lit() { long s = 0; for (int i = 0; i < N * 3; i++) s += px[i]; return s; }
// The current the simulator's model gives the frame: 4 A x mean duty.
static double amps() { double s = 0; for (int i = 0; i < N * 3; i++) s += pow(px[i] / 255.0, 2.2); return 4 * s / (N * 3); }
static std::vector<uint8_t> frame_of() { return std::vector<uint8_t>(px, px + N * 3); }

static Input with_time() { Input in; in.time_ok = true; in.now = {10, 8, 37}; return in; }
static void press_up(Show& s, Input in) { in.up = true; s.step(0.02f, in, px); in.up = false; s.step(0.02f, in, px); }
static void press_down(Show& s, Input in) { in.down = true; s.step(0.02f, in, px); in.down = false; s.step(0.02f, in, px); }

static void rotation() {
  Settings set;
  CHECK(set.view_seconds == 600 && set.pal_seconds == 120 && set.cap_amps == 1.6f && !set.overlay && set.rotate);
  Show s(kModeRun, &set);
  const Input in = with_time();
  CHECK(s.view() == 0);
  for (int i = 0; i < 120; i++) s.step(5.0f, in, px);       // 600 s: not yet past it
  CHECK(s.view() == 0);
  s.step(5.0f, in, px);
  CHECK(s.view() == 1);
  for (int want : {2, 3, 4, 5, 0}) {                         // nebula, galaxy, flow, warp, ripples, clock, nebula
    for (int i = 0; i < 121; i++) s.step(5.0f, in, px);
    CHECK(s.view() == want);
  }
}

static void blackout() {
  Settings set;
  Show s(kModeRun, &set);
  const Input in = with_time();
  for (int i = 0; i < 30; i++) s.step(0.033f, in, px);
  Input up = in; up.up = true;
  s.step(0.01f, up, px);                                     // the switch: this frame is all but black
  const long first = lit();
  for (int i = 0; i < 40; i++) s.step(0.033f, in, px);       // 1.3 s on: the dip is over
  CHECK(s.view() == 1);
  CHECK(first * 5 < lit());                                  // (bytes are gamma-coded: far darker in light)
}

static void palette() {
  Settings set; set.rotate = false;
  Show s(kModeRun, &set);
  const Input in = with_time();
  CHECK(s.palette() == kPalNebula);
  for (int i = 0; i < 24; i++) s.step(5.0f, in, px);
  CHECK(s.palette() == kPalNebula);
  s.step(5.0f, in, px);
  CHECK(s.palette() == kPalEmber);
  for (int n = 2; n <= 6; n++) { for (int i = 0; i < 25; i++) s.step(5.0f, in, px); CHECK(s.palette() == n % kPalCount); }
}

static void time_not_set() {
  Settings set; set.view_seconds = 4;
  Show s(kModeRun, &set);
  Input in;                                                  // time_ok false
  for (int i = 0; i < 4; i++) press_up(s, in);
  CHECK(s.view() == 4);
  press_up(s, in);
  CHECK(s.view() == 0);                                      // the clock is skipped by UP
  for (int want : {1, 2, 3, 4, 0}) { s.step(5.0f, in, px); CHECK(s.view() == want); }   // and by rotation
  press_down(s, in);
  CHECK(set.overlay);                                        // the setting flips,
  CHECK(!s.overlay());                                       // but nothing is shown without the time
}

static void overlay_needs_time() {                           // same frames with the overlay on and off while the time is unknown
  Settings on, off; on.overlay = true; on.rotate = off.rotate = false;
  Input in;
  std::vector<uint8_t> a, b;
  { Show s(kModeRun, &on); for (int i = 0; i < 5; i++) s.step(0.033f, in, px); a = frame_of(); }
  { Show s(kModeRun, &off); for (int i = 0; i < 5; i++) s.step(0.033f, in, px); b = frame_of(); }
  CHECK(a == b);
  in = with_time();
  { Show s(kModeRun, &on); for (int i = 0; i < 5; i++) s.step(0.033f, in, px); a = frame_of(); CHECK(s.overlay()); }
  CHECK(a != b);                                             // with the time, the overlay is drawn
}

static void time_set_later() {
  Settings set; set.rotate = false;
  Show s(kModeRun, &set);
  Input in;
  for (int i = 0; i < 4; i++) press_up(s, in);
  in = with_time();
  press_up(s, in);
  CHECK(s.view() == 5);
  in.time_ok = false;                                        // and if the time is lost on the clock view, it moves on
  s.step(0.033f, in, px);
  CHECK(s.view() == 0);
}

static void up_edge() {
  Settings set; set.rotate = false;
  Show s(kModeRun, &set);
  Input in = with_time(); in.up = true;
  for (int i = 0; i < 10; i++) s.step(0.033f, in, px);       // held: one step only
  CHECK(s.view() == 1);
  in.up = false; s.step(0.033f, in, px);
  in.up = true; s.step(0.033f, in, px);
  CHECK(s.view() == 2);
}

static void down_edge() {
  Settings set; set.rotate = false;
  Show s(kModeRun, &set);
  Input in = with_time(); in.down = true;
  for (int i = 0; i < 10; i++) s.step(0.033f, in, px);
  CHECK(set.overlay && s.overlay());
  in.down = false; s.step(0.033f, in, px);
  in.down = true; s.step(0.033f, in, px);
  CHECK(!set.overlay && !s.overlay());
}

static void no_overlay_on_clock() {
  Settings on, off; on.overlay = true; on.rotate = off.rotate = false;
  const Input in = with_time();
  std::vector<uint8_t> a, b;
  { Show s(kModeRun, &on); for (int i = 0; i < 5; i++) press_up(s, in); for (int i = 0; i < 30; i++) s.step(0.033f, in, px); CHECK(s.view() == 5); a = frame_of(); }
  { Show s(kModeRun, &off); for (int i = 0; i < 5; i++) press_up(s, in); for (int i = 0; i < 30; i++) s.step(0.033f, in, px); b = frame_of(); }
  CHECK(a == b);
  CHECK(lit() > 0);
}

static void stall() {
  Settings set; set.view_seconds = 4;
  Show s(kModeRun, &set);
  const Input in = with_time();
  s.step(0.033f, in, px);
  const double before = s.anim_seconds();
  set.view_seconds = 600;
  s.step(5.0f, in, px);                                      // a five-second stall
  CHECK(fabs(s.anim_seconds() - before - 0.05) < 1e-6);      // moves the animation one clamped step,
  set.view_seconds = 4;
  s.step(0.033f, in, px);
  CHECK(s.view() == 1);                                      // but counts in full toward rotation
}

static void bring_up() {
  Settings set;
  Show s(kModeBringUp, &set);
  Input in;
  s.step(0.033f, in, px);
  CHECK(s.pattern() == 0);
  bool only_red = true; for (int i = 0; i < N; i++) if (!px[i * 3] || px[i * 3 + 1] || px[i * 3 + 2]) only_red = false;
  CHECK(only_red);
  press_up(s, in); CHECK(s.pattern() == 1);
  bool only_green = true; for (int i = 0; i < N; i++) if (px[i * 3] || !px[i * 3 + 1] || px[i * 3 + 2]) only_green = false;
  CHECK(only_green);
  press_up(s, in); CHECK(s.pattern() == 2);
  bool only_blue = true; for (int i = 0; i < N; i++) if (px[i * 3] || px[i * 3 + 1] || !px[i * 3 + 2]) only_blue = false;
  CHECK(only_blue);
  in.up = true; s.step(0.033f, in, px); in.up = false;       // the first white frame
  CHECK(s.pattern() == 3);
  CHECK(amps() <= 1.0 * 1.02 && amps() >= 1.0 * 0.95);
  CHECK(px[0] == px[1] && px[1] == px[2] && px[0] > 0);
  s.step(0.033f, in, px);
  press_up(s, in); CHECK(s.pattern() == 4);                  // border: the edge lit, the middle dark
  CHECK(px[0] && px[(63 * W + 63) * 3] && px[(0 * W + 31) * 3] && px[(31 * W + 0) * 3]);
  CHECK(!px[(1 * W + 1) * 3] && !px[(32 * W + 32) * 3]);
  press_up(s, in); CHECK(s.pattern() == 5);                  // sweep: one row and one column, moving
  int rows = 0, cols = 0, row = -1;
  for (int y = 0; y < H; y++) { int n = 0; for (int x = 0; x < W; x++) n += px[(y * W + x) * 3] > 0; if (n == W) { rows++; row = y; } }
  for (int x = 0; x < W; x++) { int n = 0; for (int y = 0; y < H; y++) n += px[(y * W + x) * 3] > 0; if (n == H) cols++; }
  CHECK(rows == 1 && cols == 1);
  s.step(0.05f, in, px); s.step(0.05f, in, px);
  int row2 = -1;
  for (int y = 0; y < H; y++) { int n = 0; for (int x = 0; x < W; x++) n += px[(y * W + x) * 3] > 0; if (n == W) row2 = y; }
  CHECK(row2 == (row + 2) % H);
  press_up(s, in); CHECK(s.pattern() == 0);
  for (int i = 0; i < 200; i++) s.step(5.0f, in, px);        // bring-up never rotates away
  CHECK(s.pattern() == 0);
}

static void settings_live() {
  Settings set;
  Show s(kModeRun, &set);
  const Input in = with_time();
  for (int i = 0; i < 30; i++) s.step(0.1f, in, px);         // 3 s
  CHECK(s.view() == 0);
  set.rotate = false; set.view_seconds = 1;
  s.step(0.1f, in, px);
  CHECK(s.view() == 0);                                      // rotation off: stays
  set.rotate = true;
  s.step(0.1f, in, px);
  CHECK(s.view() == 1);                                      // the shorter time applies on the next frame
  for (int i = 0; i < 20; i++) s.step(0.033f, in, px);
  set.rotate = false;
  s.step(0.033f, in, px);
  const double full = amps();
  set.cap_amps = (float)(full / 4);
  for (int i = 0; i < 3; i++) s.step(0.033f, in, px);
  CHECK(amps() < full / 2);                                  // a lower cap dims the next frames
}

static void clock_restart() {                                // a view left on for hours: the animation clock starts over under 3 h
  Settings set; set.rotate = false;
  Show s(kModeRun, &set);
  const Input in = with_time();
  for (int i = 0; i < 3; i++) press_up(s, in);
  CHECK(s.view() == 3);                                      // warp: cheap to draw
  double top = 0, dip = -1; bool restarted = false;
  for (int i = 0; i < 216200; i++) {                         // 3 h and a bit, at the clamp
    const double before = s.anim_seconds();
    s.step(0.05f, in, px);
    if (s.anim_seconds() > top) top = s.anim_seconds();
    if (s.anim_seconds() < before) { restarted = true; dip = amps(); }
  }
  CHECK(restarted);
  CHECK(top <= 10800.06);
  CHECK(s.view() == 3 && lit() > 0);
  CHECK(dip >= 0 && dip * 3 < amps());                     // it restarts behind the same dip as a view switch
}

static void bring_up_held_from_power_on() {                  // the mode is entered by holding UP: that hold is not a press
  Settings set;
  Show s(kModeBringUp, &set);
  Input in; in.up = true;
  for (int i = 0; i < 30; i++) s.step(0.033f, in, px);
  CHECK(s.pattern() == 0);                                   // still red
  in.up = false; s.step(0.033f, in, px);
  CHECK(s.pattern() == 0);
  press_up(s, in);
  CHECK(s.pattern() == 1);
  CHECK(amps() < 1.0 * 1.02);
}

static void bring_up_white_is_one_amp() {                    // the calibration reading: white at 1 A on the model, whatever the cap
  Settings set;
  Show s(kModeBringUp, &set);
  Input in;
  s.step(0.033f, in, px);
  for (int i = 0; i < 3; i++) press_up(s, in);
  CHECK(s.pattern() == 3);
  CHECK(amps() <= 1.0 * 1.02 && amps() >= 1.0 * 0.95);
}

static void bounce() {                                       // a contact bounce is one press
  Settings set; set.rotate = false;
  Show s(kModeRun, &set);
  Input in = with_time();
  in.up = true;  s.step(0.004f, in, px);
  in.up = false; s.step(0.004f, in, px);
  in.up = true;  s.step(0.004f, in, px);                     // 8 ms after the first edge: a bounce
  CHECK(s.view() == 1);
  in.up = false; s.step(0.04f, in, px);
  in.up = true;  s.step(0.004f, in, px);                     // a real second press
  CHECK(s.view() == 2);
}

static void long_view_still_rotates() {                      // a view time past the animation clock's three hours
  Settings set; set.view_seconds = 10900;
  Show s(kModeRun, &set);
  const Input in = with_time();
  for (int i = 0; i < 3; i++) press_up(s, in);
  CHECK(s.view() == 3);
  for (int i = 0; i < 217900; i++) s.step(0.05f, in, px);    // 10895 s
  CHECK(s.view() == 3);
  for (int i = 0; i < 400; i++) s.step(0.05f, in, px);       // past 10900 s
  CHECK(s.view() == 4);
}

static void speed_setting() {                                // speed slows the animation, not the schedule
  Settings set; set.speed = 50; set.view_seconds = 2;
  Show s(kModeRun, &set);
  const Input in = with_time();
  for (int i = 0; i < 20; i++) s.step(0.05f, in, px);        // 1 s of real time
  CHECK(fabs(s.anim_seconds() - 0.5) < 1e-4);                // half a second of animation
  set.speed = 25;
  const double before = s.anim_seconds();
  s.step(0.05f, in, px);
  CHECK(fabs(s.anim_seconds() - before - 0.0125) < 1e-5);    // applies on the next frame
  for (int i = 0; i < 25; i++) s.step(0.05f, in, px);
  CHECK(s.view() == 1);                                      // views still rotate on real time (2 s)
  set.speed = 100;
  const double b2 = s.anim_seconds();
  s.step(0.05f, in, px);
  CHECK(fabs(s.anim_seconds() - b2 - 0.05) < 1e-5);
  set.speed = 0;                                             // out of range in Settings: treated as the slowest, never frozen or negative
  const double b3 = s.anim_seconds();
  s.step(0.05f, in, px);
  CHECK(s.anim_seconds() > b3);
}

static void brightness_setting() {                           // brightness dims the whole frame, evenly to the eye
  Settings set; set.rotate = false; set.cap_amps = kCapMaxAmps;
  Show s(kModeRun, &set);
  const Input in = with_time();
  for (int i = 0; i < 5; i++) press_up(s, in);               // the clock: a steady frame
  for (int i = 0; i < 30; i++) s.step(0.033f, in, px);
  const double full = amps();
  set.brightness = 50;
  s.step(0.033f, in, px);
  const double half = amps();
  CHECK(half > full * 0.19 && half < full * 0.25);           // 50% on the slider is 0.5^2.2 = 22% of the light
  set.brightness = 5;
  s.step(0.033f, in, px);
  CHECK(amps() > 0 && amps() < full * 0.01);
  set.brightness = 100;
  s.step(0.033f, in, px);
  CHECK(fabs(amps() - full) < full * 0.01);

  Settings b;                                                // bring-up ignores it: the white reading stays a known load
  b.brightness = 10;
  Show t(kModeBringUp, &b);
  Input none;
  t.step(0.033f, none, px);
  for (int i = 0; i < 3; i++) press_up(t, none);
  CHECK(amps() >= 1.0 * 0.95);
}

static void clock_never_dips() {                             // the clock face has no animation clock to restart
  Settings set; set.rotate = false;
  Show s(kModeRun, &set);
  const Input in = with_time();
  for (int i = 0; i < 5; i++) press_up(s, in);
  for (int i = 0; i < 20; i++) s.step(0.05f, in, px);
  CHECK(s.view() == 5);
  const long steady = lit();
  long low = steady;
  for (int i = 0; i < 216200; i++) { s.step(0.05f, in, px); if (lit() < low) low = lit(); }
  CHECK(low * 10 > steady * 9);
}

static void ripples_after_restart() {                        // rings keep coming when the animation clock starts over
  Settings set; set.view_seconds = 5;
  Show s(kModeRun, &set);
  const Input in = with_time();
  for (int lap = 0; lap < 2; lap++) {
    while (s.view() != 4) s.step(0.05f, in, px);
    for (int i = 0; i < 40; i++) s.step(0.05f, in, px);      // 2 s into ripples
    CHECK(s.view() == 4 && lit() > 0);
    while (s.view() == 4) s.step(0.05f, in, px);
  }
}

static void view_setting() {                                 // the control page changes Settings; Show follows
  Settings set; set.view = 2;
  Show s(kModeRun, &set);
  const Input in = with_time();
  s.step(0.033f, in, px);
  CHECK(s.view() == 2);                                      // starts on the view asked for
  set.view = 4; set.view_seq++;
  s.step(0.033f, in, px);
  CHECK(s.view() == 4);                                      // a request shows on the next frame
  press_up(s, in);
  CHECK(s.view() == 5 && set.view == 4);                     // moving on does not rewrite the setting
  set.view_seconds = 1;
  for (int i = 0; i < 40; i++) s.step(0.033f, in, px);
  CHECK(s.view() == 0 && set.view == 4);                     // nor does rotation
  set.view = 4; set.view_seq++;                              // the same view asked for again, after the frame moved on
  s.step(0.033f, in, px);
  CHECK(s.view() == 4);
  set.rotate = false;
  set.view = 99; set.view_seq++;
  s.step(0.033f, in, px);
  CHECK(s.view() == 4);                                      // out of range: ignored
}

static void clock_waits_for_time() {                         // the clock asked for before the frame has the time
  Settings set; set.rotate = false; set.view = 5;            // saved as the clock: power-on comes before WiFi and NTP
  Show s(kModeRun, &set);
  Input no_time;
  for (int i = 0; i < 100; i++) s.step(0.05f, no_time, px);
  CHECK(s.view() == 0);                                      // nebula meanwhile
  const Input in = with_time();
  s.step(0.05f, in, px);
  CHECK(s.view() == 5);                                      // the clock, as soon as the time is set
  press_up(s, in);
  CHECK(s.view() == 0);

  Settings set2; set2.rotate = false;                        // asked for from the page while there is no time
  Show t(kModeRun, &set2);
  press_up(t, no_time);
  CHECK(t.view() == 1);
  const double before = t.anim_seconds();
  set2.view = 5; set2.view_seq++;
  t.step(0.05f, no_time, px);
  CHECK(t.view() == 1 && t.anim_seconds() > before);         // the view is left alone: no jump, no dip
  press_up(t, no_time);                                      // moving on by hand drops the request
  t.step(0.05f, in, px);
  CHECK(t.view() == 2);
}

static void palette_setting() {
  Settings set; set.rotate = false; set.palette = kPalOcean;
  Show s(kModeRun, &set);
  const Input in = with_time();
  for (int i = 0; i < 60; i++) s.step(5.0f, in, px);         // 300 s: auto would have moved on twice
  CHECK(s.palette() == kPalOcean);
  set.palette = -1;                                          // back to auto: rotation carries on from there
  for (int i = 0; i < 25; i++) s.step(5.0f, in, px);
  CHECK(s.palette() == kPalDusk);
  set.palette = 77;                                          // out of range: treated as auto
  s.step(0.033f, in, px);
  CHECK(s.palette() == kPalDusk);
}

static const struct { const char* name; void (*fn)(); } kCases[] = {
    {"rotation: every 600 s, nebula galaxy flow warp ripples clock", rotation},
    {"a view switch dips to black", blackout},
    {"palette: every 120 s, wrapping after spectrum", palette},
    {"time not set: the clock view is skipped and the overlay hidden", time_not_set},
    {"the overlay is drawn only once the time is known", overlay_needs_time},
    {"time set later: the clock view appears; lost again, it moves on", time_set_later},
    {"UP: one press is one view, holding does not repeat", up_edge},
    {"DOWN: toggles the overlay, once per press", down_edge},
    {"the overlay is not drawn on the clock view", no_overlay_on_clock},
    {"a stalled frame moves the animation 0.05 s but counts in full toward rotation", stall},
    {"bring-up: six patterns, white capped on its first frame", bring_up},
    {"settings changed while running apply on the next frame", settings_live},
    {"the animation clock restarts under three hours", clock_restart},
    {"a view chosen in settings shows on the next frame; rotation does not rewrite it", view_setting},
    {"a pinned palette holds; auto resumes the rotation", palette_setting},
    {"the clock asked for without the time shows once the time is set", clock_waits_for_time},
    {"bring-up: UP held from power-on is not a press", bring_up_held_from_power_on},
    {"bring-up: white reads 1 A on the model", bring_up_white_is_one_amp},
    {"a button bounce is one press", bounce},
    {"a view time over three hours still rotates", long_view_still_rotates},
    {"speed slows the animation, not the rotation", speed_setting},
    {"brightness dims the frame; bring-up ignores it", brightness_setting},
    {"the clock face never dips, however long it stays up", clock_never_dips},
    {"ripples keep coming after the animation clock restarts", ripples_after_restart},
};

int main(int argc, char** argv) {
  if (argc != 2) return 2;
  if (!strcmp(argv[1], "--list")) { for (const auto& c : kCases) puts(c.name); return 0; }
  for (const auto& c : kCases) if (!strcmp(argv[1], c.name)) { c.fn(); return fails ? 1 : 0; }
  fprintf(stderr, "no such case\n");
  return 2;
}
