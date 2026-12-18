#include "viz.h"

#include <cstdlib>

namespace frame {

namespace {

constexpr float kPi = 3.14159265358979f;

struct Star { int x, y; float p, s; };
Star stars_[46];

struct GalaxyPoint { float r, a, p, w; };
GalaxyPoint galaxy_[760];

struct FlowPoint { float x, y, age, life, h; };
FlowPoint flow_[250];

struct WarpStar { float x, y, z, h; };
WarpStar warp_[230];

struct Ring { float x, y; double t0; float h; };
Ring rings_[6];
int ring_count_ = 0;
double ring_next_ = 0;

void draw_stars(float t, float gain) {
  for (const Star& s : stars_) {
    const float k = 0.5f + 0.5f * sinf(s.p + t * (0.8f + s.s));
    const float a = gain * s.s * (0.35f + 0.65f * k * k);
    put(s.x, s.y, a, a, a * 1.1f);
  }
}

// Slow gas clouds over stars.
//
// The clouds cost seven octaves of noise per pixel: 76 ms a frame on the S3,
// measured, which is 12 frames a second. They also move slowly, so the noise
// is worked out only for key fields a quarter second apart, a few rows per
// frame, and each frame blends the two fields around it. A field holds the
// two noise values per pixel, which change smoothly; everything the
// simulator's loop does with them (the cloud's edge, its colour) is still
// done every frame, so the look and palette changes are exact.
constexpr float kKeyStep = 0.25f;                 // seconds between key fields
struct KeyField { uint16_t q[N], n[N]; };         // the two fbm values, x 65535
KeyField* key_[3] = {nullptr, nullptr, nullptr};
void* (*key_alloc_)(size_t) = malloc;
bool key_failed_ = false;

// The three fields, taken once; false when there is no memory for them.
bool key_memory() {
  if (key_[0]) return true;
  if (key_failed_) return false;
  for (KeyField*& k : key_) k = (KeyField*)key_alloc_(sizeof(KeyField));
  if (key_[0] && key_[1] && key_[2]) return true;
  for (KeyField*& k : key_) { free(k); k = nullptr; }
  key_failed_ = true;
  return false;
}
int key_prev_ = 0, key_cur_ = 1, key_next_ = 2;
long key_at_ = -1;                                // key_prev_ is for time key_at_ * kKeyStep; -1: none yet
int key_rows_ = 0;                                // rows of key_next_ done

void key_rows(KeyField& k, float t, int y0, int y1) {
  const float s = 0.043f;
  for (int y = y0; y < y1; y++) for (int x = 0; x < W; x++) {
    const float u = x * s, v = y * s;
    const float q = fbm(u + 3.1f, v + 7.7f, t * 0.05f, 3);
    const float n = fbm(u + 2.6f * q + t * 0.018f, v + 2.6f * q - t * 0.011f, t * 0.035f + 4, 4);
    const int i = y * W + x;
    k.q[i] = (uint16_t)(clampf(q, 0, 1) * 65535 + 0.5f);
    k.n[i] = (uint16_t)(clampf(n, 0, 1) * 65535 + 0.5f);
  }
}

// The simulator's loop as it stands: every pixel's noise, every frame.
void nebula_direct(float t) {
  clear_fb();
  const float s = 0.043f, g = 0.9f;
  for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
    const float u = x * s, v = y * s;
    const float q = fbm(u + 3.1f, v + 7.7f, t * 0.05f, 3);
    const float n = fbm(u + 2.6f * q + t * 0.018f, v + 2.6f * q - t * 0.011f, t * 0.035f + 4, 4);
    float a = smooth(0.50f, 0.76f, n);
    a = a * a * 0.85f;
    if (a < 0.002f) continue;
    const Rgb c = col((n - 0.47f) * 2.3f + q * 0.55f - 0.1f);
    a *= g;
    float* p = fb + (y * W + x) * 3;
    p[0] = c.r * a; p[1] = c.g * a; p[2] = c.b * a;
  }
  draw_stars(t, 0.5f);
}

void nebula(float t) {
  if (!key_memory()) { nebula_direct(t); return; }
  const long at = (long)ifloor(t / kKeyStep);
  if (key_at_ < 0 || at < key_at_ || at > key_at_ + 1) {      // starting, or time jumped: both fields at once
    key_rows(*key_[key_prev_], at * kKeyStep, 0, H);
    key_rows(*key_[key_cur_], (at + 1) * kKeyStep, 0, H);
    key_rows_ = 0;
  } else if (at == key_at_ + 1) {                              // into the next quarter second
    key_rows(*key_[key_next_], (at + 1) * kKeyStep, key_rows_, H);   // (whatever is left of it)
    const int old = key_prev_;
    key_prev_ = key_cur_; key_cur_ = key_next_; key_next_ = old;
    key_rows_ = 0;
  }
  key_at_ = at;
  const float f = t / kKeyStep - at;
  // The field after next, spread over this quarter second and done a little before its end.
  int want = (int)(f / 0.9f * H) + 1;
  if (want > H) want = H;
  if (want > key_rows_) { key_rows(*key_[key_next_], (at + 2) * kKeyStep, key_rows_, want); key_rows_ = want; }

  clear_fb();
  const KeyField &p = *key_[key_prev_], &c = *key_[key_cur_];
  const float g = 0.9f, k16 = 1.0f / 65535;
  for (int i = 0; i < N; i++) {
    const float n = (p.n[i] + (c.n[i] - (float)p.n[i]) * f) * k16;
    float a = smooth(0.50f, 0.76f, n);
    a = a * a * 0.85f;
    if (a < 0.002f) continue;
    const float q = (p.q[i] + (c.q[i] - (float)p.q[i]) * f) * k16;
    const Rgb k = col((n - 0.47f) * 2.3f + q * 0.55f - 0.1f);
    a *= g;
    float* o = fb + i * 3;
    o[0] = k.r * a; o[1] = k.g * a; o[2] = k.b * a;
  }
  draw_stars(t, 0.5f);
}

// A tilted spiral, turning.
void galaxy(float t) {
  clear_fb();
  const float rot = t * 0.13f, ct = cosf(0.42f), st = sinf(0.42f);
  for (const GalaxyPoint& s : galaxy_) {
    const float th = s.a + rot, px = cosf(th) * s.r, py = sinf(th) * s.r * 0.56f;
    const float x = 31.5f + px * ct - py * st, y = 31.5f + px * st + py * ct;
    const Rgb c = col(0.05f + s.r / 30 * 0.95f);
    const float w = s.w * (0.6f + 0.4f * sinf(s.p + t * 1.7f)) * 1.15f;
    splat(x, y, c.r * w, c.g * w, c.b * w);
  }
  for (int dy = -7; dy <= 7; dy++) for (int dx = -7; dx <= 7; dx++) {
    const float a = expf(-(dx * dx + dy * dy * 2.2f) / 7) * 0.95f;
    if (a > 0.01f) put(32 + dx, 32 + dy, a, a * 0.86f, a * 0.62f);
  }
  draw_stars(t, 0.3f);
}

// Particles riding a current.
void flow(float t, float dt) {
  fade(powf(0.9f, dt * 60));
  const float sp = 8.5f;
  for (FlowPoint& p : flow_) {
    const float a = fbm(p.x * 0.034f, p.y * 0.034f, t * 0.06f, 2) * 12.566f;
    p.x += cosf(a) * sp * dt; p.y += sinf(a) * sp * dt; p.age += dt;
    if (p.x < -1 || p.y < -1 || p.x > W || p.y > H || p.age > p.life) {
      p.x = rnd() * W; p.y = rnd() * H; p.age = 0; p.life = 3 + rnd() * 5;
      continue;
    }
    const Rgb c = col(p.h * 0.5f + a * 0.07f);
    const float w = 0.34f * fminf(1, p.age * 2) * fminf(1, (p.life - p.age) * 2);
    splat(p.x, p.y, c.r * w, c.g * w, c.b * w);
  }
}

// Flying through a star field.
void warp(float dt) {
  clear_fb();
  const float v = 0.3f;
  for (WarpStar& s : warp_) {
    s.z -= v * dt;
    if (s.z < 0.035f) { s.x = rnd() * 2 - 1; s.y = rnd() * 2 - 1; s.z = 1; s.h = rnd(); }
    const float x1 = 31.5f + s.x / s.z * 19, y1 = 31.5f + s.y / s.z * 19;
    if (x1 < -4 || y1 < -4 || x1 > W + 4 || y1 > H + 4) { s.z = 0; continue; }
    const Rgb c = col(s.h);
    const float m = fminf(1, powf(1 - s.z, 1.15f) * 1.95f);    // one pixel per star, brighter as it nears
    put(ifloor(x1 + 0.5f), ifloor(y1 + 0.5f), (c.r * 0.6f + 0.4f) * m, (c.g * 0.6f + 0.4f) * m, (c.b * 0.6f + 0.4f) * m);
  }
}

// Rings spreading outward.
void ripples(double t) {
  clear_fb();
  if (t >= ring_next_) {
    ring_next_ = t + 1.3;
    if (ring_count_ == 6) { for (int i = 1; i < 6; i++) rings_[i - 1] = rings_[i]; ring_count_ = 5; }
    Ring& q = rings_[ring_count_++];
    q.x = 20 + rnd() * 24; q.y = 20 + rnd() * 24; q.t0 = t; q.h = rnd() * 2;
  }
  for (int i = 0; i < ring_count_; i++) {
    const Ring& q = rings_[i];
    const float age = (float)(t - q.t0), rad = age * 17, life = fmaxf(0, 1 - age / 3.4f);
    if (life <= 0) continue;
    const Rgb c = col(q.h);
    for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
      const float ex = x - q.x, ey = y - q.y, d = sqrtf(ex * ex + ey * ey) - rad;
      if (d > 4 || d < -4) continue;
      const float a = expf(-d * d / 2.6f) * life * 0.9f;
      put(x, y, c.r * a, c.g * a, c.b * a);
    }
  }
}

}  // namespace

