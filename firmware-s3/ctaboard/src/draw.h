// Board drawing for the Matrix Portal S3. server/board/draw.js is the
// reference renderer: given the same payload, time, and animation state,
// this must produce the same pixels, and firmware-s3/tests/parity checks
// that against draw.js. Change draw.js first, then mirror it here.
//
// It began as a line-by-line port of the retired CircuitPython firmware's
// renderer, so older code has snake_case names and Python's semantics;
// newer code (the skyline) ports draw.js directly. Follow draw.js when
// changing or restructuring it. How Python's types and operators are
// carried:
//   - Payloads are json::Value (Python dict semantics, see json.h).
//   - Text is std::u32string (one element per character, like a Python
//     str); payload strings are UTF-8 and converted with U().
//   - Python's floor division and modulo are fdiv()/fmod_floor(): C++'s
//     / and % truncate toward zero.
//   - Optional values (Python None) are std::optional.
//
// Platform independent: no Arduino headers, so it builds natively for tests.
#pragma once

#include <stdint.h>

#include <map>
#include <memory>
#include <optional>
#include <string>
#include <utility>
#include <vector>

#include "json.h"

namespace draw {

using json::Value;
using ustr = std::u32string;

// ---- basics ----

struct RGB {
  uint8_t r = 0, g = 0, b = 0;
};
inline bool operator==(RGB a, RGB b) { return a.r == b.r && a.g == b.g && a.b == b.b; }
inline bool operator!=(RGB a, RGB b) { return !(a == b); }
constexpr RGB hexc(uint32_t v) { return RGB{(uint8_t)(v >> 16), (uint8_t)(v >> 8), (uint8_t)v}; }

double jsround(double x);
long long fdiv(long long a, long long b);        // Python a // b
long long fmod_floor(long long a, long long b);  // Python a % b
ustr U(const std::string &utf8);
ustr U(const char *utf8);
std::string utf8(const ustr &s);
ustr num_text(long long n);  // str(int)

// Fonts, in assets.h order (sorted names).
enum Font { FONT_5X7 = 0, FONT_CLOCK = 1, FONT_D13 = 2, FONT_D23 = 3, FONT_R17 = 4, FONT_R23 = 5, FONT_SMALL = 6, FONT_VCR = 7 };

// ---- frame ----

// RGB framebuffer, w x 32: 64 wide, or 128 for two chained panels (payload
// `cols`). Rows are w pixels apart in px. The board draws into one and
// copies it to the panel. Screens draw at 64; render() widens the frame
// for a 128 payload (widen()).
class Frame {
 public:
  static constexpr int MAX_W = 128;  // constexpr: inline (C++17), safe to bind to std::min
  static constexpr int H = 32;
  int w = 64;
  uint8_t px[MAX_W * H * 3];
  size_t bytes() const { return (size_t)w * H * 3; }
  // The panel's dim-color floor (color.h): false lets colors too dark for the
  // panel go black instead of lifting them, and has the panel use its
  // full-depth night curve at every brightness (the skyline face). Not a
  // pixel: parity compares px only.
  bool floor = true;

  Frame() { clear(); }
  void clear();
  void set(int x, int y, RGB c);
  RGB get(int x, int y) const;
  void fill(int x, int y, int w, int h, RGB c);
  void push_clip(int x0, int y0, int x1, int y1);
  void pop_clip();
  // Text with its baseline at row `baseline`. Returns x after the last advance.
  int text(Font font, const ustr &s, int x, int baseline, RGB c);

