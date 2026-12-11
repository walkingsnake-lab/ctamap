// Matrix Portal S3 hardware: the HUB75 panel (through the
// ESP32-HUB75-MatrixPanel-DMA library), WiFi + HTTPS, the UP/DOWN buttons,
// the knob (Adafruit 5880 rotary encoder on the STEMMA QT port), the light
// sensor (VEML7700, chained off the knob), the status NeoPixel, the
// watchdog, settings in flash (NVS), and OTA installs. The C++ counterpart
// of firmware/boardlib/device.py. Board-only: everything else builds natively
// for tests, and the rest of the firmware takes this hardware through the
// interfaces in app.h.
#pragma once

#ifdef ARDUINO

#include <atomic>
#include <functional>
#include <string>

#include "app.h"
#include "color.h"
#include "power.h"
#include "config.h"
#include "draw.h"
#include "ota.h"

class MatrixPanel_I2S_DMA;

namespace device {

struct Settings {
  app::Networks networks;
  std::string url = "https://api.trkside.co";
  std::string board_id = "home";
  std::string token;
  int rotation = 0;     // 0, or 180 when the panel is mounted upside down
  int curve = color::CIRCUITPY;        // color curve at full brightness (color.h)
  int night_curve = color::GAMMA26;    // color curve while dimmed (night)
  bool hw_dim = true;                  // dim in hardware (full color steps) or scale colors
  int status_led = 2;   // 2: every state; 1: no fetch light; 0: off
  bool tls_verify = true;
  // Panel driver. clk_phase: false = data latched on the falling clock edge
  // (the driver's default, true, showed this P3 panel 1 px left with stray
  // pixels). double_buffer: draw into a back buffer and flip it in.
  bool clk_phase = false;
  bool double_buffer = true;
  int latch_blanking = 0;  // config.h: 1-8 clock cycles, 0 the driver's own
  // Which color each HUB75 data line (R, G, B, in that order) lights on this panel: "RGB" normally; some panels
  // are wired "RBG" (green and blue swapped) or another order. Applied by reassigning the data pins, so it costs nothing.
  std::string color_order = "RGB";
  // LEDs across (config cols): 64, or 128 for two panels chained on the
  // HUB75 ribbon. Sets the driver's chain length; Panel::identify marks
  // which panel is which at startup, and the board sends `w=128` with every
  // update and select so the server draws for the width.
  int cols = 64;
  // Current limiter (power.h, config max_ma / panel_ma): 0 is off.
  int max_ma = 0;
  int panel_ma = 4000;
};

// The runtime settings from the saved ones (config.h).
Settings settings_from(const config::Config &c);

// Settings in flash (NVS namespace "ctaboard"): "" when missing.
std::string nvs_get(const char *key);
bool nvs_put(const char *key, const std::string &value);

// The panel: frames are drawn into a draw::Frame, then copied to the DMA
// back buffer and flipped in, so a frame never shows half drawn.
class Panel : public app::Display {
 public:
  explicit Panel(const Settings &s);
  bool begin();
  void show(const std::function<void(draw::Frame &)> &fn) override;
  int cols() const override { return panels_ * 64; }
  long last_ms = 0, max_ms = 0;  // draw time, for the serial report
  // The current limiter (power.h): the last frame's estimate (mA, as shown),
  // the highest since the last report, and how many frames it dimmed.
  double est_ma = 0, peak_ma = 0;
  long limited = 0;
  const power::Limiter &limiter() const { return limiter_; }
  int refresh_rate() const;
  int latch_blanking() const;  // what the driver uses (0 if it didn't start)
  double set_brightness(double k) override;
  // Brightness k (0-1) with the day curve at full brightness and the night
  // curve below it; hw: dim in hardware (color::hw_dim). Returns the share
  // the renderer scales colors by (k without hw; 1 when hardware did it all).
  double dim(double k, bool hw);
  void set_curves(int day, int night);
  // With 2 panels: outlines each one (red = 1st, nearest the Portal; green =
  // 2nd) for ms, so the chain order shows. Does nothing with 1. A frame
  // narrower than the panels (a 64 payload on 128) shows on each.
  void identify(int ms);
  int day_curve() const { return day_curve_; }
  int night_curve() const { return night_curve_; }