void viz_init() {
  rnd_reset();
  for (Star& s : stars_) {
    s.x = (int)floorf(rnd() * W); s.y = (int)floorf(rnd() * H); s.p = rnd() * 6.28f; s.s = 0.25f + rnd() * 0.75f;
  }
  for (int i = 0; i < 760; i++) {
    const bool halo = i >= 620;
    const float r = halo ? 4 + rnd() * 30 : powf(rnd(), 0.62f) * 29 + 0.5f;
    const float r3 = rnd() + rnd() + rnd() - 1.5f;
    const float spread = r3 * (halo ? 6.28f : 0.42f + 2.4f / (r + 3));
    GalaxyPoint& s = galaxy_[i];
    s.r = r; s.a = (i % 2) * kPi + r * 0.2f + spread; s.p = rnd() * 6.28f;
    s.w = halo ? 0.12f + rnd() * 0.2f : 0.2f + rnd() * 0.5f;
  }
  for (FlowPoint& p : flow_) { p.x = rnd() * W; p.y = rnd() * H; p.age = rnd() * 5; p.life = 3 + rnd() * 5; p.h = rnd(); }
  for (WarpStar& s : warp_) { s.x = rnd() * 2 - 1; s.y = rnd() * 2 - 1; s.z = 0.05f + rnd() * 0.95f; s.h = rnd(); }
  ring_count_ = 0; ring_next_ = 0;
  key_at_ = -1;
  clear_fb();
}

void viz_set_alloc(void* (*alloc)(size_t)) { key_alloc_ = alloc ? alloc : malloc; }
bool viz_nebula_keyed() { return key_[0] != nullptr; }

void viz_restart(Viz v) {
  if (v == kVizRipples) { ring_count_ = 0; ring_next_ = 0; }
  if (v == kVizNebula) key_at_ = -1;
}

void viz_draw(Viz v, double t, float dt) {
  const float tf = (float)t;
  switch (v) {
    case kVizNebula: nebula(tf); break;
    case kVizGalaxy: galaxy(tf); break;
    case kVizFlow: flow(tf, dt); break;
    case kVizWarp: warp(dt); break;
    case kVizRipples: ripples(t); break;
    default: clear_fb(); break;
  }
}

}  // namespace frame