 private:
  struct Clip {
    bool on;
    int x0, y0, x1, y1;
  };
  Clip clip_{false, 0, 0, 0, 0};
  std::vector<Clip> clips_;
};

int measure(Font font, const ustr &s);

// ---- frame-sized buffers ----
// Where the buffers kept for the board's life come from (frames, 12 KB
// each): the board points big_alloc at PSRAM (device.cpp use_psram), which
// keeps internal RAM for the network stack and TLS. Default and fallback:
// malloc. Free them with big_free.
extern void *(*big_alloc)(size_t bytes);
uint8_t *big_bytes(size_t bytes);  // zeroed
Frame *big_frame();
void big_free(void *m);

// ---- width (draw.js WIDE, colsOf, widenPx) ----
const int WIDE = 128;
// The payload's width: 128 for `cols` 128, else 64.
int cols_of(const Value &p);
// Repeats each row of a frame from_w wide across to_w columns, in place
// (px must hold to_w x 32).
void widen_px(uint8_t *px, int from_w, int to_w);
// f as the board shows it on a panel cols wide: a 64-wide screen on both panels.
void widen(Frame &f, int cols);

// ---- colors ----

namespace C {
constexpr RGB label = hexc(0xd8d8d8), clock = hexc(0xcccccc), radarTime = hexc(0x7a7a7a),
              radarAmpm = hexc(0x8f8f8f), radarSub = hexc(0x666666), wxText = hexc(0x8f8f8f),
              amber = hexc(0xffb000), dimAmber = hexc(0x664600),
              sch = hexc(0x6a6a6a), schDim = hexc(0x2e2e2e), grey = hexc(0x8f8f8f), divider = hexc(0x333333),
              head = hexc(0x808080), dimHead = hexc(0x555555), index = hexc(0x2d2d2d),
              white = hexc(0xffffff), red = hexc(0xa01414), alertOnBand = hexc(0xff2020), watch = hexc(0xffd800),
              warnSevere = hexc(0xff8000), warnTornado = hexc(0xff2020), noTrains = hexc(0x6c6c6c),
              indicator = hexc(0x3a3a3a), perch = hexc(0x4a4a4a);
}
RGB line_color(const std::string &ln);
RGB scale_color(RGB c, double k);
RGB fade(RGB c, double alpha);
// A knob category's color (contract "Peek": the chooser's icons; the knob's own light follows it).
RGB peek_color(const json::Value &p, const std::string &cat);
// The knob menu's items, in order (draw.js MENU.items).
enum { MENU_OFF = 0, MENU_UNIT = 1, MENU_WIFI = 2, MENU_RESTART = 3, MENU_EXIT = 4, MENU_N = 5 };

// ---- timing ----

const double ROLL_MS = 400, FADE_MS = 700, MOVE_MS = 500, COLOR_MS = 700, MATCH_S = 90, BLINK_MS = 1000;
// The tornado warning's pulse (draw.js warnPulse): WARN_PULSE_MIN % up to full
// and back over two BLINK_MS, in PULSE_STEPS steps each way.
const int WARN_PULSE_MIN = 30, PULSE_STEPS = 16;
int warn_pulse_step(double ms);
double warn_pulse(double ms);
const long long DROP_GRACE = 30, HOLD_MAX = 60;

struct Timing {
  double pageHold, slide, radarFrame, radarHold, game;
};
Timing timing(const Value &p);

long long minutes_until(double t, double now);
bool is_shown(double x, double now, const Value &pnow);
double ease_in_out(double x);

// ---- rolls ----

struct Roll {
  ustr from;
  double p;
};

// Clock rolls on one screen; mirrors createNumRoller() in draw.js.
// begin(ms), render(..., roller), and render() ends the frame.
class NumRoller {
 public:
  void begin(double ms);
  std::optional<Roll> take(const std::string &name, const ustr &text);
  void end();
  void reset();
  bool busy(double ms) const;
  bool clock() const;  // a clock on screen: it rolls at every minute

