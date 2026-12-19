// Renders the scenarios from scenarios.js (this folder) with the S3
// firmware's renderer (firmware-s3/ctaboard/src/draw.cpp) and compares every
// pixel with draw.js.
//   parity scenarios.json
// Exit status 0 when everything matches; otherwise prints the first mismatches.

#include <stdio.h>

#include <fstream>
#include <sstream>
#include <string>
#include <vector>

#include "../ctaboard/src/draw.h"
#include "../ctaboard/src/json.h"

using draw::Frame;
using json::Value;

static std::vector<uint8_t> b64(const std::string &s) {
  static const std::string A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  std::vector<uint8_t> out;
  uint32_t val = 0;  // only the low 24 bits matter (unsigned: no overflow)
  int bits = -8;
  for (char c : s) {
    size_t i = A.find(c);
    if (i == std::string::npos) continue;
    val = ((val << 6) | (uint32_t)i) & 0xFFFFFF;
    bits += 6;
    if (bits >= 0) {
      out.push_back((uint8_t)((val >> bits) & 0xFF));
      bits -= 8;
    }
  }
  return out;
}

static std::map<std::string, std::vector<uint8_t>> byte_map(const Value &v) {
  std::map<std::string, std::vector<uint8_t>> out;
  for (const auto &kv : v.o) {
    std::vector<uint8_t> b;
    for (const Value &x : kv.second.a) b.push_back((uint8_t)x.num());
    out[kv.first] = b;
  }
  return out;
}

static draw::Rolls rolls_of(const Value &v) {
  draw::Rolls out;
  for (const auto &kv : v.o) out[kv.first] = draw::Roll{draw::U(json::str(kv.second["from"])), kv.second["p"].num()};
  return out;
}

// opts menu.bump / peek.bump (draw.js knobBump): {t, dir, axis}.
static draw::RenderOpts::Bump bump_of(const Value &v) {
  draw::RenderOpts::Bump b;
  if (v.is_null() || v["t"].is_null()) return b;
  b.on = true;
  b.t = v["t"].num(0);
  b.dir = v["dir"].num(1) < 0 ? -1 : 1;
  b.y = v["axis"].eq("y");
  return b;
}

static std::string diff(const std::string &name, const std::string &want_b64, const Frame &f, size_t limit = 6) {
  std::vector<uint8_t> want = b64(want_b64);
  std::vector<std::string> bad;
  for (size_t i = 0; i + 2 < want.size() && i + 2 < f.bytes(); i += 3) {
    if (want[i] != f.px[i] || want[i + 1] != f.px[i + 1] || want[i + 2] != f.px[i + 2]) {
      size_t p = i / 3;
      char buf[120];
      snprintf(buf, sizeof buf, "(%zu,%zu) want (%d, %d, %d) got (%d, %d, %d)", p % f.w, p / f.w, want[i], want[i + 1],
               want[i + 2], f.px[i], f.px[i + 1], f.px[i + 2]);
      bad.push_back(buf);
    }
  }
  if (bad.empty() && want.size() == f.bytes()) return "";
  std::string out = name + ": " + std::to_string(bad.size()) + " px differ" +
                    (want.size() != f.bytes() ? " (" + std::to_string(want.size() / 96) + " wide, got " + std::to_string(f.w) + ")" : "") + ": ";
  for (size_t i = 0; i < bad.size() && i < limit; i++) out += (i ? "; " : "") + bad[i];
  return out;
}

