// The Matrix Portal S3's hardware for the frame: the 64x64 panel, the two
// buttons, WiFi and the time. device.cpp and the sketch are the only files
// that include Arduino headers; this header has none.
#pragma once
#include <cstdint>

#include "control.h"
#include "show.h"

namespace frame::device {

void begin();                              // serial, buttons, the panel
bool up_held();                            // UP is down right now (bring-up mode: held at power-on)
void show(const uint8_t* rgb);             // N*3 gamma bytes (present()'s) to the panel
Input read_input();                        // the buttons and, once it is set, the local time
// Joins WiFi in the background and sets the clock from NTP once joined.
// ssid null or empty: no WiFi. Never blocks: the frame runs without it.
void net_begin(const char* ssid, const char* password, const char* tz_posix);
// The control page (control.h's API over HTTP at http://squareframe.local).
// load_settings reads what Save stored in flash into s (defaults where it
// can't). serve starts the web server once WiFi has joined and then answers
// at most one request per call; st is what is showing now (its dirty flag
// is filled in here). s must outlive the calls.
void load_settings(Settings* s);
void serve(Settings* s, Status st);
const char* net_state();                   // for the log: "off", "joining (status 6)", "joined 192.168.1.20"
unsigned free_heap();                      // bytes of internal memory free
float frame_seconds();                     // seconds since the last call
int refresh_rate();                        // the panel's refresh rate, Hz (0: the driver did not start)

}  // namespace frame::device