 private:
  struct Live {
    ustr from;
    double start;
  };
  std::map<std::string, ustr> prev_, cur_;
  std::map<std::string, Live> live_;
  double t_ = 0;
};

using Rolls = std::map<std::string, Roll>;

// ---- transit view ----

struct ViewCell {
  double t = 0;
  ustr text;
  double right = 0;
  double alpha = 1;
  std::optional<Roll> roll;
  RGB color;
};

struct ViewRow {
  std::string key, ln;
  ustr lbl;
  // A wide board's halves (draw.js buildHalvesView): h 0 or 1 (-1: none),
  // the row's columns x0..right (right -1: the frame's last column).
  int h = -1, x0 = 0, right = -1;
  bool a = false;
  std::optional<ustr> al;  // alert label (payload `al`), with `a`
  std::optional<ustr> aw;  // wide rows: the alert's words (payload `aw`)
  std::optional<int> num;
  std::optional<Roll> numRoll;
  double top = 0;
  double alpha = 1;
  std::vector<ViewCell> cells;
};

struct View {
  double now = 0;
  std::string mode;  // "dest", "chrono", or a wide board's "split" / "cols2"
  int w = 64;        // the frame it draws in: 128 for a wide payload (cols)
  std::vector<ustr> halves;  // split: the halves' labels
  int gut0 = -1, gut1 = -1;  // split, or cols2 with rows in both columns: the line between the halves, first and last row (-1: none)
  int arr_top = -1;          // dest with nothing departing: the ARRIVING FROM label's row top, its rows the payload's `arr` (-1: none)
  bool has_header = false;
  ustr header;
  const Value *wx = nullptr;    // null when absent or falsy
  const Value *warn = nullptr;  // null when absent or falsy
  bool hdiv = false, clock = true, stale = false;
  double tzo = 0;
  double pitch = 6;
  std::vector<ViewRow> rows;
};

View build_transit_view(const Value &p, double now);

// Keeps arrivals' identity across frames and updates so the board can
// animate what changed (rolls, fades, color easing, row slides). step()
// returns the view to draw at animation time t (ms).
class TransitAnimator {
 public:
  struct CellState {
    double t = 0;
    ustr text;
    double right = 0;
    RGB color;
    bool has_roll = false;
    ustr roll_from;
    double roll_start = 0;
    std::optional<RGB> fromColor, shownColor;
    std::optional<double> colorStart, fromRight, moveStart, shownRight, leaving, born;
  };
  using CellP = std::shared_ptr<CellState>;
  struct RowState {
    std::string key, ln, mode;
    ustr lbl;
    int h = -1, x0 = 0, right = -1;
    bool a = false;
    std::optional<ustr> al;
    std::optional<ustr> aw;
    double top = 0, shownTop = 0;
    std::optional<double> born, fromTop, moveStart, leaving;
    std::vector<CellP> cells;
    std::optional<int> num;
    bool has_numRoll = false;
    ustr numRoll_from;
    double numRoll_start = 0;
  };
  using RowP = std::shared_ptr<RowState>;

  View step(const Value &p, double now, double t);
  // Insertion-ordered like a JS Map: a re-set key keeps its position.
  std::vector<std::pair<std::string, RowP>> rows;

