// The five standalone visualizers, ported from the simulator's VIZ blocks
// (nebula, galaxy, flow, warp, ripples). Each draw writes frame::fb.
#pragma once
#include <cstddef>

#include "engine.h"

namespace frame {

enum Viz { kVizNebula, kVizGalaxy, kVizFlow, kVizWarp, kVizRipples, kVizCount };

// Resets the random generator and builds every visualizer's state, drawing
// random numbers in the simulator's order (stars, galaxy, flow, warp).
void viz_init();

// One frame at animation time t (seconds), dt since the last frame. Keep t
// under a few hours: the maths is single precision (show.cpp restarts it).
void viz_draw(Viz v, double t, float dt);

// Nebula's key fields (49 KB) come from here the first time Nebula shows,
// not from static memory, which the panel driver and WiFi need. The default
// is malloc; device.cpp gives one that prefers the board's external RAM. If
// it returns null, Nebula is drawn the direct way (slow on the S3).
void viz_set_alloc(void* (*alloc)(size_t bytes));
bool viz_nebula_keyed();                   // false: drawing Nebula the direct way (no memory)

// Call when animation time starts over for a view (show.cpp does, at each
// switch): drops what a visualizer remembers by time (the ripples' rings).
void viz_restart(Viz v);

}  // namespace frame
