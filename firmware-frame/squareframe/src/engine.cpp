#include "engine.h"

#include <cstdlib>
#include <cstring>

namespace frame {

float fb[N * 3];

// Math.imul and >>> in the simulator are 32-bit wraparound and logical
// shifts: unsigned arithmetic here.
float hash3(int32_t i, int32_t j, int32_t k) {
  uint32_t n = (uint32_t)i * 374761393u + (uint32_t)j * 668265263u + (uint32_t)k * 1274126177u;
  n = (n ^ (n >> 13)) * 1274126177u;
  // The top 24 bits through a signed conversion: the S3's FPU converts signed
  // ints itself, unsigned ones go through a library call. Within 6e-8 of n / (2^32 - 1).
  return (float)(int32_t)((n ^ (n >> 16)) >> 8) * (1.0f / 16777215.0f);
}

float noise(float x, float y, float z) {
  const int32_t xi = ifloor(x), yi = ifloor(y), zi = ifloor(z);
  float fx = x - xi, fy = y - yi, fz = z - zi;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const float a = hash3(xi, yi, zi), b = hash3(xi + 1, yi, zi), c = hash3(xi, yi + 1, zi), d = hash3(xi + 1, yi + 1, zi);
  const float e = hash3(xi, yi, zi + 1), f = hash3(xi + 1, yi, zi + 1), g = hash3(xi, yi + 1, zi + 1), h = hash3(xi + 1, yi + 1, zi + 1);
  const float k0 = a + (b - a) * fx, k1 = c + (d - c) * fx, k2 = e + (f - e) * fx, k3 = g + (h - g) * fx;
  const float m0 = k0 + (k1 - k0) * fy, m1 = k2 + (k3 - k2) * fy;
  return m0 + (m1 - m0) * fz;
}

float fbm(float x, float y, float z, int oct) {
  float s = 0, a = 0.5f, n = 0;
  for (int o = 0; o < oct; o++) { s += a * noise(x, y, z); n += a; x = x * 2.03f + 11.7f; y = y * 2.03f + 5.3f; a *= 0.5f; }
  return s / n;
}

static uint32_t rnd_s = 1234567u;
void rnd_reset() { rnd_s = 1234567u; }
float rnd() {
  rnd_s = (rnd_s ^ (rnd_s >> 15)) * 2246822519u + 0x9e3779b9u;
  // The top 24 bits, so the float is exact and never rounds up to 1.
  return (float)((rnd_s ^ (rnd_s >> 13)) >> 8) * (1.0f / 16777216.0f);
}

void clear_fb() { memset(fb, 0, sizeof fb); }
void fade(float k) { for (int i = 0; i < N * 3; i++) fb[i] *= k; }

void splat(float x, float y, float r, float g, float b) {
  const float xf = floorf(x), yf = floorf(y), fx = x - xf, fy = y - yf;
  const int xi = (int)xf, yi = (int)yf;
  float w = (1 - fx) * (1 - fy); put(xi, yi, r * w, g * w, b * w);
  w = fx * (1 - fy);             put(xi + 1, yi, r * w, g * w, b * w);
  w = (1 - fx) * fy;             put(xi, yi + 1, r * w, g * w, b * w);
  w = fx * fy;                   put(xi + 1, yi + 1, r * w, g * w, b * w);
}

// ---- palettes: the simulator's PALS (sRGB stops, used in linear light), without "cover"
static const uint32_t kStops[kPalCount][6] = {
    {0x1d1a6b, 0x7a2aa8, 0xe23d8f, 0xff9a5c, 0xffe2a8, 0},
    {0x5a0c00, 0xc22a00, 0xff6a00, 0xffb800, 0xfff1c0, 0},
    {0x00c27a, 0x38e8c6, 0x3d8bff, 0x8a4dff, 0xe04ccf, 0},
    {0x0a2f9c, 0x0f72d6, 0x1fb6d8, 0x7fe8d8, 0xeafff4, 0},
    {0x3a0f6b, 0xb0306a, 0xff6a3d, 0xffc15e, 0xfff3c4, 0},
    {0xff2a2a, 0xffb000, 0x3dff5a, 0x22c8ff, 0x7a4dff, 0xff3ad0},
    {0x1a0000, 0x7a0a00, 0xe02a00, 0xff7a00, 0xffe36a, 0},
    {0x2a1600, 0x8a5a00, 0xe0a000, 0xffd24a, 0xfff6c8, 0},
    {0x3a0a1e, 0x9a1f4a, 0xe8557a, 0xffa3b5, 0xffe8ea, 0},
    {0xff5fa2, 0xffa1c9, 0xffd36a, 0x7fe0ff, 0xb08cff, 0},
    {0x12063a, 0x3f1fa0, 0x7a4dff, 0xc08cff, 0xf0e0ff, 0},
    {0x0a1a3a, 0x1f5fa8, 0x5fb8e8, 0xb8ecff, 0xffffff, 0},
    {0x020a2a, 0x0a2f6b, 0x0f6b8a, 0x1fb6a0, 0xa8ffd8, 0},
    {0x003b36, 0x0a8a78, 0x3fe0b0, 0xb6ffe0, 0xf2fff8, 0},
    {0x0b2a14, 0x1f6b3a, 0x59b35a, 0xb8e06a, 0xf4f7c0, 0},
    {0xff00a8, 0xff7a00, 0xf6ff00, 0x00ffa0, 0x00b4ff, 0xa000ff},
    {0x101010, 0x555555, 0xaaaaaa, 0xe6e6e6, 0xffffff, 0},
};
static const int kStopCount[kPalCount] = {5, 5, 5, 5, 5, 6, 5, 5, 5, 5, 5, 5, 5, 5, 5, 6, 5};

Rgb hex(uint32_t rgb) {
  return {powf(((rgb >> 16) & 255) / 255.0f, 2.2f), powf(((rgb >> 8) & 255) / 255.0f, 2.2f), powf((rgb & 255) / 255.0f, 2.2f)};
}

static Rgb lin_[kPalCount][6];
static bool lin_ready_ = false;
static Pal pal_ = kPalNebula;
static float drift_ = 0;

void set_pal(Pal p) { pal_ = p >= 0 && p < kPalCount ? p : kPalNebula; }
void set_drift(float d) { drift_ = d; }

Rgb col(float t) {
  if (!lin_ready_) {
    for (int p = 0; p < kPalCount; p++) for (int i = 0; i < kStopCount[p]; i++) lin_[p][i] = hex(kStops[p][i]);
    lin_ready_ = true;
  }
  t += drift_;
  float u = t - 2 * ifloor(t / 2);
  if (u > 1) u = 2 - u;
  const int n = kStopCount[pal_];
  const float f = u * (n - 1);
  int i = (int)f;                      // f >= 0
  if (i > n - 2) i = n - 2;
  const float k = f - i;
  const Rgb &a = lin_[pal_][i], &b = lin_[pal_][i + 1];
  return {a.r + (b.r - a.r) * k, a.g + (b.g - a.g) * k, a.b + (b.b - a.b) * k};
}

// ---- present
static uint8_t lut_[1025];
static bool lut_ready_ = false;

float Presenter::present(float dt_real, float blackout, float cap_amps, uint8_t* out, float gain) {
  if (!lut_ready_) {
    for (int i = 0; i <= 1024; i++) lut_[i] = (uint8_t)lroundf(powf(i / 1024.0f, 1 / 2.2f) * 255);
    lut_ready_ = true;
  }
  float sum = 0;
  for (int i = 0; i < N * 3; i++) { const float v = fb[i]; sum += v > 1 ? 1 : v; }
  const float mean = sum / (N * 3);
  lit_avg += (mean - lit_avg) * fminf(1, dt_real * 3);
  const float amps = 4 * fmaxf(mean, lit_avg) * gain;
  const float scale = amps > cap_amps ? cap_amps / amps : 1;
  const float k = scale * gain * (blackout > 0 ? fmaxf(0, 1 - blackout / 0.35f) : 1) * 1024;
  for (int i = 0; i < N * 3; i++) {
    // Clamp to full duty before scaling (the simulator scales first): a
    // pixel driven past 1 would otherwise slip out from under the cap.
    const float v = fb[i];
    out[i] = lut_[v >= 1 ? (int)k : v > 0 ? (int)(v * k) : 0];
  }
  return scale;
}

// ---- the driver's curve
// ESP32-HUB75-MatrixPanel-DMA's 8-bit table (its tools/generate_cie_luts.py):
// L = v / 255 * 100, Y = L / 902.3 for L <= 8, else ((L + 16) / 116)^3.
static int cie8(int v) {
  const float L = v / 255.0f * 100;
  const float Y = L <= 8 ? L / 902.3f : powf((L + 16) / 116, 3);
  return (int)floorf(Y * 255 + 0.5f);
}

uint8_t driver_byte(uint8_t gamma_byte) {
  static uint8_t tab[256];
  static bool ready = false;
  if (!ready) {
    int u = 0;
    for (int v = 0; v < 256; v++) {
      const int want = (int)lroundf(powf(v / 255.0f, 2.2f) * 255);
      while (u < 255 && abs(cie8(u + 1) - want) <= abs(cie8(u) - want) && cie8(u) < want) u++;
      tab[v] = (uint8_t)u;
    }
    ready = true;
  }
  return tab[gamma_byte];
}

}  // namespace frame
