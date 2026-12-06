// The current limiter (src/power.h): built and run by tests/parity.test.js.
#include <stdio.h>

#include "../ctaboard/src/power.h"

static int fails = 0;
#define CHECK(c, msg)                                             \
  do {                                                            \
    if (!(c)) {                                                   \
      printf("FAIL %s:%d: %s (%s)\n", __FILE__, __LINE__, #c, msg); \
      fails++;                                                    \
    }                                                             \
  } while (0)

// Every pixel of a frame at one output level on all three channels.
static uint64_t flat(int pixels, int level) { return (uint64_t)pixels * 3 * level; }

int main() {
  const int PX2 = 128 * 32, PX1 = 64 * 32;

  // The estimate: full white at a full window is panels x full_ma; half the light or half the window halves it.
  CHECK(power::estimate_ma(flat(PX2, 255), PX2, 2, 4000, 255) == 8000, "full white, two P4");
  CHECK(power::estimate_ma(flat(PX1, 255), PX1, 1, 4000, 255) == 4000, "full white, one");
  double half = power::estimate_ma(flat(PX2, 255), PX2, 2, 4000, 255) / 2;
  CHECK(power::estimate_ma(flat(PX2, 255), PX2, 2, 4000, 128) > half - 20 && power::estimate_ma(flat(PX2, 255), PX2, 2, 4000, 128) < half + 20, "half window");
  CHECK(power::estimate_ma(0, PX2, 2, 4000, 255) == 0, "black");
  CHECK(power::estimate_ma(5, 0, 2, 4000, 255) == 0, "no pixels");

  // Off: the window passes through whatever the frame.
  power::Limiter off;
  CHECK(!off.on(), "off by default");
  CHECK(off.cap(flat(PX2, 255), PX2, 2, 255, 0) == 255, "off leaves full white alone");

  // A 2.5 A budget on two P4 panels.
  {
    power::Limiter lim(2500, 4000);
    // Full white: 8 A at a full window, so the window is cut to 2500 / 8000 of it, and the frame then draws 2.5 A or less.
    int c = lim.cap(flat(PX2, 255), PX2, 2, 255, 0);
    CHECK(c == (int)(255.0 * 2500 / 8000), "full white capped");
    CHECK(lim.limited(), "reported");
    CHECK(power::estimate_ma(flat(PX2, 255), PX2, 2, 4000, c) <= 2500, "under budget");
    // A train screen: about 8% of full light. Under budget: the cap stays out of the way once it has come back up.
    uint64_t trains = flat(PX2, 255) * 8 / 100;
    int t = lim.cap(trains, PX2, 2, 255, 10);
    CHECK(t < 255, "comes back up gradually, not at once");
    CHECK(lim.cap(trains, PX2, 2, 255, 10 + power::RELEASE_MS) == 255, "fully open after RELEASE_MS");
    CHECK(!lim.limited(), "not reported");
    // Back to heavy: down at once.
    CHECK(lim.cap(flat(PX2, 255), PX2, 2, 255, 2000) == c, "down at once");
    // Dimmed by the brightness already below the cap: the brightness's window stands.
    CHECK(lim.cap(flat(PX2, 255), PX2, 2, 40, 2010) == 40, "a dim board is under budget");
    CHECK(!lim.limited(), "not reported when the brightness did it");
  }
  // Halfway back up after half of RELEASE_MS.
  {
    power::Limiter lim(2000, 4000);
    int c = lim.cap(flat(PX1, 255), PX1, 1, 255, 0);                 // 2000 of 4000: half
    CHECK(c == 127, "half");
    int m = lim.cap(0, PX1, 1, 255, power::RELEASE_MS / 4);           // black now: allowed full, rising
    CHECK(m > c + 60 && m < c + 70, "a quarter of the way up per quarter of RELEASE_MS");
  }
  // One panel's frame shown on both (a 64 payload on 128): it is counted on every pixel the panels show.
  {
    power::Limiter lim(4000, 4000);
    CHECK(lim.cap(flat(PX2, 255), PX2, 2, 255, 0) == 127, "both panels counted");
  }
  // Never to black.
  {
    power::Limiter lim(1, 4000);
    CHECK(lim.cap(flat(PX2, 255), PX2, 2, 255, 0) == power::MIN_OE, "floor");
  }
  if (fails) return 1;
  printf("power: ok\n");
  return 0;
}