 private:
  bool start(bool double_buffer);
  MatrixPanel_I2S_DMA *dma_ = nullptr;  // null when the driver couldn't start: frames go nowhere
  draw::Frame &frame_ = *draw::big_frame();  // PSRAM (use_psram)
  int rotation_;
  color::Pipeline pipe_;
  // The skyline's curve at every brightness: the night curve (full depth,
  // no 565 truncation), so its gradients don't collapse at 100% (frames with
  // floor = false; color.h).
  color::Pipeline scene_pipe_;
  int day_curve_, night_curve_;
  bool hw_dim_;
  int oe_ = 255;  // the driver's brightness (output-enable window), 0-255, as the brightness asks
  int shown_oe_ = 255;  // the window the driver has: oe_, or less under the current limiter
  int cap_oe_ = 255;    // the limiter's last cap
  power::Limiter limiter_;
  void apply_oe();
  bool clk_phase_, double_buffer_;
  int latch_blanking_;
  std::string color_order_;
  int panels_;
  int64_t flipped_at_ = 0;  // us; when the last back buffer was flipped in
};

class WifiNet : public app::Net {
 public:
  explicit WifiNet(const Settings &s);
  app::ConnectResult connect(const app::Networks &networks, const app::StatusFn &status) override;
  bool version(const std::string &health, json::Value &out, std::string &err) override;
  bool update(bool boot, const std::string &screen, json::Value &out, std::string &err) override;
  bool radar(const std::string &id, std::vector<uint8_t> &out, std::string &err) override;
  bool sky(const std::string &id, std::vector<uint8_t> &out, std::string &err) override;
  bool logo(const std::string &id, std::vector<uint8_t> &out, std::string &err) override;
  bool select(const std::string &category, const std::string &variant, json::Value &out, std::string &err) override;
  bool set(const std::string &key, const std::string &value, json::Value &out, std::string &err) override;
  bool rssi(int &out) override;
  bool firmware(const std::string &v, long long size, const app::ChunkFn &chunk, std::string &err) override;
  std::string mac() const;
  std::function<void()> feed;  // watchdog feed, before each request and while joining
  long connects = 0;           // new HTTPS connections (TLS handshakes), for the serial report

 private:
  Settings s_;
  // One HTTPS connection, kept open between requests (HTTP/1.1 keep-alive)
  // so most requests skip the TLS handshake. One task uses it at a time:
  // the network worker, or the loop while connecting.
  struct Conn;
  Conn *conn_ = nullptr;
  Conn &conn();
  void drop();  // close the kept connection
  bool ping();
  bool join(const std::string &ssid, const std::string &password, const app::StatusFn &status);
  void reset_radio(const char *why);
  bool request(const std::string &path, bool auth, bool post, json::Value *doc, size_t size,
               std::vector<uint8_t> *bytes, std::string &err);
  bool get_json(const std::string &path, bool auth, json::Value &out, std::string &err, bool post = false);
  bool get_bytes(const std::string &path, size_t size, std::vector<uint8_t> &out, std::string &err);
};

// OTA installs into the unused app slot, and the trial (ota.h), with its
// state in NVS (namespace "ota"). Needs a partition scheme with two app
// slots: the board's default, "TinyUF2 8MB (2MB APP/3.7MB FATFS)".
class Ota : public app::Ota {
 public:
  explicit Ota(const std::string &running);
  ~Ota() override;
  ota::BootAction boot();  // at startup: counts a trial build's starts
  bool begin(long long size, std::string &err) override;
  bool write(const uint8_t *data, size_t n) override;
  bool finish(const app::FirmwareOffer &offer, std::string &err) override;
  void abort() override;
  void restart() override;
  std::string trial() override { return st_.trial; }
  std::string bad() override { return st_.bad; }
  void keep() override;
  void roll_back(const std::string &why) override;
  bool can_verify() override;
  std::string slot() const;  // the running app slot's label

 private:
  std::string running_;
  ota::State st_;
  void *sha_ = nullptr;  // mbedtls_sha256_context
  bool open_ = false;
  void load();
  void save();
};

// WiFi setup without USB: the board's own network (config::setup_ssid,
// WPA2 with setup_pass when it's 8+ characters) and a setup page that
// every address leads to (a captive portal: phones open it on joining).
// Saving a network writes it to flash and restarts the board. With saved
// networks, it gives up after SETUP_IDLE_MS without a phone joined and
// restarts to try them again (a router back after a power cut).
class SetupPortal : public app::Setup {
 public:
  SetupPortal(config::Config *cfg, Panel *panel, std::function<void()> feed);
  void run(const std::string &why) override;  // doesn't return: restarts the board
  void joined() override;                     // clears the "new network" flag
  void forget(long long stamp) override;      // a new owner: forget saved WiFi (but a just-entered one), restart
  long long wiped() override;                 // the newest wipe stamp applied (flash "wiped", cached)
  void checked_in() override;                 // clears flash "newnet" (once)
  std::string ssid() const;

