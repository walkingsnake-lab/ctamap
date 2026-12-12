#include "clock.h"

#include <cstring>

#include "font.h"

namespace frame {

namespace {

constexpr uint32_t kClockColour = 0xe6e6e6, kRed = 0xff3b2f;
constexpr float kHourW = 1.8f, kMinuteW = 1.1f;

void blend(int x, int y, const Rgb& c, float a) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  float* p = fb + (y * W + x) * 3;
  p[0] += (c.r - p[0]) * a; p[1] += (c.g - p[1]) * a; p[2] += (c.b - p[2]) * a;
}

// A line with round ends, w wide, anti-aliased.
void capsule(float x0, float y0, float x1, float y1, float w, const Rgb& c) {
  const float dx = x1 - x0, dy = y1 - y0;
  float l2 = dx * dx + dy * dy;
  if (l2 == 0) l2 = 1;
  const float ymax = fmaxf(y0, y1) + w, xmax = fmaxf(x0, x1) + w;
  for (int y = (int)floorf(fminf(y0, y1) - w); y <= ymax; y++) for (int x = (int)floorf(fminf(x0, x1) - w); x <= xmax; x++) {
    const float px = x + 0.5f, py = y + 0.5f, t = clampf(((px - x0) * dx + (py - y0) * dy) / l2, 0, 1);
    const float ex = px - x0 - t * dx, ey = py - y0 - t * dy;
    const float a = clampf(w / 2 + 0.5f - sqrtf(ex * ex + ey * ey), 0, 1);
    if (a > 0) blend(x, y, c, a);
  }
}

void disc(float cx, float cy, float r, const Rgb& c) {
  for (int y = (int)floorf(cy - r - 1); y <= cy + r + 1; y++) for (int x = (int)floorf(cx - r - 1); x <= cx + r + 1; x++) {
    const float ex = x + 0.5f - cx, ey = y + 0.5f - cy;
    const float a = clampf(r + 0.5f - sqrtf(ex * ex + ey * ey), 0, 1);
    if (a > 0) put(x, y, c.r * a, c.g * a, c.b * a);
  }
}

void hand(float f, float back, float len, float w, const Rgb& c) {
  const float a = f * 6.2832f, sx = sinf(a), cy = -cosf(a), C = 32;
  capsule(C - sx * back, C - cy * back, C + sx * len, C + cy * len, w, c);
}

// ---- the overlay's digits
const Glyph* glyph(char ch) {
  if (ch >= '0' && ch <= '9') return &kGlyphs[ch - '0'];
  return ch == ':' ? &kGlyphs[10] : nullptr;
}

uint8_t mask_[N];
int mask_h_ = -1, mask_m_ = -1;

// The simulator's digitMask for one line in the box (2, 41, 60, 20) at scale 1:
// centred, clipped to the panel. Rebuilt only when the minute changes.
void build_mask(int h12, int m) {
  if (h12 == mask_h_ && m == mask_m_) return;
  mask_h_ = h12; mask_m_ = m;
  char str[8];
  int n = 0;
  if (h12 >= 10) str[n++] = '1';
  str[n++] = (char)('0' + h12 % 10);
  str[n++] = ':';
  str[n++] = (char)('0' + m / 10);
  str[n++] = (char)('0' + m % 10);

  int pen = 0, x0 = 1 << 20, x1 = -(1 << 20);
  for (int i = 0; i < n; i++) {
    const Glyph* g = glyph(str[i]);
    if (pen + g->off < x0) x0 = pen + g->off;
    if (pen + g->off + g->w - 1 > x1) x1 = pen + g->off + g->w - 1;
    pen += g->adv;
  }
  const int w = x1 - x0 + 1;
  const int left = 2 + (int)floorf((60 - w) / 2.0f), top = 41 + (20 - kFontH) / 2;
  memset(mask_, 0, sizeof mask_);
  pen = 0;
  for (int i = 0; i < n; i++) {
    const Glyph* g = glyph(str[i]);
    for (int y = 0; y < kFontH; y++) for (int x = 0; x < g->w; x++) {
      if (!(g->rows[y] >> x & 1)) continue;
      const int X = left + pen + g->off - x0 + x, Y = top + y;
      if (X >= 0 && Y >= 0 && X < W && Y < H) mask_[Y * W + X] = 1;
    }
    pen += g->adv;
  }
}

}  // namespace

void draw_analog(const Hms& now) {
  clear_fb();
  const Rgb c = hex(kClockColour), red = hex(kRed);
  const float C = 32;
  const float s = now.s, m = now.m + s / 60, h = now.h % 12 + m / 60;
  for (int i = 0; i < 12; i++) {
    const float a = i / 12.0f * 6.2832f;
    const bool big = i % 3 == 0;
    const float r0 = big ? 23 : 26, r1 = 29.5f, k = big ? 0.9f : 0.7f;
    capsule(C + sinf(a) * r0, C - cosf(a) * r0, C + sinf(a) * r1, C - cosf(a) * r1, big ? 2.6f : 1.6f, {c.r * k, c.g * k, c.b * k});
  }
  hand(h / 12, 3, 15, kHourW, c);
  hand(m / 60, 3, 23, kMinuteW, c);
  hand(s / 60, 6, 25, 1.0f, red);
  disc(C, C, 1.8f, red);
}

void draw_overlay(const Hms& now) {
  build_mask(now.h % 12 ? now.h % 12 : 12, now.m);
  const Rgb c = hex(kClockColour);
  for (int i = 0; i < N; i++) {                  // a 1 px shadow down and right
    const int x = i % W, y = i / W;
    if (!mask_[i] && x > 0 && y > 0 && mask_[i - W - 1]) { fb[i * 3] = fb[i * 3 + 1] = fb[i * 3 + 2] = 0; }
  }
  for (int i = 0; i < N; i++) if (mask_[i]) { fb[i * 3] = c.r; fb[i * 3 + 1] = c.g; fb[i * 3 + 2] = c.b; }
}

}  // namespace frame
