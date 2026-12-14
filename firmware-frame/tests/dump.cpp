// Test tool: runs one piece of the frame firmware and writes the result to
// stdout as raw little-endian float32 (or bytes, where a scene says so).
// The .test.js files compare it with the simulator.
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>

#include "../squareframe/src/engine.h"
#include "../squareframe/src/viz.h"
#include "../squareframe/src/clock.h"
#include "../squareframe/src/control.h"

using namespace frame;

static std::vector<float> read_floats() {
  std::vector<float> v;
  float buf[256];
  size_t n;
  while ((n = fread(buf, sizeof(float), 256, stdin)) > 0) v.insert(v.end(), buf, buf + n);
  return v;
}
static void out(const float* p, size_t n) { fwrite(p, sizeof(float), n, stdout); }
static void out(float v) { out(&v, 1); }

int main(int argc, char** argv) {
  if (argc < 2) return 2;
  const std::string scene = argv[1];
  if (scene == "noise") {
    const std::vector<float> p = read_floats();
    for (size_t i = 0; i + 2 < p.size(); i += 3) {
      out(hash3((int32_t)floorf(p[i]), (int32_t)floorf(p[i + 1]), (int32_t)floorf(p[i + 2])));
      out(noise(p[i], p[i + 1], p[i + 2]));
      out(fbm(p[i], p[i + 1], p[i + 2], 4));
    }
    return 0;
  }
  if (scene == "rnd" && argc == 4) {
    rnd_reset();
    for (int i = atoi(argv[2]); i > 0; i--) rnd();
    for (int i = atoi(argv[3]); i > 0; i--) out(rnd());
    return 0;
  }
  if (scene == "col" && argc == 4) {
    set_pal((Pal)atoi(argv[2]));
    set_drift((float)atof(argv[3]));
    for (float t : read_floats()) { const Rgb c = col(t); out(c.r); out(c.g); out(c.b); }
    return 0;
  }
  if (scene == "put") {
    clear_fb();
    put(-1, 0, 1, 1, 1); put(64, 3, 1, 1, 1); put(5, -1, 1, 1, 1); put(5, 64, 1, 1, 1);
    splat(10.25f, 20.75f, 1, 0.5f, 0.25f);
    out(fb, N * 3);
    return 0;
  }
  // viz <index> <t0> <dt> <frames> <frame to write>...: from a fresh start, palette nebula, no drift
  if ((scene == "viz" || scene == "viz-nomem") && argc >= 7) {
    if (scene == "viz-nomem") viz_set_alloc([](size_t) -> void* { return nullptr; });
    viz_init(); set_pal(kPalNebula); set_drift(0);
    double t = atof(argv[3]);
    const double dt = atof(argv[4]);
    for (int f = 1, n = atoi(argv[5]); f <= n; f++) {
      t += dt;
      viz_draw((Viz)atoi(argv[2]), t, (float)dt);
      for (int k = 6; k < argc; k++) if (atoi(argv[k]) == f) out(fb, N * 3);
    }
    return 0;
  }
  if (scene == "analog" && argc == 5) {
    draw_analog({atoi(argv[2]), atoi(argv[3]), (float)atof(argv[4])});
    out(fb, N * 3);
    return 0;
  }
  // overlay <h> <m>: the time over a nebula frame
  if (scene == "overlay" && argc == 4) {
    viz_init(); set_pal(kPalNebula); set_drift(0);
    viz_draw(kVizNebula, 3, 0.033f);
    draw_overlay({atoi(argv[2]), atoi(argv[3]), 0});
    out(fb, N * 3);
    return 0;
  }
  // present nebula <cap> <blackout> | present fill <value> <cap> <blackout> | present flash <cap>: bytes
  if (scene == "present" && argc >= 4) {
    const std::string what = argv[2];
    static uint8_t px[N * 3];
    Presenter p;
    if (what == "nebula" && argc == 5) {
      viz_init(); set_pal(kPalNebula); set_drift(0);
      viz_draw(kVizNebula, 3, 0.033f);
      p.present(0.033f, (float)atof(argv[4]), (float)atof(argv[3]), px);
    } else if (what == "fill" && (argc == 6 || argc == 7)) {       // an optional gain last
      for (int i = 0; i < N * 3; i++) fb[i] = (float)atof(argv[3]);
      p.present(0.033f, (float)atof(argv[5]), (float)atof(argv[4]), px, argc == 7 ? (float)atof(argv[6]) : 1);
    } else if (what == "flash") {
      clear_fb();
      for (int i = 0; i < 60; i++) p.present(0.033f, 0, (float)atof(argv[3]), px);
      for (int i = 0; i < N * 3; i++) fb[i] = 1;
      p.present(0.033f, 0, (float)atof(argv[3]), px);
    } else {
      return 2;
    }
    fwrite(px, 1, sizeof px, stdout);
    return 0;
  }
  if (scene == "drivertab") {
    for (int v = 0; v < 256; v++) fputc(driver_byte((uint8_t)v), stdout);
    return 0;
  }
  // api <settings form> <posted form> <saved form>: the settings after the post (line 1), then the state JSON (line 2).
  // page_check.py's stand-in for the board runs the real API code through this.
  if (scene == "api" && argc == 5) {
    Settings set;
    apply_form(set, argv[2]);
    const int refused = apply_form(set, argv[3]);
    Status st;
    st.view = set.view; st.fps = 31; st.time_ok = true;
    st.dirty = save_form(set) != argv[4]; st.build = "page-check";
    printf("%s\n%s\n%d\n", save_form(set).c_str(), state_json(set, st).c_str(), refused);
    return 0;
  }
  fprintf(stderr, "dump: unknown scene %s\n", argv[1]);
  return 2;
}
