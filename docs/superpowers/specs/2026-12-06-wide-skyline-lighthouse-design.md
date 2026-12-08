# Wide skyline: scene on the left panel, a lighthouse on the right (Dec 6, 2026)

Status: approved by the owner Dec 6, 2026, with night sailboats added; built on the branch `claude/wide-skyline-lighthouse-01G1n` (plan: `docs/superpowers/plans/2026-12-06-wide-skyline-lighthouse.md`). The mocks were
drawn from a scratch copy of `draw.js` outside the repo and have not been seen
on a panel.

## Why
On the two-panel board the wheel is centred exactly on the 63|64 column
boundary, where the P2.5 and P3 pairs' diffusers meet. The seam shows wherever
pixels are lit, and the wheel is the one thing on this face the eye goes to.
The 128 P4 and P5 cases put their diffuser seams at 43|44 and 83|84 instead, so
"just off centre" is not safe either.

## Goals
- No focal object (wheel, pier, sun, moon, lighthouse) on any of the three seam
  positions.
- Give the second panel a subject, so it is not 64 columns of filler.
- Keep the face minimal: one subject per panel, everything else quiet.

## Not goals
- The 64 board's layout does not change.
- No pier buildings, brick, long breakwater, new boat shapes or fireworks.

## Decided (owner)
- **The pier faces the screen, as today**, with today's lit deck. A side-on
  Navy Pier was explored at length and dropped ("it just makes more sense than
  seeing it all from the side").
- **The 64 scene sits on the left panel**: the wheel and Willis on the left,
  filler towers on the right.
- **A lighthouse on a short breakwater** in the middle of the right panel, in
  the harbor-light style (white tower between two low red-roofed wings), with a
  **white lamp** ("even if it's not totally realistic"; the real light is red).
- **Night beam**: a faint trail attached to the lamp on the left, going dark
  from the far end inward; a full flare as the beam faces the viewer; then the
  same trail on the right. The side trails stay weaker than the flare. A
  reflection 1 px tall and 3 px wide on the water.
- **Boats pass behind the lighthouse.** Boats stay the sailboat and the
  speedboat; sailboats come in various hull colours, on the 64 board too. A
  tall ship, a tour boat and a dinner cruise were mocked and dropped ("I much
  prefer the sailboats").
- **Sailboats also cross at night**, under lights.
- **The sun and moon move to the right panel**, with the sunset made to work
  there.
- **Choppier water when it is windy**, on the 64 board too.

## Approaches considered
- **A. Slide the scene.** Today's scene moved off the seam, with filler on the
  other panel. **Picked**, slid to the left panel.
- **B. Pier out into the lake**, side-on, with pier buildings, a lighthouse at
  its tip and brick as an option. Mocked through several passes (lengths,
  landmark sizes, a squeezed wheel). Dropped: the owner preferred the pier
  facing the screen.
- **C. Landmarks spread across both panels**, with a tower on every seam. Not
  picked: the 128 scene would need its own building list for every landmark.

## Design

### Layout (128 only)
- The 64 scene is drawn at offset 0 (columns 0-63): wheel centre on the 31|32
  boundary, pier deck on 24-39. Nothing changes inside it up to column 61; the
  seam tower replaces its 7-row mass on columns 62-63.
- Columns 64-127 are filler: plain slabs like today's side towers, no antennas.
  Rules for the outline:
  - a tower at least 16 rows tall across the 63|64 boundary, and one across
    83|84, so those seams cross lit sky only above a roof;
  - otherwise mostly low mass (6-10 rows) with a few towers (11-16 rows), no
    denser than the 64 scene between Lake Point Tower and Hancock, so a low
    sun shows about as often as it does there;
  - nothing taller than St. Regis.
- The 43|44 boundary falls on the 64 scene's 11-row mass at 43-45. Accepted.
- Stars, rain and snow double and clouds run the whole width, as today.
  Lightning stays with the scene.

### Lighthouse and breakwater
- Sprite, 9 wide and 9 tall, columns 92-100, rows 19-27 (`.` nothing, `W`
  tower, `R` red, `L` lamp):

  ```
  ....R....
  ...LLL...
  ...WWW...
  ...WWW...
  ...WWW...
  .R.WWW.R.
  RRRWWWRRR
  WWWWWWWWW
  WWWWWWWWW
  ```
- Breakwater: one row in the pier deck's colours on row 28, columns 89-103
  (15 px). It sits two rows into the water, clear of the warning text (which
  reaches about column 40) and of the clock (from about column 105).
- Colours: tower light grey `#a4a8b0` by day, a dim `#30323c` at night; red `#b03028` by
  day, `#3a1410` at night; the lamp's row white `#f2f4f8` unlit (owner, Dec 6: it was
  a `#c8ccd4` tower with `#8a8e96` glass). They follow the same
  night level as the windows.
- No windows are lit within 7 columns of the lighthouse's centre from row 16
  down, so the lamp is the only light there (as around the wheel and pier).
- Fog fades it like the buildings behind it. When roofs carry snow, the cap and
  the wings' roofs take the snow colour.
- Draw order: city, pier and wheel, boats, then breakwater and lighthouse,
  then rain or snow, then text.

### Lamp at night
Lit under the same condition as the wheel's lights and Hancock's beacons
(sun below 0.5 degrees). One turn every 6 s; no trigonometry, so `draw.cpp`
can match it.

- Phase `s` runs from -8 to 8 over the 6 s; `s = 0` is the moment the beam
  faces the viewer. `face = smoothstep(1 - |s| / 1.1)`.
- Lamp pixels (columns 95, 96, 97, offsets -1, 0, 1): level
  `max(0.2 + 0.8 * max(0, 1 - |s - o| / 1.2), 0.2 + 0.8 * face)`, mixed from
  `#14161c` to `#eef3ff`. It rests at 0.2 for about half of each turn. The rest
  colour is mixed from the day white to that 0.2 by the night level, so the
  lamp does not go dark the moment it comes on at dusk.
- Side pixels (offsets 2, 3, 4 either side, row 20), mixed toward the lamp
  colour over whatever is there:
  - flare, both sides: `0.6 / 0.35 / 0.15 * face`;
  - left trail, while `s < 0`: `0.32 / 0.22 / 0.12`, faded in over
    `smoothstep((s + 5.9) / 2.4)` (0.9 s, so it comes up gently: a quarter-second fade read as a flash), times its remaining length
    `clamp(3 - (s + 3.5) * 3 / 2.3 - (offset - 2), 0, 1)`. The lamp starts to
    brighten about a second after the trail shows (owner, Dec 6: at 1.7 s the
    white dot came too late);
  - right trail, while `s > 0`: the same strengths, faded in over
    `smoothstep(s / 0.6)`, length `clamp(3 - (s - 1.2) * 3 / 3.5 - (offset - 2), 0, 1)`.
  Each pixel takes the larger of its flare and its trail.
- Reflection: row 29, columns 95-97, each mixed toward the lamp colour by
  `0.45 * (level - 0.2) / 0.8` of the lamp pixel above it.
- Reference: the "Skyline Lighthouse Lamp Mocks" artifact, row 1.

### Sun and moon (128 only)
- One offset of 64 for the sun, the moon's spot, the glitter path and the
  stars' keep-out round the moon. By day and at night they sit on columns
  102-108, between the lighthouse and the clock.
- The sunset keeps its bearing scale, so over the year it sets between columns
  70 and 122: left of the lighthouse in winter, behind it at the equinoxes,
  above the clock in summer. Where it sets behind the 83|84 tower it is hidden,
  as it is behind Hancock on the 64.
- Server: `sunShows` checks the disc against the wide outline (at x + 64) when
  the board is 128 wide, so the glitter path only shows when the sun does.
  `toSkyline` is told the board's width. No payload field changes.
- The glitter path is drawn under the breakwater and lighthouse where they
  overlap.
- Added after the branch review (Dec 6): followed exactly, the bearing scale
  left the winter sun's disc across 63|64 for about half an hour an afternoon,
  and across 83|84 in February and October. The server now moves the wide
  board's sun to the nearest column whose disc clears both seams (68, 79 or
  88). Confirmed by the owner (Dec 7), over the alternative of keeping the sun,
  the moon and the sunset together between columns 65 and 82.