 private:
  config::Config *cfg_;
  Panel *panel_;
  std::function<void()> feed_;
  long long wiped_ = -1;      // flash "wiped", read once
  long long wipe_failed_ = 0;  // a stamp whose save failed (logged once)
  int newnet_ = -1;            // flash "newnet" is set: -1 unknown, 0 no, 1 yes
};

class SysClock : public app::Clock {
 public:
  long long ms() override;
  void sleep_ms(long long ms) override;
};

class Buttons : public app::Buttons {
 public:
  Buttons();
  bool up() override;
  bool down() override;
};

// Adafruit 5880 (seesaw I2C rotary encoder) on the STEMMA QT port. begin()
// finds it; without one, clicks() is always 0 and the board runs as before.
class Knob : public app::Knob {
 public:
  explicit Knob(bool reverse = false) : reverse_(reverse) {}
  bool begin();
  int clicks() override;
  bool pressed() override;  // the knob's push button, held now (read at most every KNOB_POLL_MS)
  bool present() override { return on_; }
  void light(uint8_t r, uint8_t g, uint8_t b) override;  // the 5880's NeoPixel (seesaw pin 6)

 private:
  bool reverse_;
  bool button_ = false;  // push button set up as an input
  bool pixel_ = false;   // NeoPixel set up (pin, speed, length)
  bool on_ = false;
  uint32_t polled_ = 0;
  uint32_t press_polled_ = 0;
  bool press_ = false;  // the last reading
  bool read(uint8_t base, uint8_t reg, uint8_t *buf, size_t n);
};

// The light sensor (optional): an Adafruit VEML7700 (4162, or the
// right-angle 5378) chained off the knob's second STEMMA QT socket. Auto
// brightness follows it (light.h); without it, sunrise and sunset.
class LightSensor : public app::Light {
 public:
  bool begin();
  bool read(double &lux) override;

 private:
  bool on_ = false;
  uint32_t ready_at_ = 0;  // millis: the first integration is done
};

class StatusLed : public app::Led {
 public:
  explicit StatusLed(int mode);
  void set(const std::string &name) override;

 private:
  int mode_;
  std::string state_;
};

// The loop's watchdog. feed() from any other task (the network worker,
// through WifiNet::feed) does nothing: only the loop proves it isn't hung.
class Watchdog : public app::Watchdog {
 public:
  explicit Watchdog(int seconds = 16);
  void feed() override;

 private:
  bool on_ = false;
  void *owner_ = nullptr;  // TaskHandle_t of the task that created it
};

// Runs the board's requests on core 0 (beside the WiFi stack) while the
// loop keeps drawing on core 1 (app.h Worker). One request at a time.
class NetWorker : public app::Worker {
 public:
  bool begin();  // starts the task; false: no worker, requests block the loop
  void start(std::function<void()> work) override;
  bool done() override { return done_.load(std::memory_order_acquire); }

 private:
  static void task(void *arg);
  std::function<void()> work_;
  void *go_ = nullptr;  // SemaphoreHandle_t
  std::atomic<bool> done_{true};
};

std::string start_reason();  // POWER_ON, RESET_PIN, SOFTWARE, PANIC, WATCHDOG, BROWNOUT, ...
bool cold_boot();            // power-on or the RESET button (not a crash or watchdog restart)
long free_heap();
long largest_block();
long largest_internal();  // largest internal-RAM block (what TLS and the panel's DMA need)
long psram_free();
// Points draw::big_alloc at PSRAM, so frame-sized buffers stay out of
// internal RAM, and sends ordinary allocations of 64 bytes and up there
// first (the payload, TLS). Call first thing in setup(), before anything
// allocates one.
void use_psram();
long psram_size();  // bytes of PSRAM the build can use: 0 when the board option leaves it off
float chip_temp_c();  // ESP32-S3 internal sensor: die temperature in C (mean of 8 reads; tracks the air around the board)

}  // namespace device

#endif  // ARDUINO
