// Square frame firmware: a 64x64 panel on an Adafruit Matrix Portal S3,
// playing the simulator's visualizers and clock on its own.
// See ../README.md. The code is in src/; this file only wires it up.

#include <Arduino.h>
#include <esp_timer.h>

#include "settings.h"
#include "src/device.h"
#include "src/show.h"

// WiFi (for the time and the control page) is compiled in from secrets.h
// (gitignored; template secrets.example.h). Without it the frame runs with
// no clock and no control page.
#if __has_include("secrets.h")
#include "secrets.h"
#endif
#ifndef WIFI_SSID
#define WIFI_SSID ""
#define WIFI_PASS ""
#endif
#ifndef TZ_POSIX
#define TZ_POSIX "CST6CDT,M3.2.0,M11.1.0"
#endif

// The build's commit, when a version.h was stamped beside this file (gitignored).
#if __has_include("version.h")
#include "version.h"
#endif
#ifndef FIRMWARE_VERSION
#define FIRMWARE_VERSION "dev"
#endif
const char BUILD_MARK[] = "SQUAREFRAME-BUILD:" FIRMWARE_VERSION ";";

using namespace frame;

static Settings settings;
static Show* show_ = nullptr;
static uint8_t px[N * 3];

static const char* const kViews[] = {"nebula", "galaxy", "flow", "warp", "ripples", "clock"};
static const char* const kPatterns[] = {"red", "green", "blue", "white", "border", "sweep"};
static bool bring_up = false;

void setup() {
  device::begin();
  Serial.printf("[frame] %s\n", BUILD_MARK);
  bring_up = device::up_held();                  // hold UP while powering on: test patterns
  if (!bring_up) device::load_settings(&settings);   // what the control page saved
  show_ = new Show(bring_up ? kModeBringUp : kModeRun, &settings);
  if (bring_up) Serial.println("[frame] bring-up mode: UP steps red, green, blue, white, border, sweep");
  else device::net_begin(WIFI_SSID, WIFI_PASS, TZ_POSIX);
  device::frame_seconds();
}

void loop() {
  static float since_log = 0, draw_ms = 0, worst_ms = 0;
  static int frames = 0;
  const float dt = device::frame_seconds();
  const Input in = device::read_input();
  const int64_t t0 = esp_timer_get_time();
  show_->step(dt, in, px);
  const float ms = (esp_timer_get_time() - t0) / 1000.0f;
  device::show(px);
  delay(1);                                      // let the idle task run (its watchdog), and the WiFi stack
  if (bring_up) {
    static int shown = -1;
    if (show_->pattern() != shown) { shown = show_->pattern(); Serial.printf("[frame] pattern %d: %s\n", shown + 1, kPatterns[shown]); }
  }
  if (!bring_up) {                               // the control page (once WiFi has joined)
    static float fps = 0;
    if (dt > 0) fps += (1 / dt - fps) * 0.05f;
    Status st;
    st.view = show_->view(); st.fps = fps; st.time_ok = in.time_ok; st.build = FIRMWARE_VERSION;
    device::serve(&settings, st);
  }
  draw_ms += ms; frames++;
  if (ms > worst_ms) worst_ms = ms;
  since_log += dt;
  if (since_log >= 10) {                         // every 10 s: what is showing, and how long a frame takes to draw
    Serial.printf("[frame] %s%s: %.1f fps, draw %.1f ms (worst %.1f), cap x%.2f, palette %d%s, wifi %s, %u bytes free\n",
                  bring_up ? kPatterns[show_->pattern()] : kViews[show_->view()],
                  !bring_up && show_->view() == kVizNebula && !viz_nebula_keyed() ? " (direct: no memory for key fields)" : "", frames / since_log, draw_ms / frames, worst_ms,
                  show_->cap_scale(), show_->palette(), in.time_ok ? "" : ", no time", device::net_state(), device::free_heap());
    since_log = 0; draw_ms = 0; worst_ms = 0; frames = 0;
  }
}
