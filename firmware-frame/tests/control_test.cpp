// The control page's settings API: what a field may be set to, what goes to
// flash and comes back, and the state the page reads.
// Run as `control_test --list` or `control_test <case>` (control.test.js).
#include <cstdio>
#include <cstring>
#include <string>

#include "../squareframe/src/control.h"

using namespace frame;

static int fails = 0;
#define CHECK(c) do { if (!(c)) { fails++; fprintf(stderr, "  line %d: CHECK(%s)\n", __LINE__, #c); } } while (0)

static bool same(const Settings& a, const Settings& b) {
  return a.cap_amps == b.cap_amps && a.view_seconds == b.view_seconds && a.pal_seconds == b.pal_seconds && a.overlay == b.overlay &&
         a.rotate == b.rotate && a.view == b.view && a.palette == b.palette && a.brightness == b.brightness && a.speed == b.speed;
}

static void fields() {
  Settings s;
  CHECK(apply_setting(s, "view", "3") && s.view == 3);
  CHECK(apply_setting(s, "view", "5") && s.view == 5);
  CHECK(apply_setting(s, "rotate", "0") && !s.rotate);
  CHECK(apply_setting(s, "rotate", "1") && s.rotate);
  CHECK(apply_setting(s, "view_min", "1") && s.view_seconds == 60);
  CHECK(apply_setting(s, "view_min", "120") && s.view_seconds == 7200);
  CHECK(apply_setting(s, "palette", "-1") && s.palette == -1);
  CHECK(apply_setting(s, "palette", "5") && s.palette == 5);
  CHECK(apply_setting(s, "overlay", "1") && s.overlay);
  CHECK(apply_setting(s, "cap", "0.2") && s.cap_amps == 0.2f);
  CHECK(apply_setting(s, "cap", "1.6") && s.cap_amps == 1.6f);
  CHECK(apply_setting(s, "cap", "1") && s.cap_amps == 1.0f);
  CHECK(apply_setting(s, "brightness", "5") && s.brightness == 5);
  CHECK(apply_setting(s, "brightness", "100") && s.brightness == 100);
  CHECK(apply_setting(s, "speed", "10") && s.speed == 10);
  CHECK(apply_setting(s, "speed", "100") && s.speed == 100);
}

static void rejects() {                                      // an invalid value is refused and changes nothing
  Settings s; s.view = 2; s.cap_amps = 1.0f;
  const Settings before = s;
  for (const char* v : {"6", "-1", "", "abc", "3x", " 3", "3.5", "99999999999999999999"}) CHECK(!apply_setting(s, "view", v));
  for (const char* v : {"2", "-1", "yes", "true", ""}) CHECK(!apply_setting(s, "rotate", v));
  for (const char* v : {"0", "121", "-5", "1.5", ""}) CHECK(!apply_setting(s, "view_min", v));
  for (const char* v : {"-2", "6", "x"}) CHECK(!apply_setting(s, "palette", v));
  for (const char* v : {"2", "1x"}) CHECK(!apply_setting(s, "overlay", v));
  for (const char* v : {"1.7", "0.19", "0", "-1", "nan", "inf", "1e9", "1.6.1", "", "1,2", "0x1"}) CHECK(!apply_setting(s, "cap", v));
  for (const char* v : {"4", "0", "101", "-10", "50.5", "", "half"}) CHECK(!apply_setting(s, "brightness", v));
  for (const char* v : {"9", "0", "101", "-50", "0.5", "", "slow"}) CHECK(!apply_setting(s, "speed", v));
  CHECK(same(s, before));
}

static void view_is_a_request() {                            // asking for a view counts even when the value is the same
  Settings s;
  const unsigned before = s.view_seq;
  CHECK(apply_setting(s, "view", "0") && s.view_seq != before);
  const unsigned mid = s.view_seq;
  CHECK(!apply_setting(s, "view", "9") && s.view_seq == mid);
  CHECK(apply_setting(s, "rotate", "0") && s.view_seq == mid);
}