int main(int argc, char **argv) {
  if (argc < 2) {
    fprintf(stderr, "usage: parity scenarios.json\n");
    return 2;
  }
  std::ifstream in(argv[1]);
  std::stringstream ss;
  ss << in.rdbuf();
  Value scenarios;
  std::string err;
  if (!json::parse(ss.str(), scenarios, &err)) {
    fprintf(stderr, "bad scenarios json: %s\n", err.c_str());
    return 2;
  }
  std::vector<std::string> fails;
  int count = 0;
  for (const Value &s : scenarios.a) {
    std::string name = json::str(s["name"]);
    if (s.has("renders")) {
      draw::Frames frames = byte_map(s["frames"]);
      draw::Logos logos = byte_map(s["logos"]);
      draw::Frames clouds = byte_map(s["clouds"]);
      bool has_clouds = s["clouds"].truthy();
      bool has_frames = s["frames"].truthy();
      bool has_logos = s["logos"].truthy();
      for (const Value &r : s["renders"].a) {
        const Value &o = r["opts"];
        draw::RenderOpts ro;
        std::string screen = json::str(o["screen"]);
        if (!o["screen"].is_null()) ro.screen = screen.c_str();
        if (!o["now"].is_null()) ro.now = o["now"].num();
        ro.blink = o["blink"].truthy();
        if (!o["pulse"].is_null() && o.has("pulse")) ro.pulse = o["pulse"].num();
        ro.visit = o["visit"].truthy();
        ro.page = (int)o["page"].num(0);
        ro.slide = o["slide"].num(0);
        if (o["items"].is_arr()) ro.ticker_items = &o["items"];
        ro.row_fade = o["rowFade"].num(1);
        if (!o["idx"].is_null()) ro.idx = (int)o["idx"].num();
        ro.frames = has_frames ? &frames : nullptr;
        if (!o["game"].is_null()) ro.game = (int)o["game"].num();
        draw::Rolls rolls = rolls_of(o["rolls"]);
        draw::Rolls nums = rolls_of(o["nums"]);
        ro.rolls = o["rolls"].is_null() ? nullptr : &rolls;
        ro.logos = has_logos ? &logos : nullptr;
        if (!o["t"].is_null()) ro.t = o["t"].num();
        if (!o["ms"].is_null()) ro.ms = o["ms"].num();
        ro.clouds = has_clouds ? &clouds : nullptr;
        if (o.has("sky")) ro.sky = &o["sky"];
        if (!o["skyFrom"].is_null()) ro.sky_from = &o["skyFrom"];
        if (!o["skyK"].is_null()) ro.sky_k = o["skyK"].num();
        ro.sky_bare = o["skyBare"].truthy();
        ro.nums = o["nums"].is_null() ? nullptr : &nums;
        if (!o["menu"].is_null()) {
          draw::RenderOpts::Menu m;
          m.sel = (int)o["menu"]["sel"].num(0);
          m.confirm = o["menu"]["confirm"].truthy();
          m.bump = bump_of(o["menu"]["bump"]);
          ro.menu = m;
        }
        if (!o["iconT"].is_null()) ro.icon_t = o["iconT"].num();
        if (!o["peek"].is_null()) {
          const Value &pk = o["peek"];
          draw::RenderOpts::Peek k;
          k.k = (int)pk["k"].num(0);
          k.vi = (int)pk["vi"].num(0);
          k.drop = (int)pk["drop"].num(0);
          if (!pk["glide"].is_null()) {
            const Value &gl = pk["glide"];
            k.glide = !gl["t"].is_null();
            k.glide_k = gl["k"].num(0);
            k.glide_vi = gl["vi"].num(0);
            k.glide_t = gl["t"].num(0);
            k.glide_y = gl["axis"].eq("y");
          }
          k.bump = bump_of(pk["bump"]);
          k.chosen = pk["chosen"].truthy();
          if (pk["under"].is_str()) k.under = pk["under"].s;
          ro.peek = k;
        }
        std::vector<uint8_t> slide_from;
        if (!o["slide"].is_null()) {
          for (const Value &v : o["slide"]["from"].a) slide_from.push_back((uint8_t)v.num());
          ro.slide_from = slide_from.data();
          ro.slide_t = o["slide"]["t"].num(0);
          ro.slide_dir = o["slide"]["dir"].is_null() ? 1 : (int)o["slide"]["dir"].num();
          ro.from_w = (int)(slide_from.size() / (Frame::H * 3));
        }
        std::vector<uint8_t> fade_from;
        if (!o["fade"].is_null()) {
          for (const Value &v : o["fade"]["from"].a) fade_from.push_back((uint8_t)v.num());
          ro.fade_from = fade_from.data();
          ro.fade_t = o["fade"]["t"].num(0);
          ro.from_w = (int)(fade_from.size() / (Frame::H * 3));
        }
        Frame f;
        draw::render(s["payload"], f, ro);
        count++;
        std::string d = diff(name + " " + json::str(o["screen"]) + (o.size() > 1 ? " +opts" : ""), json::str(r["px"]), f);
        if (!d.empty()) fails.push_back(d);
      }
    } else if (s.has("tickerSteps")) {
      draw::TickerPager pager;
      int i = 0;
      for (const Value &st : s["tickerSteps"].a) {
        draw::TickerPager::Out tk = pager.step(st["payload"], st["now"].num(), st["t"].num());
        draw::RenderOpts ro;
        ro.screen = "ticker";
        ro.now = st["now"].num();
        ro.page = tk.page;
        ro.slide = tk.slide;
        ro.ticker_items = &pager.items();
        ro.row_fade = tk.row_fade;
        Frame f;
        draw::render(st["payload"], f, ro);
        count++;
        std::string d = diff(name + " step " + std::to_string(i) + " (t=" + json::str(st["t"]) + ")", json::str(st["px"]), f);
        if (!d.empty()) fails.push_back(d);
        i++;
      }
    } else {
      draw::TransitAnimator anim;
      int i = 0;
      for (const Value &st : s["steps"].a) {
        draw::View view = anim.step(st["payload"], st["now"].num(), st["t"].num());
        draw::RenderOpts ro;
        ro.screen = "transit";
        ro.now = st["now"].num();
        ro.view = &view;
        ro.blink = st["blink"].truthy();
        Frame f;
        draw::render(st["payload"], f, ro);
        count++;
        std::string d = diff(name + " step " + std::to_string(i) + " (t=" + json::str(st["t"]) + ")", json::str(st["px"]), f);
        if (!d.empty()) fails.push_back(d);
        i++;
      }
    }
  }
  for (size_t i = 0; i < fails.size() && i < 20; i++) printf("%s\n", fails[i].c_str());
  printf("%d frames compared, %zu differ\n", count, fails.size());
  return fails.empty() ? 0 : 1;
}