 private:
  void match_cells(RowState &state, const std::vector<ViewCell> &cells, double t, bool is_new_row);
  RowP find(const std::string &key) const;
  void erase(const std::string &key);
};

// ---- screens ----

using Frames = std::map<std::string, std::vector<uint8_t>>;  // radar frame id -> bytes
using Logos = std::map<std::string, std::vector<uint8_t>>;   // logo id -> 24 x 12 RGB

struct RenderOpts {
  const char *screen = nullptr;  // null: the payload's
  std::optional<double> now;
  // A tornado warning's level (warn_pulse); with none, blink true draws the
  // dim end (the old blink phase, for scenarios).
  std::optional<double> pulse;
  bool blink = false;
  // A Rain nearby visit is showing (draw.js opts.visit): radar frames marked
  // `vo` draw only then. Dormant: the server sends neither visits nor `vo`.
  bool visit = false;
  const View *view = nullptr;
  int page = 0;
  double slide = 0;
  // Ticker (draw.js opts.items, rowFade): a list to draw as it is in place
  // of the payload's shown one (the pager's frozen list; a JSON array), and
  // the rows' level, 0-1 (the pager's fade between cycles).
  const Value *ticker_items = nullptr;
  double row_fade = 1;
  std::optional<int> idx;
  const Frames *frames = nullptr;  // null: Python's None
  std::optional<int> game;
  const Rolls *rolls = nullptr;
  const Logos *logos = nullptr;
  std::optional<double> t;  // weather: ms into the radar loop; announce: ms since the message appeared (none: settled)
  NumRoller *roller = nullptr;
  const Rolls *nums = nullptr;  // fixed clock rolls (tests)
  bool apply_bright = true;     // false: the display dims in hardware (payload `bright`)
  std::optional<double> bright;  // percent in place of the payload's `bright` (the light sensor)
  // A turn past the end of the knob's lists (draw.js knobBump: opts
  // menu.bump, peek.bump): ms in, +1 past the last or -1 past the first,
  // and for the peek whether it's the variants (axis 'y').
  struct Bump {
    bool on = false;
    double t = 0;
    int dir = 1;
    bool y = false;
  };
  // Knob menu (screen "menu"; draw.js opts.menu): the chosen item (MENU_*),
  // whether it's asking for a second press, and a bump at either end.
  struct Menu {
    int sel = 0;
    bool confirm = false;
    Bump bump;
  };
  std::optional<Menu> menu;
  // Peek chooser (screen "peek"; draw.js opts.peek): the choice (ring index
  // k, variant vi), the bar's drop in rows (the screen behind dims with it),
  // the bar's glide from another choice (draw.js peek.glide: its k and vi,
  // ms in, vertical or sideways, dir), the screen behind (`under`; empty:
  // the payload's), and `chosen`: the chosen view alone. view: its payload
  // already built by peek_view() (null: built here). Weather in a peek:
  // the newest frame on hand, still.
  struct Peek {
    int k = 0, vi = 0, drop = 0;
    bool glide = false;
    double glide_k = 0, glide_vi = 0;  // fractional: a turn mid-glide carries on from where the bar is
    double glide_t = 0;
    bool glide_y = false;
    Bump bump;
    bool chosen = false;
    std::string under;
    const Value *view = nullptr;
  };
  std::optional<Peek> peek;
  // Clock screen (skyline face): the animation clock in epoch ms (null: now x 1000)
  // and the cloud strips on hand (strip id -> 1664 packed bytes).
  std::optional<double> ms;
  const Frames *clouds = nullptr;
  // Skyline crossfade (draw.js opts.sky / skyFrom / skyK / skyBare): the
  // skyline to draw in place of the payload's (null: the payload's), the one
  // fading from (null: none), how far (0..1), and whether to draw that one
  // without clouds (its strip just arrived).
  const Value *sky = nullptr;
  const Value *sky_from = nullptr;
  double sky_k = 1;
  bool sky_bare = false;
  // Screen-change slide (draw.js opts.slide): the old screen's last shown
  // pixels, ms into the slide, and the direction (1: the new screen comes
  // in from the right; -1: from the left).
  const uint8_t *slide_from = nullptr;
  double slide_t = 0;
  int slide_dir = 1;
  // Screen-change fade (draw.js opts.fade): the old screen's last shown
  // pixels and ms into the fade. Used only without a slide.
  const uint8_t *fade_from = nullptr;
  double fade_t = 0;
  // How wide slide_from / fade_from is (64, or 128 on a wide board).
  int from_w = 64;
  // The icon clock (draw.js opts.iconT), ms on the board's clock: the overnight owl.
  std::optional<double> icon_t;
};

// Screen change: the new screen pushes the old one's last frame off
// sideways, SLIDE_GAP unlit columns between them.
const double SCREEN_SLIDE_MS = 450;
const int SLIDE_GAP = 4;
// px the new screen has come in across a panel w wide, 0..w + SLIDE_GAP
int slide_offset(double t, int w = 64);
// Overnight owl: its frame (assets::OWL_FRAMES) at icon-clock ms t; 0 without one.
int owl_frame(std::optional<double> t);
// from: the old frame's pixels, from_w wide (narrower than f: widened as
// the panels showed it; wider: its left columns).
void slide_frames(const uint8_t *from, Frame &f, int d, int dir, int from_w = 64);
// Screen change from the phone or the auto rotation: the old frame fades to
// black, then the new one fades in (draw.js fadeFrames).
const double SCREEN_FADE_OUT_MS = 125, SCREEN_FADE_IN_MS = 125;
const double SCREEN_FADE_MS = SCREEN_FADE_OUT_MS + SCREEN_FADE_IN_MS;
void fade_frames(const uint8_t *from, Frame &f, double t, int from_w = 64);

Frame &render(const Value &p, Frame &f, const RenderOpts &o);

// ---- peek chooser (draw.js renderPeek, PEEK) ----
const double PEEK_X_MS = 270, PEEK_Y_MS = 300, PEEK_UP_MS = 240, PEEK_DOWN_MS = 390;
const int PEEK_BAND = 11;
// A variant's payload and screen (draw.js peekView): `own` when the
// payload had to change (weather, clock), `v` holds it then.
struct PeekView {
  std::string screen;
  bool own = false;
  Value v;
  const Value &payload(const Value &p) const { return own ? v : p; }
};
PeekView peek_view(const Value &p, int k, int vi);
std::string peek_screen(const Value &p, int k, int vi);  // just the screen, no copy
int peek_drop(bool up, double t);  // rows the bar has dropped at t ms (rising: up)
// The bump at the end of a knob list (draw.js KNOB_BUMP, knobBump): out
// over the rise, eased back by KNOB_BUMP_MS. Signed whole pixels.
const double KNOB_BUMP_MS = 240, KNOB_BUMP_RISE_MS = 70;
int knob_bump(const RenderOpts::Bump &b, int px);
// The bar over a frame of the screen behind (drawn and widened): the frame
// dims as the bar rises (draw.js peekOverlay). Before brightness.
void peek_overlay(Frame &f, const Value &p, const RenderOpts::Peek &pk);
// Scales a drawn frame to `b` percent, as render() does (payload `bright`).
void apply_brightness(Frame &f, double b);
const double PEEK_DIM = 0.25;

// Announce screen (draw.js messageIntroMs / messageTick): how long a message's
// intro runs (ms; 0 for the still styles), and after it a number that changes
// whenever the frame does (the typewriter cursor's blink; -1 during the intro).
double message_intro_ms(const Value &m);
long long message_tick(const Value &m, double t);

// Which skyline is on screen and the crossfade from the last (draw.js
// createSkylineFader; same rules): set() with each payload's skyline (live:
// the clock screen shows; off it, taken at once), tick() every frame, then
// view() into the render options. `has` says whether a cloud strip is on hand.
const double SKY_FADE_MS = 4000;
class SkylineFader {
 public:
  template <class Has>
  void set(const Value &sk, double ms, Has has, bool live) {
    (void)ms;
    if (!started_ || !live) {
      started_ = true;
      cur_ = sk;
      cur_bare_ = !ready(cur_, has);
      fading_ = false;
      from_ = Value();
      has_pending_ = false;
      return;
    }
    if (json::equal(sk, cur_)) has_pending_ = false;
    else { pending_ = sk; has_pending_ = true; }
  }
  template <class Has>
  void tick(double ms, Has has) {
    if (fading_ && ms - start_ >= SKY_FADE_MS) { fading_ = false; from_ = Value(); }
    if (fading_) return;
    if (has_pending_ && ready(pending_, has)) {
      from_ = std::move(cur_);
      from_bare_ = cur_bare_;
      cur_ = std::move(pending_);
      pending_ = Value();
      has_pending_ = false;
      cur_bare_ = false;
      start_ = ms;
      fading_ = true;
    } else if (started_ && cur_bare_ && ready(cur_, has)) {
      from_ = cur_;
      from_bare_ = true;
      cur_bare_ = false;
      start_ = ms;
      fading_ = true;
    }
  }
  // Fills o.sky / sky_from / sky_k / sky_bare (pointers into this fader).
  void view(double ms, RenderOpts &o) const;
  std::vector<std::string> wanted() const;  // strip ids still needed
  bool started() const { return started_; }