static void load() {                                         // from flash: a cap outside this build's range is clamped, not dropped
  Settings s;
  CHECK(load_form(s, "view=3&cap=0.05&rotate=0") == 0 && s.cap_amps == kCapMinAmps && s.view == 3 && !s.rotate);
  Settings t;
  CHECK(load_form(t, "cap=3.2") == 0 && t.cap_amps == kCapMaxAmps);
  Settings u;
  CHECK(load_form(u, "cap=banana&view=77") == 2 && same(u, Settings()));
  Settings v;
  CHECK(!apply_setting(v, "cap", "3.2"));                    // the page's own posts are still refused out of range
}

static void unknown() {                                      // fields this build doesn't know are ignored, not errors
  Settings s; const Settings before = s;
  CHECK(apply_setting(s, "spotify", "1"));
  CHECK(apply_setting(s, "", ""));
  CHECK(same(s, before));
}

static void form() {
  Settings s;
  CHECK(apply_form(s, "view=4&rotate=0&cap=0.8") == 0);
  CHECK(s.view == 4 && !s.rotate && s.cap_amps == 0.8f);
  CHECK(apply_form(s, "view=9&overlay=1&cap=5&novalue&=3&palette=2") == 2);   // two bad values; the good ones still apply
  CHECK(s.view == 4 && s.overlay && s.cap_amps == 0.8f && s.palette == 2);
  CHECK(apply_form(s, "") == 0);
  CHECK(apply_form(s, "&&&") == 0);
}

static void round_trip() {
  Settings s; s.view = 5; s.rotate = false; s.view_seconds = 1500; s.palette = 3; s.overlay = true; s.cap_amps = 0.7f; s.brightness = 35; s.speed = 25;
  const std::string saved = save_form(s);
  Settings back;
  CHECK(apply_form(back, saved) == 0);
  CHECK(same(s, back));
  Settings d, d2;                                            // defaults round-trip too
  CHECK(apply_form(d2, save_form(d)) == 0 && same(d, d2));
  CHECK(saved.size() < 100);
}

static void bad_saved() {                                    // a damaged saved string leaves defaults for what it can't read
  Settings s;
  apply_form(s, "\xff\xfe garbage &&& cap=999&view=banana");
  CHECK(same(s, Settings()));
}

static void json() {
  Settings s; s.view = 1; s.palette = -1; s.cap_amps = 1.2f; s.view_seconds = 600;
  Status st; st.view = 3; st.palette = 4; st.fps = 31.26f; st.time_ok = true; st.dirty = true; st.build = "ab\"c\\d\n";
  const std::string j = state_json(s, st);
  CHECK(j == "{\"view\":1,\"rotate\":true,\"view_min\":10,\"palette\":-1,\"overlay\":false,\"brightness\":100,\"speed\":100,\"cap\":1.2,\"cap_min\":0.2,\"cap_max\":1.6,"
             "\"showing\":3,\"palette_now\":4,\"fps\":31.3,\"time_ok\":true,\"dirty\":true,\"build\":\"ab\\\"c\\\\d \"}");
  if (fails) fprintf(stderr, "  got %s\n", j.c_str());
}

static const struct { const char* name; void (*fn)(); } kCases[] = {
    {"every field takes its whole range", fields},
    {"an invalid value is refused and changes nothing", rejects},
    {"unknown fields are ignored", unknown},
    {"asking for a view is a request, even for the same view", view_is_a_request},
    {"loading from flash clamps the cap into this build's range", load},
    {"a form applies its good fields and counts the bad", form},
    {"saved settings come back the same", round_trip},
    {"a damaged saved string leaves the defaults", bad_saved},
    {"the state the page reads", json},
};

int main(int argc, char** argv) {
  if (argc != 2) return 2;
  if (!strcmp(argv[1], "--list")) { for (const auto& c : kCases) puts(c.name); return 0; }
  for (const auto& c : kCases) if (!strcmp(argv[1], c.name)) { c.fn(); return fails ? 1 : 0; }
  return 2;
}
