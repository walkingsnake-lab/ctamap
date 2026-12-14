// The analog clock face (Bauhaus: bar marks, slim hands, red seconds) and
// the time overlay (small Jersey-style digits in the corner, 1 px shadow), ported from the
// simulator. Both draw into frame::fb.
#pragma once
#include "engine.h"

namespace frame {

struct Hms { int h, m; float s; };         // local time, h 0..23

void draw_analog(const Hms& now);          // clears, then draws the face
void draw_overlay(const Hms& now);         // the time over whatever is in fb

}  // namespace frame
