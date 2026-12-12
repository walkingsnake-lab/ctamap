// The five standalone visualizers, ported from the simulator's VIZ blocks
// (nebula, galaxy, flow, warp, ripples). Each draw writes frame::fb.
#pragma once
#include "engine.h"

namespace frame {

enum Viz { kVizNebula, kVizGalaxy, kVizFlow, kVizWarp, kVizRipples, kVizCount };

// Resets the random generator and builds every visualizer's state, drawing
// random numbers in the simulator's order (stars, galaxy, flow, warp).
void viz_init();

// One frame at animation time t (seconds), dt since the last frame. Keep t
// under a few hours: the maths is single precision (show.cpp restarts it).
void viz_draw(Viz v, double t, float dt);

}  // namespace frame