 private:
  template <class Has>
  static bool ready(const Value &sk, Has has) {
    return !sk.truthy() || !sk["cl"].truthy() || has(json::str(sk["cl"]["id"]));
  }
  bool started_ = false, cur_bare_ = false, from_bare_ = false, has_pending_ = false, fading_ = false;
  Value cur_, from_, pending_;
  double start_ = 0;
};

// Skyline face: where the quarter-hour boat is at epoch ms (draw.js boatAt),
// and the lightning level 0-1 (strikeLevel).
struct Boat {
  bool sail;  // false: the speedboat
  int x0, dir;
  int hull = 0;  // a sailboat's hull color (0-3), one per crossing
};
std::optional<Boat> boat_at(double ms, int w = 64);
double strike_level(double ms);

// The payload's ticker items shown at `now`, copied (draw.js liveTicker,
// without the stale mark, which is drawn from the payload).
Value live_ticker_items(const Value &p, double now);

// The ticker's paging (draw.js createTickerPager, the reference): the list
// is taken when page 1 starts and holds still while its pages show; after
// the last page's hold the rows fade out over TICKER_FADE_MS, the newest
// list is taken, and page 1 fades in. One page takes the newest list
// quietly while its rows are the same. Not stepped for a page and more, or
// through the whole fade-out: the newest list, with no fade. Six small items: copied, so a new
// payload can't pull them from under the pages.
const double TICKER_FADE_MS = 125;
class TickerPager {
 public:
  struct Out {
    int page = 0, pages = 1;
    double slide = 0, row_fade = 1;
  };
  Out step(const Value &p, double now, double t);
  // A slide or the fade is running at t. By time alone, so it ends even
  // if nothing is drawn (an OTA install waits for it).
  bool busy(const Value &p, double t) const;
  // The last page's hold has ended: a still frame is due a redraw.
  bool due(const Value &p, double t) const;
  void reset();
  const Value &items() const { return items_; }

