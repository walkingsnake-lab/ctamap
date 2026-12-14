#include "control.h"

#include <cmath>
#include <cstdio>

#include "show.h"

namespace frame {

namespace {

// A whole number, digits only with an optional leading minus: no spaces, no junk.
bool parse_int(const std::string& v, int* out) {
  size_t i = v.size() && v[0] == '-' ? 1 : 0;
  if (v.size() == i || v.size() - i > 6) return false;
  int n = 0;
  for (; i < v.size(); i++) {
    if (v[i] < '0' || v[i] > '9') return false;
    n = n * 10 + (v[i] - '0');
  }
  *out = v[0] == '-' ? -n : n;
  return true;
}

// A plain decimal such as 1 or 0.8: no sign, no exponent, at most three places.
bool parse_decimal(const std::string& v, float* out) {
  if (v.empty() || v.size() > 6) return false;
  long n = 0, scale = 1;
  int digits = 0;
  bool point = false;
  for (char c : v) {
    if (c == '.' && !point) { point = true; continue; }
    if (c < '0' || c > '9') return false;
    n = n * 10 + (c - '0');
    digits++;
    if (point) scale *= 10;
  }
  if (!digits || scale > 1000) return false;
  *out = (float)n / (float)scale;       // one correctly rounded division: "1.6" is exactly 1.6f
  return true;
}

bool parse_bool(const std::string& v, bool* out) {
  if (v != "0" && v != "1") return false;
  *out = v == "1";
  return true;
}

}  // namespace

bool apply_setting(Settings& s, const std::string& key, const std::string& value) {
  int n;
  float f;
  bool b;
  if (key == "view") {
    if (!parse_int(value, &n) || n < 0 || n > kViewClock) return false;
    s.view = n;
    s.view_seq++;
  } else if (key == "rotate") {
    if (!parse_bool(value, &b)) return false;
    s.rotate = b;
  } else if (key == "view_min") {
    if (!parse_int(value, &n) || n < 1 || n > 120) return false;
    s.view_seconds = n * 60.0f;
  } else if (key == "palette") {
    if (!parse_int(value, &n) || n < -1 || n >= kPalCount) return false;
    s.palette = n;
  } else if (key == "overlay") {
    if (!parse_bool(value, &b)) return false;
    s.overlay = b;
  } else if (key == "cap") {
    if (!parse_decimal(value, &f) || f < kCapMinAmps || f > kCapMaxAmps) return false;
    s.cap_amps = f;
  } else if (key == "brightness") {
    if (!parse_int(value, &n) || n < kBrightnessMin || n > 100) return false;
    s.brightness = n;
  } else if (key == "speed") {
    if (!parse_int(value, &n) || n < kSpeedMin || n > 100) return false;
    s.speed = n;
  }
  return true;
}

static int each_pair(Settings& s, const std::string& body, bool clamp_cap) {
  int refused = 0;
  size_t at = 0;
  while (at <= body.size()) {
    size_t end = body.find('&', at);
    if (end == std::string::npos) end = body.size();
    const std::string pair = body.substr(at, end - at);
    const size_t eq = pair.find('=');
    if (eq != std::string::npos) {
      const std::string key = pair.substr(0, eq), value = pair.substr(eq + 1);
      float f;
      if (clamp_cap && key == "cap" && parse_decimal(value, &f)) s.cap_amps = f < kCapMinAmps ? kCapMinAmps : f > kCapMaxAmps ? kCapMaxAmps : f;
      else if (!apply_setting(s, key, value)) refused++;
    }
    at = end + 1;
  }
  return refused;
}

int apply_form(Settings& s, const std::string& body) { return each_pair(s, body, false); }
int load_form(Settings& s, const std::string& body) { return each_pair(s, body, true); }

static int view_min(const Settings& s) {
  const int m = (int)lroundf(s.view_seconds / 60);
  return m < 1 ? 1 : m > 120 ? 120 : m;
}

std::string save_form(const Settings& s) {
  char buf[128];
  snprintf(buf, sizeof buf, "view=%d&rotate=%d&view_min=%d&palette=%d&overlay=%d&cap=%.3g&brightness=%d&speed=%d", s.view, s.rotate ? 1 : 0, view_min(s), s.palette,
           s.overlay ? 1 : 0, (double)s.cap_amps, s.brightness, s.speed);
  return buf;
}

std::string state_json(const Settings& s, const Status& st) {
  std::string build;
  for (const char* p = st.build ? st.build : ""; *p; p++) {
    if (*p == '"' || *p == '\\') { build += '\\'; build += *p; }
    else build += (unsigned char)*p < 0x20 ? ' ' : *p;
  }
  char buf[384];
  snprintf(buf, sizeof buf,
           "{\"view\":%d,\"rotate\":%s,\"view_min\":%d,\"palette\":%d,\"overlay\":%s,\"brightness\":%d,\"speed\":%d,\"cap\":%.3g,\"cap_min\":%.3g,\"cap_max\":%.3g,"
           "\"showing\":%d,\"palette_now\":%d,\"fps\":%.1f,\"time_ok\":%s,\"dirty\":%s,\"build\":\"",
           s.view, s.rotate ? "true" : "false", view_min(s), s.palette, s.overlay ? "true" : "false", s.brightness, s.speed, (double)s.cap_amps, (double)kCapMinAmps,
           (double)kCapMaxAmps, st.view, st.palette, (double)st.fps, st.time_ok ? "true" : "false", st.dirty ? "true" : "false");
  return std::string(buf) + build + "\"}";
}

}  // namespace frame
