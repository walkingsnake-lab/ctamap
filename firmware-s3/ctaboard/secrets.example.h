// Board settings. Copy this file to secrets.h (same folder) and fill it in.
// secrets.h is never committed (.gitignore).
//
// A build with secrets.h is a setup build: flashed over USB, it saves these
// settings to the board's flash, where they stay. OTA updates install the
// generic build (no secrets.h), which reads them from flash. To change a
// setting, edit this file and flash a setup build over USB again.

#pragma once

// WiFi networks, tried in order; networks the board can see go first.
// Put the phone hotspot last. For a board going to someone else, leave it
// empty ({}): they enter their WiFi on the board's setup network.
#define WIFI_NETWORKS                \
  {                                  \
    {"home-network", "password"},    \
    {"work-visitor", "password"},    \
    {"Jake's iPhone", "password"},   \
  }

#define BOARD_URL "https://api.trkside.co"
// One ID per physical board: boards sharing an ID show the same thing. A new
// ID adds itself on the server (as a copy of "home") the first time it connects.
#define BOARD_ID "home"
// Same value as the BOARD_TOKEN Fly secret, or the board's own token (control
// page, Board tab: "Give it its own key", which writes this whole block).
#define BOARD_TOKEN "..."

// The board's setup network, where WiFi is entered without USB: it opens
// with no networks saved, after 10 min without joining one, or when the knob
// (or UP) is held for 2 s at power-on. "" names it Board-<last 4 of the MAC>;
// a password of 8+ characters makes it WPA2 (put both on the label).
#define SETUP_NAME ""
#define SETUP_PASSWORD ""

// 0, or 180 when the panel is mounted upside down. The UP/DOWN buttons keep
// their screen order.
#define MATRIX_ROTATION 0

// LEDs across: 64 for one panel, 128 for two chained on the ribbon. Saved
// to flash with the rest, so OTA updates keep it. At startup the first
// panel (nearest the Portal) shows a red outline and one dot, the second a
// green outline and two. Screens without a 128 layout yet show on both.
// #define MATRIX_COLS 128
// Current limiter (power.h): the most the panels' LEDs may draw, mA (0, the default: off), and one panel's LED current
// at full white with the window full open (measure it with a USB meter on a full white test screen; Waveshare rates a
// P4 5 V / 4 A). Each frame heavier than the budget is shown dimmer; lighter ones are untouched.
// #define MATRIX_MAX_MA 2500
// #define MATRIX_PANEL_MA 4000

// Panel clock edge: 0 = falling, 1 = rising (the driver's default). The wrong
// one for a panel shifts the picture a pixel and shows stray pixels; the
// default shifted this P3 panel 1 px left, so this is 0. Try 1 if yours is off.
#define MATRIX_CLK_PHASE 0

// Which color each data line (R, G, B) lights on your panel. "RGB" for most;
// if green shows as blue and blue as green (some P2.5 panels), use "RBG".
// Other swaps: red/green "GRB", red/blue "BGR".
#define MATRIX_COLOR_ORDER "RGB"

// Latch blanking: how long the LEDs stay off either side of a row change, in
// panel clock cycles, 1 to 8; 0 = the driver's own (4, 400 ns). Raise it (6,
// then 8) if a faint copy of a neighbouring row shows on a row (ghosting).
// First dim the board to about 80%: that already gives far more off-time, so
// if the ghost stays there, this setting can't fix it. One setting for the
// whole chain; 8 costs about 7% of the light on two panels, 14% on one.
#define MATRIX_LAT_BLANKING 0

// Draw each frame into a back buffer and flip it in (1), or draw straight
// onto the panel (0). Try 0 if frames still glitch with the clock edge right.
#define MATRIX_DOUBLE_BUFFER 1

// Color curves (src/color.h): 0 = the panel driver's own curve, 1 = gamma
// 2.2, 2 = the CircuitPython firmware's look (gamma 2.2 + its 6-bit
// truncation), 3 = gamma 2.6. MATRIX_CURVE at full brightness, the night one
// whenever the board is dimmed. Pick them on the panel with MATRIX_CALIBRATE.
#define MATRIX_CURVE 2
#define MATRIX_NIGHT_CURVE 3

// How the board dims (night, or a fixed level from the phone): 1 = in
// hardware (shorter lit time; colors keep every step, the dimmest elements
// get very faint); 0 = scale the colors (dim elements stay visible, but
// colors lose steps).
#define MATRIX_HW_DIM 1

// 1: show the color calibration pattern instead of the board (no WiFi).
// UP steps through the curves; DOWN steps through day, night by scaling, and
// night in hardware. The serial log names each. Set back to 0 when done.
#define MATRIX_CALIBRATE 0

// The knob (Adafruit 5880 encoder on the STEMMA QT port), if fitted: turning
// clockwise moves right through AUTO, TRANSIT, WEATHER, SPORTS. Set to 1 if
// it goes the wrong way.
#define KNOB_REVERSE 0

// Status NeoPixel (behind the panel): 2 = every state, including blue during
// each request; 1 = errors and connecting only; 0 = always off.
#define STATUS_LED 2

// Verify the server's HTTPS certificate against the roots in src/certs.h.
// Leave on; set to 0 only to rule certificates out while troubleshooting.
#define TLS_VERIFY 1