 private:
  Value items_;
  bool has_ = false, leaving_ = false, fading_ = false;
  int page_ = 0;
  double start_ = 0, in_at_ = 0;
  int pages_of() const;
  void take(const Value &p, double now, double t, bool fade);
  bool fading_in(double t) const { return fading_ && t >= in_at_ && t - in_at_ < TICKER_FADE_MS; }
};
int radar_on_hand(const Value &ids, const Frames *frames);
int radar_loop_idx(const Value &ids, const Frames *frames, double t, const Timing &tm);

struct PickedGame {
  int i, pos, of;
};
// mlb.games as a list with at least one game (anything else: no games).
inline bool has_games(const Value &games) { return games.is_arr() && games.size() > 0; }
PickedGame pick_game(const Value &games, double now, double every, bool all_games);

struct BaseballTexts {
  std::string key;
  std::map<std::string, ustr> texts;
};
std::optional<BaseballTexts> baseball_texts(const Value &p, double now);

// Status screens (connecting, no WiFi, no server, "updating", "nosetup").
// cols: the chain's width; at 128 the screen is drawn across both panels,
// with room for longer details (narrower frames show on each panel).
// kind "nowifi" with detail "press": a third line, a press of the knob opens setup.
void render_status(Frame &f, const std::string &kind, const std::string &detail, int cols = 64);
// The WiFi setup screen: the board's own network as a QR code a phone's
// camera joins (qr.h), with its name and password (empty: an open network)
// beside it for typing. A name and password too long for a code that fits
// the panel fall back to render_status's "setup".
void render_setup(Frame &f, const std::string &name, const std::string &pass, int cols = 64);

}  // namespace draw
