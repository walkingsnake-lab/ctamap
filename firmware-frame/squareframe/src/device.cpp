// The frame's hardware; see device.h.

#ifdef ARDUINO

#include "device.h"

#include <Arduino.h>
#include <ESP32-HUB75-MatrixPanel-I2S-DMA.h>
#include <ESPmDNS.h>
#include <Preferences.h>
#include <WebServer.h>
#include <WiFi.h>
#include <esp_timer.h>
#include <sys/time.h>
#include <time.h>

#include <string>

#include "page.h"

namespace frame::device {

// ---- pins (Matrix Portal S3; as in firmware-s3/ctaboard/src/device.cpp) ----
// k-prefixed: the Arduino core defines B1 (binary.h), and board variants
// define names like BUTTON_UP as macros.
static const int8_t kR1 = 42, kG1 = 41, kB1 = 40, kR2 = 38, kG2 = 39, kB2 = 37;
static const int8_t kA = 45, kB = 36, kC = 48, kD = 35, kE = 21;   // E: the fifth address line a 64-row panel needs
static const int8_t kLat = 47, kOe = 14, kClk = 2;
static const int kButtonUp = 6, kButtonDown = 7;

static MatrixPanel_I2S_DMA* dma_ = nullptr;
static bool double_buffer_ = true;
static int64_t flipped_at_ = 0;

// Which line (R, G, B) carries each colour, for panels wired in another order (settings.h kColorOrder).
static void color_pins(const int8_t lines[3], int8_t out[3]) {
  static const int8_t kOrders[6][3] = {{0, 1, 2}, {0, 2, 1}, {1, 0, 2}, {2, 0, 1}, {1, 2, 0}, {2, 1, 0}};
  const int8_t* o = kOrders[kColorOrder >= 0 && kColorOrder < 6 ? kColorOrder : 0];
  for (int c = 0; c < 3; c++) out[c] = lines[o[c]];
}

// The driver with or without a back buffer; on failure it is freed.
static bool start(bool double_buffer) {
  const int8_t top[3] = {kR1, kG1, kB1}, bottom[3] = {kR2, kG2, kB2};
  int8_t t[3], b[3];
  color_pins(top, t);
  color_pins(bottom, b);
  HUB75_I2S_CFG::i2s_pins pins = {t[0], t[1], t[2], b[0], b[1], b[2], kA, kB, kC, kD, kE, kLat, kOe, kClk};
  HUB75_I2S_CFG cfg(64, 64, 1, pins);
  cfg.double_buff = double_buffer;   // draw into the back buffer, then flip: no half-drawn frames
  cfg.clkphase = kClkPhase;
  dma_ = new MatrixPanel_I2S_DMA(cfg);
  if (dma_->begin()) return true;
  delete dma_;
  dma_ = nullptr;
  return false;
}

// Memory for Nebula's key fields (viz.h): the board's external RAM when it
// has some; otherwise internal memory, but only while that leaves WiFi and
// the control page what they need.
static const size_t kKeepFreeBytes = 70000;
static void* key_alloc(size_t bytes) {
  if (psramFound()) {
    void* p = ps_malloc(bytes);
    if (p) return p;
  }
  if (ESP.getFreeHeap() < bytes + kKeepFreeBytes) return nullptr;
  return malloc(bytes);
}

unsigned free_heap() { return ESP.getFreeHeap(); }

void begin() {
  Serial.begin(115200);
  delay(500);                        // let USB serial come up, so the first lines aren't lost (as firmware-s3)
  Serial.printf("[frame] memory at start: %u bytes free, largest block %u, external RAM %s\n", (unsigned)ESP.getFreeHeap(),
                (unsigned)ESP.getMaxAllocHeap(), psramFound() ? "yes" : "no");
  viz_set_alloc(key_alloc);
  pinMode(kButtonUp, INPUT_PULLUP);
  pinMode(kButtonDown, INPUT_PULLUP);
  if (!start(true)) {
    double_buffer_ = false;
    if (!start(false)) {
      Serial.println("[frame] panel driver didn't start: nothing will show");
      return;
    }
    Serial.println("[frame] panel: not enough memory to double buffer; using one buffer");
  }
  dma_->setBrightness8(255);         // full: the brightness cap is in present(), on the pixel values
  dma_->clearScreen();
  if (double_buffer_) {
    dma_->flipDMABuffer();
    delay(20);
    dma_->clearScreen();
    flipped_at_ = esp_timer_get_time();
  }
  Serial.printf("[frame] panel 64x64, E on pin %d, clkphase %d, colour order %d, %s, %d Hz\n", (int)kE, (int)kClkPhase, kColorOrder,
                double_buffer_ ? "double buffered" : "one buffer", refresh_rate());
}

int refresh_rate() { return dma_ ? dma_->calculated_refresh_rate : 0; }

bool up_held() { return digitalRead(kButtonUp) == LOW; }

void show(const uint8_t* rgb) {
  if (!dma_) return;
  if (double_buffer_) {
    // A flip takes effect at the end of the panel's current refresh. Until
    // then the buffer we'd draw into next is still on screen: wait out one
    // refresh since the last flip (as firmware-s3 and the driver's example do).
    const int rate = dma_->calculated_refresh_rate > 0 ? dma_->calculated_refresh_rate : 60;
    const int64_t period = 1000000 / rate + 1000;
    const int64_t since = esp_timer_get_time() - flipped_at_;
    if (since < period) delayMicroseconds((uint32_t)(period - since));
  }
  for (int y = 0; y < 64; y++) {
    for (int x = 0; x < 64; x++, rgb += 3) dma_->drawPixelRGB888(x, y, driver_byte(rgb[0]), driver_byte(rgb[1]), driver_byte(rgb[2]));
  }
  if (double_buffer_) {
    dma_->flipDMABuffer();
    flipped_at_ = esp_timer_get_time();
  }
}

// ---- WiFi and the time ----

static bool wifi_ = false, ntp_started_ = false, time_logged_ = false;
static const char* tz_ = "UTC0";
static const char *ssid_ = "", *password_ = "";
static uint32_t join_started_ = 0;
static const uint32_t kRejoinMs = 30000;   // not joined this long after an attempt: start over

void net_begin(const char* ssid, const char* password, const char* tz_posix) {
  if (tz_posix && *tz_posix) tz_ = tz_posix;
  if (!ssid || !*ssid) {
    Serial.println("[frame] no WiFi in this build (no secrets.h): the clock stays off");
    return;
  }
  WiFi.persistent(false);              // the WiFi driver must not write the network to flash itself
  WiFi.mode(WIFI_STA);
  WiFi.setSleep(false);                // the control page answers promptly
  WiFi.setAutoReconnect(true);
  WiFi.begin(ssid, password);          // joins in the background
  ssid_ = ssid; password_ = password; join_started_ = millis();
  wifi_ = true;
  Serial.printf("[frame] joining WiFi \"%s\"\n", ssid);
}

const char* net_state() {
  static char buf[40];
  if (!wifi_) return "off (no secrets.h)";
  if (WiFi.status() == WL_CONNECTED) snprintf(buf, sizeof buf, "joined %s", WiFi.localIP().toString().c_str());
  else snprintf(buf, sizeof buf, "joining (status %d)", (int)WiFi.status());
  return buf;
}

Input read_input() {
  Input in;
  in.up = digitalRead(kButtonUp) == LOW;
  in.down = digitalRead(kButtonDown) == LOW;
  static int last_status = -1;                // say when WiFi's state changes, so the log shows a join that fails
  if (wifi_ && (int)WiFi.status() != last_status) {
    last_status = (int)WiFi.status();
    Serial.printf("[frame] WiFi: %s, %u bytes free\n", net_state(), (unsigned)ESP.getFreeHeap());
  }
  // A backstop to the driver's own reconnect (the router may come up well
  // after the frame does): not joined for 30 s since the last try or the
  // last time it was joined, start the join over.
  if (wifi_ && WiFi.status() == WL_CONNECTED) join_started_ = millis();
  if (wifi_ && WiFi.status() != WL_CONNECTED && millis() - join_started_ > kRejoinMs) {
    WiFi.disconnect();
    WiFi.begin(ssid_, password_);
    join_started_ = millis();
  }
  if (wifi_ && !ntp_started_ && WiFi.status() == WL_CONNECTED) {
    configTzTime(tz_, "pool.ntp.org", "time.nist.gov");
    ntp_started_ = true;
    Serial.printf("[frame] WiFi joined (%s); asking for the time\n", WiFi.localIP().toString().c_str());
  }
  if (!ntp_started_) return in;
  // Not getLocalTime(): it sleeps 10 ms whenever the time isn't set yet.
  struct timeval tv;
  gettimeofday(&tv, nullptr);
  struct tm tm;
  localtime_r(&tv.tv_sec, &tm);
  if (tm.tm_year < 2024 - 1900) return in;       // still at the epoch: NTP hasn't answered
  in.time_ok = true;
  in.now = {tm.tm_hour, tm.tm_min, tm.tm_sec + tv.tv_usec / 1e6f};
  if (!time_logged_) {
    Serial.printf("[frame] time set: %02d:%02d:%02d\n", tm.tm_hour, tm.tm_min, tm.tm_sec);
    time_logged_ = true;
  }
  return in;
}

// ---- the control page ----

static const char* const kNvsSpace = "sqframe";
static const char* const kNvsKey = "cfg";
static std::string saved_;                 // the settings as last saved (or loaded), as a form string
static WebServer* web_ = nullptr;
static Settings* web_settings_ = nullptr;
static Status web_status_;

void load_settings(Settings* s) {
  Preferences p;
  if (p.begin(kNvsSpace, true)) {          // read-only; fails when nothing was ever saved
    const std::string form = p.isKey(kNvsKey) ? p.getString(kNvsKey, "").c_str() : "";
    p.end();
    const int refused = load_form(*s, form);
    Serial.printf("[frame] saved settings: \"%s\"%s\n", form.c_str(), refused ? " (some values refused: defaults for those)" : "");
    saved_ = form;                         // as stored: anything load_form changed or dropped shows as not saved
  } else {
    Serial.println("[frame] no saved settings: defaults");
  }
  if (saved_.empty()) saved_ = save_form(*s);
}

static bool store_settings(const Settings& s) {
  const std::string form = save_form(s);
  if (form == saved_) return true;         // nothing to write
  Preferences p;
  if (!p.begin(kNvsSpace, false)) return false;
  const bool ok = p.putString(kNvsKey, form.c_str()) == form.size();
  p.end();
  if (ok) saved_ = form;
  return ok;
}

static void send_state() {
  web_status_.dirty = save_form(*web_settings_) != saved_;
  web_->sendHeader("Cache-Control", "no-store");
  web_->send(200, "application/json", state_json(*web_settings_, web_status_).c_str());
}

// A POST must carry X-Frame: 1. A page on another site cannot add that
// header to a request it sends here, so it cannot change the frame.
// It must also be addressed to this board by name or address: a site that
// re-points its own name at the board (DNS rebinding) arrives with that
// name as Host.
static bool allowed_post() {
  String host = web_->hostHeader();
  host.toLowerCase();
  if (host.endsWith(":80")) host.remove(host.length() - 3);
  const bool ours = host == "squareframe.local" || host == WiFi.localIP().toString();
  if (ours && web_->header("X-Frame") == "1") return true;
  web_->send(403, "text/plain", "");
  return false;
}

static void start_server() {
  web_ = new WebServer(80);
  static const char* kHeaders[] = {"X-Frame"};
  web_->collectHeaders(kHeaders, 1);
  web_->on("/", HTTP_GET, []() {
    web_->sendHeader("Cache-Control", "no-cache");   // a reflash may change the page
    web_->send_P(200, "text/html; charset=utf-8", kPage);
  });
  web_->on("/api/state", HTTP_GET, send_state);
  web_->on("/api/set", HTTP_POST, []() {
    if (!allowed_post()) return;
    const unsigned seq = web_settings_->view_seq;
    for (int i = 0; i < web_->args(); i++) apply_setting(*web_settings_, web_->argName(i).c_str(), web_->arg(i).c_str());
    // The status was taken before this request: answer with what was just
    // asked for, which the next frame shows (the clock only once the time is set).
    const Settings& s = *web_settings_;
    if (s.view_seq != seq && (s.view != kViewClock || web_status_.time_ok)) web_status_.view = s.view;
    send_state();
  });
  web_->on("/api/save", HTTP_POST, []() {
    if (!allowed_post()) return;
    if (!store_settings(*web_settings_)) Serial.println("[frame] couldn't save the settings to flash");
    send_state();
  });
  web_->onNotFound([]() { web_->send(404, "text/plain", ""); });
  web_->begin();
  const bool mdns = MDNS.begin("squareframe");
  if (mdns) MDNS.addService("http", "tcp", 80);
  Serial.printf("[frame] control page: http://%s/%s\n", WiFi.localIP().toString().c_str(), mdns ? " and http://squareframe.local/" : "");
}

void serve(Settings* s, Status st) {
  web_settings_ = s;
  web_status_ = st;
  if (!web_) {
    if (!wifi_ || WiFi.status() != WL_CONNECTED) return;
    start_server();
  }
  web_->handleClient();
}

float frame_seconds() {
  static int64_t last = 0;
  const int64_t now = esp_timer_get_time();
  const float dt = last ? (now - last) / 1e6f : 0;
  last = now;
  return dt;
}

}  // namespace frame::device

#endif  // ARDUINO
