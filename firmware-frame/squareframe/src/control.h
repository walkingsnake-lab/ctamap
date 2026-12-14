// The control page's settings API, without the web server: what each field
// may be set to, the string that is saved to flash, and the state the page
// reads. device.cpp serves it; plain C++ so it is tested on a computer.
//
// Fields: view 0..5, rotate 0/1, view_min 1..120, palette -1 (auto) or 0..5,
// overlay 0/1, cap kCapMinAmps..kCapMaxAmps, brightness kBrightnessMin..100,
// speed kSpeedMin..100.
#pragma once
#include <string>

#include "../settings.h"

namespace frame {

// Sets one field. False when the field is known and the value isn't valid
// (nothing changes); a field this build doesn't know is ignored (true).
bool apply_setting(Settings& s, const std::string& key, const std::string& value);

// "key=value&key=value": applies each valid pair and returns how many were
// refused. Also how saved settings are read back at power-on.
int apply_form(Settings& s, const std::string& body);

// Reads saved settings back at power-on: as apply_form, except that a cap
// outside this build's range is clamped into it (a dim setting must not
// come back as the brightest).
int load_form(Settings& s, const std::string& body);

// The settings as a form string: what goes to flash.
std::string save_form(const Settings& s);

struct Status {
  int view = 0, palette = 0;      // what is showing now
  float fps = 0;
  bool time_ok = false;
  bool dirty = false;             // the settings differ from what is saved
  const char* build = "";
};
std::string state_json(const Settings& s, const Status& st);

}  // namespace frame
