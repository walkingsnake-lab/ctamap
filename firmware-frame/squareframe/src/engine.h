// The frame's drawing engine: a 64x64 linear-light buffer, value noise, the
// random generator and the palettes. Ported function for function from the
// simulator (hardware/square-frame/simulator/index.html), which is the
// reference: change it there first. Plain C++17, float maths (the S3's FPU
// is single precision), no Arduino headers.
#pragma once
#include <cmath>
#include <cstdint>

namespace frame {

constexpr int W = 64, H = 64, N = W * H;
extern float fb[N * 3];                        // linear light, 0..1 = LED duty

// floor() for values well inside int range, without the library call (slow on the S3).
inline int ifloor(float v) { const int i = (int)v; return v < i ? i - 1 : i; }
inline float clampf(float v, float a, float b) { return v < a ? a : v > b ? b : v; }
inline float smooth(float a, float b, float v) { const float t = clampf((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

float hash3(int32_t i, int32_t j, int32_t k);  // 0..1
float noise(float x, float y, float z);
float fbm(float x, float y, float z, int oct);

void rnd_reset();                              // back to the simulator's seed
float rnd();                                   // 0 <= r < 1

void clear_fb();
void fade(float k);
inline void put(int x, int y, float r, float g, float b) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  float* p = fb + (y * W + x) * 3;
  p[0] += r; p[1] += g; p[2] += b;
}
void splat(float x, float y, float r, float g, float b);

struct Rgb { float r, g, b; };
// In the simulator's order (its PALS, without "cover"); the control page lists the same.
enum Pal {
  kPalNebula, kPalEmber, kPalAurora, kPalOcean, kPalDusk, kPalSpectrum, kPalLava, kPalGold, kPalRose, kPalCandy, kPalViolet,
  kPalIce, kPalDeep, kPalMint, kPalForest, kPalNeon, kPalMono, kPalCount
};
void set_pal(Pal p);
void set_drift(float d);
Rgb col(float t);                              // palette lookup; t wraps as a mirror, so there is no seam
Rgb hex(uint32_t rgb);                         // 0xRRGGBB (sRGB) to linear light

// Turns fb into the panel's bytes: the brightness cap, then gamma. The cap
// models the panel as 4 A at full white (the simulator's model) and scales a
// frame down when it would draw more than cap_amps. Unlike the simulator's,
// which eases in over its running average, a sudden bright frame is capped
// at once: the scale uses the larger of this frame and the average.
struct Presenter {
  float lit_avg = 0;
  // out: N*3 bytes, R G B. blackout: seconds left of a view switch's dip
  // (0.35 = black, 0 = none). gain: the brightness setting as a factor on
  // the light (1 = full); the cap is applied to what is left after it.
  // Returns the cap's scale (1 = not capped).
  float present(float dt_real, float blackout, float cap_amps, uint8_t* out, float gain = 1);
};

// present()'s bytes are gamma 2.2, as a screen wants them. The panel driver
// applies its own CIE 1931 curve to what it is given, so the bytes for the
// driver are these: the input whose CIE output is nearest the light the
// gamma byte means.
uint8_t driver_byte(uint8_t gamma_byte);

}  // namespace frame