### Boats
- No change to the track or the daytime schedule. The lighthouse and
  breakwater are drawn over them.
- Sailboat hull colour varies by crossing: red (today's), green, yellow and
  orange, picked from the quarter-hour's index so `draw.js` and `draw.cpp`
  agree. Sails stay white. No blue (it blends with the water) and no white or
  grey (it blends with the sail), per the owner. Reference:
  `sailboat-colours.png` in the planning chat.
- **At night** the sailboat keeps crossing on :00 and :30 (the speedboat stays
  a daytime boat), under the same weather and 40 F rules. Its night look: a
  white masthead light on the top of the mast, a side light on the bow pixel
  (red heading left, green heading right, as a boat shows them), the sail a
  very dim grey and the hull at its night level. The server sends a new
  field for it (`boats` keeps meaning daytime boats, so firmware in the field
  draws nothing new at night); `contract.md` gets the field.

### Choppier water in wind
- Server only: when the wind is strong, `rip` goes one step faster than the
  board's Ripple setting and the highlight colour (`wat[2]`) moves toward
  white. Ripple set to off stays off. No new payload field, so it works on
  firmware already in the field.

### Compatibility
- All drawing changes are in `draw.js`, mirrored in `draw.cpp`; skyline
  scenarios are already `s3only`, so the frozen M4 is untouched.
- A 128 board on older firmware keeps drawing the centred panorama. Its
  glitter path is then decided against the new outline, so it may show or hide
  a few minutes off until the board updates. Accepted.

## Claude's calls (correct any of them)
- The night sailboat's look (above), and that it stops at midnight: no
  crossings between midnight and sunrise.
- The exact shades of the four hull colours.
- Dark windows behind the lighthouse; the dim tower at night; snow on its
  roofs; the lamp colour `#eef3ff`.
- The sunset keeps its seasonal bearing on the right panel rather than being
  squeezed into one low stretch.

## Left to the builder
- The exact right-panel outline, within the rules above; check it with a
  sunset sheet across the year (December, March, June) as well as the usual
  states.
- Wind thresholds and the size of the speed and colour change (a first try:
  15 mph sustained).
- Timing constants where the panel says otherwise.
- Parity scenarios: the beam at several phases, the sailboat behind the
  lighthouse, a wide sunset on each side of the lighthouse, fog and snow with
  the lighthouse, one hull colour other than red, the night sailboat heading
  each way.
- `scripts/preview-skyline.js` gains a wide sheet; `wide-spec.md` section 6
  (Skyline) is rewritten; `design-spec.md` section 14 gets the hull colours,
  the wind rule and a pointer to the lighthouse; `contract.md` notes that the
  glitter path is decided per board width.
- The project doc "128 Board Mockup Decisions" still lists the skyline as open:
  update it when this merges.

## To check on the panel (owner)
- The wheel, sun, moon and lighthouse against the real seam.
- The lamp at the overnight brightness level: whether the rest level and the
  trails survive, and whether 6 s a turn feels right.
- The dim tower at night, and the breakwater line by day.
- The night sailboat: whether the dim sail shows at all, and whether the side
  light reads beside the amber windows.
- Draw time (`last_ms` / `max_ms`) with the beam running.
