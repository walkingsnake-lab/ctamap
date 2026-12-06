# Skyline water: solid colour, shimmer in place (Dec 5, 2026)

## Why
On the panel the water read as lines sliding opposite ways, and at night as a
black area with blue spots: the night water colours were below the panel's
lowest level (the skyline opts out of the dim-colour floor), so only the ripple
dashes' blue channel lit.

## Decided (owner)
- **One solid colour per scene, navy at night**, no gradient. The day, sunset
  and weather scenes keep their own hue, flattened to one colour. Every night
  look (clear, overcast, rain, snow, fog, storm) uses the same navy, at a level
  the panel shows.
- **Shimmer in place** (mock B in the "Skyline Water Mocks" artifact): short
  highlights fade in and out where they sit and drift slowly one way, in place
  of the sliding dashes. Light streaks (mock C) were set aside: blended dim
  colours shift hue on the panel, and on the 64 they had ~30 columns.
- Not twinkling, per the owner; the levers if it ever does: fewer highlights,
  longer fade, less contrast.

## Approaches considered
- A: night colours only (keep dashes). Fixes night, not the conveyor look.
- B: shimmer in place. **Picked**, with A's navy night water.
- C: light streaks from the lights above. Set aside (above).

## Design
- Server (`skyline.js`): `wat` keeps its three entries; top and bottom are the
  same colour. The highlight colour (`wat[2]`) is a lighter shade of the hue.
  No new field, so older firmware just draws the solid colour with its dashes.
- Board (`draw.js`, mirrored in `draw.cpp`): highlights per row in cells of
  8/10/12 px, at most one highlight per cell, 2-3 px long (+1 on the lower
  rows), fading up and down with `wave()`, a new random spot each cycle from
  the integer hash. Cells drift one way, nearer rows faster. `rip` scales the
  drift and the fade; 0 freezes them. The glitter path keeps working:
  highlights under a low sun take its colour. Text boxes plus 1 px stay plain.
- The frozen M4 doesn't draw the skyline; nothing to tag.

## Left to the builder
Exact navy and highlight values (checked against the gamma 2.6 night curve),
timing constants, previews and spec text.
