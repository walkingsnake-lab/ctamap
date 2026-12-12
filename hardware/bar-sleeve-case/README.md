# CTA LED Board: Bar Sleeve Case (v5 drawer)

Walnut wood PLA sleeve with a slanted shade hood; a black PETG tray slides in from the back and carries the Matrix Portal S3,
bolted to the panel's four corner inserts. Built for the Waveshare P3 64x32 (this sheet); the P2.5 is under
[Other panels](#other-panels). Why things are the way they are: [DESIGN-HISTORY.md](DESIGN-HISTORY.md). The v4 build (flat
back plate) is archived in [ARCHIVE-v4.md](ARCHIVE-v4.md).

What may come after this case's bought boards, V6C (one custom board, called V7 until Dec 12; designed and quoted, not
built), is in [../v6c-board](../v6c-board/README.md). V7 is now the 128 P3 case with no chassis (Other panels, "128 P3 V7").

## Fixed decisions
- Slanted hood (12 mm lip at the top, 3 mm at the bottom; the P4 scales it to 16 / 4): non-negotiable.
- Shell material: **Bambu PLA Matte** for the boards to be sold, starting with the V6 pilot (decided Nov 27, 2026; nothing
  has been printed in it yet). Every build so far is Bambu PLA Wood (walnut; one P4 V6 in birch), and this sheet, the V6 notes
  and the part and STL names still say walnut: read that as the sleeve. The wood-only steps (lapping the front flat, oil or
  wax) and the fits measured on wood PLA are not settled for PLA Matte: print the V6 coupons in it before a full sleeve.
  Why: [DESIGN-HISTORY.md](DESIGN-HISTORY.md), the last section.
- Knob and collar for the boards to be sold (decided Nov 30, 2026, from renders; nothing printed): the **collar** is solid,
  printed from the shell's own spool; the **knob** is Bambu PLA Matte in a partner colour per shell: Charcoal: Nardo Gray;
  Dark Green: Desert Tan; Dark Blue: Marine Blue; Dark Chocolate: Caramel; Caramel: Dark Chocolate; Dark Red: Charcoal. No
  knob glow: the encoder's NeoPixel lights only while the knob chooser is open, and the opaque collar hides it (firmware
  unchanged). The knob's bore and the collar's crush ribs were fitted in PETG: print the knob fit set
  (`stl/archive/fit-tests/bar-knob-fit-set.stl`) and a collar in PLA Matte before a full set. Why, and the PLA risks:
  [DESIGN-HISTORY.md](DESIGN-HISTORY.md), "Knob and collar colours".
- Shell printed back-down without supports (the wood PLA builds: front lapped flat afterwards). The screen rim is part of
  the shell. Openings print open (knob hole, USB-C, the two screw holes underneath, the Ø2 light-sensor pinhole).
- No grilles in the shell: the tray's back has two louver bands (intake along the bottom, exhaust along the top), slots
  rising 45° inward so nothing inside shows from eye level.
- The tray is boxed in by the sleeve (crush ribs on its outside take up the clearance), so nothing latches at the top; two
  screws from below stop it sliding out. (The 128 P3 V7 departs from this: its doors hook inside the top wall. See
  Other panels, "128 P3 V7", and DESIGN-HISTORY.md, "128 P3 V7".) Everything screws into printed PETG: no nuts, no soldering, no heat-set inserts
  (the bosses can take inserts later: [Heat-set inserts](#heat-set-inserts-later)).

## What to print
Files are in `stl/v5-drawer/` unless they start with `stl/`.

| Part | File | Material | Print |
|---|---|---|---|
| Shell | `bar-shell-v5-walnut-backdown.stl` | PLA Wood | as exported (back rim down) |
| Tray | `bar-drawer-tray.stl` + `bar-drawer-tray-window.stl`: one object, two parts (they share one frame; don't move either on its own); the window is the status light | black PETG + translucent PETG | as exported (back face down, walls up) |
| Diffuser | `stl/bar-diffuser-white-face.stl` + `stl/bar-diffuser-white-grid-black.stl` (0.2 face, 0.4 nozzle), or `stl/bar-diffuser-translucent-face.stl` + `stl/bar-diffuser-translucent-grid-black.stl` (0.4 face, 0.6 nozzle): one object, two parts | face white or translucent, the rest black | face down; the face part is the first layer |
| Encoder collar | `bar-encoder-collar-v5.stl` | walnut, or translucent PETG for the knob's glow | flange-top down |
| Knob | `stl/bar-knob.stl` | white PLA, or any | as exported |
| Boot key | `stl/bar-boot-key.stl` | PETG or PLA | flat |
| Light-sensor sled (optional) | `bar-sensor-sled.stl` | PETG | plate down |
| Wall cleat (optional) | `bar-cleat-case.stl` + `bar-cleat-wall.stl` | PETG | wall face down |
| Tilt plinth (optional) | `stl/bar-plinth-walnut-8deg.stl` (V5; the V6s': `stl/plinth/`, see V6 desk plinth below) | PLA Wood | flat |

## Test plates (done, Nov 3)
Every new fit was checked on small test prints before the tray: three rounds, now in `stl/archive/fit-tests/` (`test-plate-v5`
+ `-window`, `test-plate-v5c`; round 2's pieces are folded into those). Settled: the status window (printed in, clean), the
encoder rails (0.45 mm a side), the sensor sled and hooks, the post floor (sequential bridging, clean), the bottom pilots
Ø3.0 and the cleat pilots Ø3.1 (3.0 too tight to drive, 3.2 too loose). The test plate is regenerated with the tray
(`drawer.py`), so after a filament or setting change it can be printed again to recheck.

## Underside markings (on the newer shells; none printed yet)
Two label recesses on the shell's underside, one layout for P3 and P2.5 (`src/marks.py`; previews
`img/underside-marks-p3-labels.png`, `-p25-labels.png`). Cut into the P3 pair (`p3x2.py`, half B), the P4 and P4 V6
(`p4.py`, `v6.py`), the P5 (`p5.py`), the P3 V6 (`v6p3.py`) and the 128 P3 V6 (`v6p3x2.py`, half B); the V5 single P3 and
P2.5 shells (`drawer.py`) don't have them:
- Regulatory label, 1 x 2 5/8 in: product and model, "Contains FCC ID: ...", the Part 15 statement. The same on every board,
  so it's ordered printed (polyester, permanent adhesive: a permanently affixed nameplate per 47 CFR 2.925(d)).
- Setup sticker, 1/2 x 1 3/4 in: the board's setup-network QR code, name and password, printed per board.

The recesses (0.5 deep, 0.4 mm a side past the label, front edge chamfered 45° so it doesn't bridge) give the labels a smooth
floor on the wood and keep their edges out of reach. Debossed lettering (model and FCC ID) is optional and off: `MARK_TEXT=1`.

Test print, in the shell's filament, as exported (standing on the L-foot; seam at the back): `stl/coupon-marks-wall.stl`, the
underside wall with the real layout. Stick real labels in; check the fit and the recesses' front edges. For the lettering,
if it's ever wanted: `stl/coupon-marks-ladder.stl` (`img/marks-ladder.png`): lines 1-3 DejaVu at caps 3.35 / 3.75 / 4.6 mm;
4-7 all caps at 3.75 in DejaVu, Atkinson Hyperlegible, B612, OCR-B (`fonts/`); pick with `MARK_FONT` / `MARK_CAPS`.

## Hardware
- **Screws** (button heads; the hex keys below fit them): 4 x M3 x 8 **flanged** button head (ISO 7380-2, flange ~Ø6.9;
  tray posts into the panel's inserts: not in the Hantof kit, buy a small pack; or a plain M3 x 8 button head over an M3
  washer), 2 x M3 x 10 (from below, threaded into the tray), 4 x M2.5 x 8 (S3 onto its posts, self-tapping), the
  encoder's M7 nut and washer.
- **Light sensor (optional):** Adafruit VEML7700 (4162, flat), 2-4 x M2.5 x 5 (sensor onto the sled), 1 x M2.5 x 6 (sled,
  from outside the tray). Button heads: the M2.5 x 6 sits in a 1.8 mm counterbore under the sleeve, and a socket cap
  (~2.5 tall) would stand proud and jam the tray.
- **Wall cleat (optional):** 2 x M3 x 10 (case cleat into the tray), 2 x #8 / 4 mm countersunk wood screws or anchors.
- **Cables:** the panel's 16-pin ribbon (at least 15 cm, 20 cm comfortable, so the tray comes out still cabled) and its
  power leads; STEMMA QT: S3 → sensor 15 cm (its route up from the S3's bottom edge is 10-11 cm, so a 10 cm only just
  reaches) and sensor → encoder 15-20 cm, or one 20-30 cm S3 → encoder without the sensor; a data-capable USB-C cable and a
  5 V / 3 A USB-C supply.
- **Other:** 4 round black bumpers 12.7 x 3.8 mm (3M SJ5312 size; +4 for the plinth); 1-2 hook-and-loop ties ~12 mm wide.
- **Tools:** hex keys 1.5 mm (M2.5) and 2 mm (M3; its long arm reaches the ~34 mm down the post tubes); pliers or a small
  wrench for the M7 nut; a 2 mm (or 5/64") drill bit, turned by hand.

## Print settings
- **Shell:** Bambu PLA Wood profile, filament dried (~8 h at 50-55 °C) and flow-calibrated. 0.2 mm base layers with variable
  layer height (smooths the hood ramp and rim slopes), 4 walls on a 0.4 nozzle, elephant foot 0.15. Seam: rotate Z 225° (or
  135°) so the bottom-right corner faces the back, Seam position "Back", scarf seam; check in Preview. Outer brim 5 mm with
  a 0.1 mm gap; Z hop 0.6 mm. Plate washed with dish soap, then glue stick; bed 55-60 °C; door closed.
- **Tray** (the test plates were printed with these; keep them if the tray prints well): PETG, 0.4 nozzle, 0.24 mm layers, 4 walls, 4 top + 4 bottom layers, 15% gyroid, monotonic
  bottom surface, textured PEI, elephant foot 0.15, Z hop, dried PETG. The window part takes the translucent PETG: the
  swaps happen only in the first ~4 layers (it's 1 mm deep, in the back face on the bed).
- **Diffuser:** first layer as thick as the face (0.2 or 0.4), first layer 30 mm/s, monotonic bottom surface, elephant foot 0.
- **Collar** in translucent PETG: 100% infill. Small parts (key, sled): print beside a larger part.

## Finishing the shell
1. Deburr the knob hole, the USB-C opening and the two screw holes underneath. Light-sensor pinhole: it prints ~Ø1.9 with a
   slight sag at the top; twist the 2 mm bit through by hand from the outside, then break the edge with a larger bit turned
   between the fingers.
2. Lap the front flat on 220, then 400, paper taped to glass, in figure-eights. Deburr the edges.
3. Scrape the seam, sand along it with a flexible pad, and feather.
4. Scuff the outside evenly (grey Scotch-Brite or 400 wet), then Danish oil or wax. Mask the bore, the knob hole, the USB-C
   opening, the foot recesses and the two screw holes first. Lay oily rags flat to dry. Once the finish has cured, twist the
   2 mm bit through the sensor pinhole by hand to clear any oil or wax in it.
5. A shell printed before Nov 3 has round screw holes underneath: file each to about 3.4 x 4.2 mm, long along the case's
   depth (the tray needs ±0.4 mm of play front to back there).
6. Shells and trays from before Nov 4 go together, not with the new ones: the S3 sat 3.1 mm lower (its STEMMA QT plug
   pressed on the lower-right post), and the shell's USB-C and button openings moved up with it.

## Assembly
The panel goes in first; the encoder after it (its board hangs where the panel slides); the tray last.

1. **Shell:** bumpers into the four recesses underneath; collar into the knob hole (its crush ribs make it a firm push).
2. **Tray, on the bench, front up.** Plug the ribbon into the S3's IDC header, a STEMMA QT cable into its QT socket (to the
   sensor, or straight to the encoder) and the panel's power leads into its screw terminals **while the S3 is loose**: on its
   posts all three face the tray's back wall, and the QT socket (on the board's bottom edge, near the USB-C end) sits 2 mm
   over the lower-right post. Bend the QT cable straight back off the plug. Then the S3 onto its posts, 4 x M2.5 x 8.
   Fold the spare power cable in ~3.5 cm lengths and tie it; thread the tie through the tray's tie loop (above the ribbon) if the bundle wanders.
3. **Light sensor (optional), on the bench:** the VEML7700 chip up onto the sled, 2-4 x M2.5 x 5 down from the chip side.
   Plug in the cable from the S3 and the one that will go to the encoder. With the tray still front up, tilt the sled about
   10° (front down), put its two back tabs into the two hooks on the top louver band, swing the front up to the top wall,
   hold it there and drive one M2.5 x 6 from **outside** the tray's top wall (the counterbore beside the light hole).
4. **Panel:** snap the diffuser onto the panel. Shell face down on a towel; panel in from the back until the diffuser's flange
   seats on the rim.
5. **Encoder (flip the shell):** lay the shell top-down across two supports (books, blocks) with the knob hole between them
   and the case's depth level. Check the panel is still fully forward. From inside, drop the encoder into the collar's
   pocket, shaft first, NeoPixel toward the front, its board's edges square to the case's sides (by eye: the tray's rails
   pass either side of the board and allow ~3.5°). Gravity
   holds it while you thread the M7 nut and washer on from outside and snug it. Turn the shell back over **face down or onto
   its side, never onto its back** (the panel could slide out). Push the knob on until it stops on the shaft tip.
6. **Encoder cable:** plug the QT cable from the S3 (or the sensor) into either socket under the encoder's board **now**: the
   socket faces into the tray's space and can't be reached once the tray is in. Let the cable drop straight down from the
   plug, not along the board's edge: the tray's rails slide in just above it.
7. **Tray in:** ribbon to the panel's PI IN (left, seen from the front), clipped into the tray's ribbon hooks; power leads to
   the panel. Slide the tray in and push it fully forward. Its rails pass either side of the encoder's board; if the tray
   stops there, the board is turned: pull the tray back, take the knob off, loosen the M7 nut a turn, square the board,
   snug the nut and put the knob back. Drop the 4 x M3 x 8 flanged button heads down the post tubes (with plain button
   heads, drop an M3 washer down each tube first: it lies flat on the floor) and start all four **loosely**, a few turns
   each, so the tray can settle where the panel's inserts want it; then snug them (2 mm key, short arm: the heads bear on
   two narrow printed strips). Then the
   2 x M3 x 10 from below into the tray: the first time, drive each in slowly, back it out once, then drive it home and stop
   when the head seats (snug, not tight: the head bears on the walnut).
8. **Firmware:** the panel sits turned 180° in this case: set it up with **Upside down** (the control page's Set up a board,
   or `scripts/setup-board.js --rotate 180`), or `MATRIX_ROTATION 180` in `secrets.h` for a setup build. Plug in USB-C.

- **Flashing:** hold the Boot key in through the funnel on the back, plug in USB-C, upload, replug.
- **Placement:** on a shelf, keep ~1 cm behind the case: pushed flat against a wall the rim's 4 mm recess seals both louver
  bands. Or bolt the case cleat on: it stands 8 mm off the rim. Keep it out of direct sun (dark walnut PLA softens at
  ~55-60 °C).
- **After a week:** re-snug the encoder's nut once.
- **Service:** unplug USB-C; take out the 2 screws from below and the 4 in the post tubes; ease the tray out (S3 and sensor
  come with it, still cabled; unplug the encoder's cable once you can reach it). To get the panel out, flip the shell, take the
  encoder's nut off and lift the encoder out first.

## Wall mount (optional)
`bar-cleat-case.stl` + `bar-cleat-wall.stl`: a French cleat, both pieces 12 mm deep. The case cleat bolts to the tray's back
between the louver bands with 2 x M3 x 10 from the wall side, threaded into the tray's two bosses (the same bosses take two
M3s threaded in a few turns to pull the tray out). The wall cleat takes 2 x #8 / 4 mm countersunk screws (or anchors); its
face holds the tray's back, so the case hangs plumb, rim 8 mm off the wall, both louver bands open. To hang: lift ~12 mm
above the resting spot, push to the wall, drop onto the bevel.

## Heat-set inserts (later)
Every screw into the tray (the 2 from below and the 2 for the cleat) threads into a plain pilot. With a heat-set iron, print
`bar-drawer-tray-inserts.stl` (+ the same `bar-drawer-tray-window.stl`) instead of the tray: the same tray with Ø4.0 x 6
holes at those four screws. Press M3 x 5.7 inserts with a 4.6 mm OD into them from the side the screw comes in (underneath;
the back face). Nothing else changes.

## Watch for
- **Heat:** typical draw (1-3 W) is fine. Sustained full-white at daytime brightness can push the inside toward ~55 °C in a warm
  room; run the S3's chip-temperature log once, on the brightest screen, where the board will live.
- **Crush ribs:** each tray removal shaves them a little. If the tray ever feels loose, raise `CR_H` in `src/drawer.py`.
- **Light sensor:** it sees about 1.3% of the room's light through the Ø2 pinhole, and the firmware's lux end points are
  guesses: tune `DARK_LUX` / `BRIGHT_LUX` from the serial log ([firmware-s3 README](../../firmware-s3/README.md), "The light
  sensor"). Without the sensor, Auto brightness follows sunrise and sunset.

## Key geometry (P3; case frame: x right seen from the front, y back from the front edge, z up from the bottom)
- Outer 219 x 112.3 x 69 mm; walls 3.5; bore 212 x 105.3, corners R11.5; ZC (panel centre) z 56.15.
- Diffuser face y 12, its flange's back y 13.2 (the tray's front edge); panel back y 28.2, the tray's post feet y 27.9 (0.3 mm
  long on purpose: a short post would pull the panel off the diffuser; a long one leaves the tray edge just off the flange,
  so seated the tray sits 0.3 back and its bottom bosses are 0.3 forward in the model to land on the shell's holes).
  Tray back y 63-65, 4 mm inside the rim.
- Panel turned 180° (input on the left seen from the front); posts at its corner inserts x ±87.25, z ZC +29 / -31: Ø11
  posts, Ø8.6 tubes, a 3 mm flat floor with a Ø4.5 hole (±0.7 mm of float for the screw; the flange is the washer; the
  floor's first two layers are a slot and a square so it bridges cleanly). The
  panel can sit ~0.45 mm off centre in the bore and the PETG tray shrinks ~0.2-0.4 mm at each corner; the old countersunk
  cones had no float at all.
- Screws from below at x ±46, y 59.5 (shell holes ±0.4 long in y); cleat screws at x ±50, z ZC +25.4.
- Knob at x 0, y 41.9; light-sensor pinhole at x +55, y 42. Encoder board 25.4 square at z 103.0-104.6; tray rails at
  x ±13.15..14.75 (0.45 mm off its edges), reaching 0.75 mm down past the board's top face.
- S3 on the right, turned 180°: board edge x 102.85, bottom edge z ZC -24.7; USB-C at z ZC -16.45, y 40.9; status LED at
  (90.7, z 72.5), Boot at (88.3, z 60.0).

Renders: [screws and encoder rails](img/fix-bottom-screws.png), [sensor sled](img/fix-sensor-sled.png),
[back face](img/fix-back-unchanged.png), [test plate](img/test-plate.png), [post floor layers](img/post-floor.png).

## CAD sources (`src/`)
Parametric Python (manifold3d + trimesh); every STL is generated from these.

| Script | Makes |
|---|---|
| `drawer.py` | The v5 shell and tray (+ its window part), the collar, the sensor sled and the test plate; `FASTEN=insert` for heat-set inserts |
| `cleat.py` | The French cleat (case and wall) |
| `check_v5.py` | Fit checks against the model: screws at full float and their engagement, posts, encoder rails (slide-in, turning stop), sensor sled (seat, swing-in), louver area, status window. `BASE=<old tray.stl>` also compares the back face |
| `panel.py` | Panel profiles (`PANEL=p3` default, `PANEL=p25`): outline, inserts, headers. Everything panel-sized derives from it |
| `case.py`, `case2.py`, `plate3.py`, `sensor.py` | Shared geometry and helpers (the v4 shell and plate live on here); `case2.py` also writes the Boot key |
| `collar.py`, `knob.py`, `diffuser.py`, `plinth.py` | Collar shape (v5's is written by `drawer.py`), knob, diffuser two-colour sets, plinth |
| `marks.py` | Underside markings: label recesses, and optional debossed lettering sized to the nozzle (`MARK_TEXT=1`, `MARK_FONT`, `MARK_CAPS`, `MARK_MODEL`); `preview`, `check` (every panel), `coupon` |
| `packcap.py` | Shipping caps and the 128's middle ring for a stock carton (`PACK=p3x2`, `POUCH_T`, `PACK_BOX`); see Other panels, Shipping caps |
| `layerscan.py` | Slices a print-oriented STL in 0.2 mm layers and reports pieces and path length per layer (the banding check) |
| `grille_guide.py`, `check_corners.py` | Archived tools: sensor grille drill guide (older shells with a blind pocket), insert check frame |
| `render_site.py` | Pictures for the product page, not build drawings: the P3 V6 and the 128 in the six PLA Matte shell colours on flat backgrounds, with a glossy dark face, square pixels and the rubber feet; one or several boards a shot (`python3 render_site.py <out dir> [shot ...] [--small]`; needs pyrender on EGL, like the other `render_*.py`). Its screens are `../site-screens/*.png`, from `node scripts/site-screens.js` at the repo root |

```bash
cd hardware/bar-sleeve-case/src
pip install -r ../requirements.txt
python3 drawer.py ../stl/v5-drawer && python3 cleat.py ../stl/v5-drawer
PANEL=p25 python3 drawer.py ../stl/v5-drawer-p25 && PANEL=p25 python3 cleat.py ../stl/v5-drawer-p25
python3 case2.py ../stl          # Boot key (the v4 shells go to ../stl/archive/v4)
python3 knob.py ../stl
python3 diffuser.py ../stl/      # two-colour sets; <file>.stl [face] = one piece
python3 plinth.py ../stl 8
python3 check_v5.py              # PANEL=p25 for the P2.5
```

## Other panels
- **P2.5** (Waveshare RGB-Matrix-P2.5-64x32, 160 x 80): `stl/v5-drawer-p25/`, built with `PANEL=p25`; the same parts, test
  plate and steps. Shell 187 x 96.3 x 69. The tray bolts to three corner inserts (x ±62.5, z ±32.25, confirmed Oct 31; no
  centre one) and takes the same pair of screws from below (x ±46). The light sensor sits at x 40. Print its diffuser on the
  0.2 nozzle with a 0.14 first layer (the 0.14 face stays one layer; on a 0.4 nozzle its single-bead ribs printed wavy). Its
  panel thickness (14.5) is assumed, not measured.
- **128 x 32 from two P2.5 panels** (347 x 96.3 x 69): [P25-128-BUILD.md](P25-128-BUILD.md), `src/bar128.py`,
  `stl/p25-128x32/`. Shell split left/right at the panel joint (both halves on one plate), a diffuser and a tray per panel,
  splice plates across the joint. Never printed, and superseded by the `p25x2` set in the next entry.
- **128 x 32 from two P3 panels** (414 x 115.3 x 69, 5 mm wall): [P3-128-BUILD.md](P3-128-BUILD.md), `src/p3x2.py`,
  `stl/p3-128x32/`. Shell split left/right at the panel joint and glued together over two flat PLA joint plates in
  rebates inside the top and bottom walls (the Nov 6 loose tenons didn't hold the finished bar against a twist); a tray
  and a diffuser per panel (each diffuser half with its own wall at the seam), splice plates across the joint with hex
  standoffs the inner tray posts bolt to, one long wall cleat. `stl/p25x2-128x32/` is the same set round two P2.5
  panels (`WIDE=p25x2`), superseding the tongue-and-groove bar above; that pair was printed once (Nov 7) with the earlier
  joint.
- **P4** (256 x 128): the case (281 mm) and diffuser exceed the X2D's 256 mm bed, so it's built in split parts (shell top/bottom, tray and diffuser left/right): [P4-BUILD.md](P4-BUILD.md), `src/p4.py`, `stl/p4/`.
- **P5** (320 x 160; first pass, nothing printed, panel not in hand): the P4's parts with the shell split left/right (347 x 187 x 78.5, 4.5 mm wall, 3 mm diffuser grid, glued plates in the top and bottom walls) and the knob on the right end wall: [P5-BUILD.md](P5-BUILD.md), `src/p5.py`, `stl/p5/`.
- **V6 (first built Nov 21-24; the Nov 25 rework not printed yet: flush countersunk skin screws into inserts, screw lands and pads, a frame and a stop at the USB-C port, slimmer S3 post tips):** the P4 case rebuilt as a rigid PETG chassis with the walnut screwed on from outside in two halves, a drawn line between them: `src/v6.py`, renders `img/v6-*.png`, reasons in [DESIGN-HISTORY.md](DESIGN-HISTORY.md) (Nov 15). Print set: `stl/p4-v6/` (`python3 v6.py ../stl/p4-v6`), every part named `p4-v6-<part>[-side]-<colour>`.
- **P3 V6 (draft 3, Nov 27; not printed):** the P4 V6's chassis on the P3, keeping the one-piece walnut sleeve: it slides on over the chassis, a hidden rebate and a lip round the back plate make its back edge rest on PETG and set its depth, two black flat heads from below. The knob is V5's (30 mm, on V5's collar, both PLA Matte: see Fixed decisions; at V5 double-wide's right-hand spot) and goes together in V5's order: panel into the sleeve, then the encoder up into its collar, then the chassis; ledges on the chassis's encoder rails, 0.2 under the board, take knob presses. `src/v6p3.py`, renders `img/p3-v6-*.png`, print set `stl/p3-v6/` (`python3 v6p3.py ../stl/p3-v6`). Nov 27: two label recesses underneath (marks.py); cleats to the P4 V6's design (60 deg bevel, a stop outside each end of the case cleat, pockets; the wall cleat 171 long with three screws; self-drilling or molly anchors in drywall) with a channel for the USB-C cable in the wall cleat's wall face (right-angle plug; lay the cable in before the cleat goes on the wall). V5's cleats do not fit these.
- **128 P3 V6 (draft 8, Nov 27; chassis halves printed Nov 29, the rest not; chassis B to reprint, Dec 10):** two P3 V6s joined at the panel seam. Two walnut halves (4 mm wall, 412 x 113.3 x 69) butted with a 0.5 x 45 deg V each side and made one sleeve by two PLA seam keys epoxied across the seam inside the top and bottom walls (slow two-part epoxy, glued up on the joined chassis; the seam faces stay dry). One round countersink from below locates the sleeve (half B's inner one); the other three are slots. The two label recesses (marks.py) are one per half, flanking the seam 12 mm either side on one row centred front to back: the regulatory label under half B, the setup sticker under half A; they lie over the bottom seam key, with 2.2 mm of walnut left between. The bumpers are at x +/-127 (the V5 pair's: +/-180), so the one-piece desk plinth reaches all four. Two chassis halves (B: the single P3 V6's, with the S3 and controls; A: plain), **both panels the normal way up** (since Dec 10: the S3 feeds panel B's data-in behind it, a short ribbon crosses the seam to A, and the firmware is not set Upside down; chassis B printed before then has its posts 180° off: reprint it and the splice plates. Before printing it, hold the S3 9.3 mm over panel B's back with the ribbon plugged into B's data-in, which now sits under the board: the plug must clear the board (8 mm assumed: 1.35 left) and the ribbon must fold out past the board's top or bottom edge. Route the S3's STEMMA QT wires outboard of the lower right standoff), joined as the P4 V6's are: A's solid tongues inside B's walls (four screws) and two knuckles on the back plates (blocks on A under bridges in B, one screw each from the back, flush); every screw a black M3 x 10 flat head into an insert. The halves are drawn 0.3 apart and B's notches run 0.8 past the blocks' tips (`KN_END`; 0.2 until Nov 29: the first print's halves sat about 1 mm apart, wider at the back than at the front, held off at the blocks; with a chassis B printed before then, cut up to 0.5 off each block's tip on A instead). Cleats to the P4 V6's design: a 60 deg bevel (17 mm of lift to unhook), pockets in the wall cleat, and a stop between the two case cleats' inner ends so the bar cannot slide along it. The wall cleat is 300 mm long (its STL lies at 45 deg: it prints on the bed's diagonal), with wall screws at +/-135 and the centre; use self-drilling or molly anchors in drywall. The USB-C cable (right-angle plug) runs behind the bar and along a channel in the wall cleat's wall face, down through one of four slots in its floor: lay it in before the cleat goes on the wall. The V5 pair's cleats do not fit these. Split diffuser halves with a full grid wall on each side of the seam: print them from this set (the V5 pair's meet the 45 deg rim). Three-part halves as an option (Nov 29, white 0.08 since Dec 3; not printed; `p3x2-v6-diffuser3-*`): translucent gray 0.2 in front, white 0.08, grid 1.4 (tips at 1.68), as the P3 V6's three-part diffuser, sliced with a height-range modifier (0.20-0.28 at 0.08), ironing optional; two strips in `coupons/` compare them with the two-colour halves on a lit panel. Seam coupon in `stl/p3x2-v6/coupons/`. `src/v6p3x2.py` (its docstring has the glue-up), renders `img/p3x2-v6-*.png`, print set `stl/p3x2-v6/` (`python3 v6p3x2.py ../stl/p3x2-v6`). **Diffuser fit (Dec 11; not printed): print the strips before any halves.** The halves were built 0.45% large (a figure from another filament) with two bumps on each outer end; they are now built 0.21% large (the shrink measured on the P4's black PETG), with no end bumps and the end skirts 0.4 clear, as the P4's. `coupons/coupon-p3x2-v6-diffuser-shrink-black.stl` is the bottom 22 mm of half A, built 202.12 long: it should measure 201.7 along its cut edge (the other edge is short by the flange's corner radius), and if it measures m, rebuild with `V6P3X2_DIFF_SHRINK` = 1 - m / 202.12. `coupons/coupon-p3x2-v6-diffuser-size-{0..3}-*.stl` are slices of half A with the opening between the top and bottom skirts 0, 0.1, 0.2 and 0.3 mm smaller (0 to 3 notches): press each onto a panel across its height and rebuild with `V6P3X2_SKIRT_TIGHT` set to the one that goes on tight and stays (the P4's was 0.3). Print them in the filament the grids will be printed in (the silver PETG is not measured). Any halves printed before this are about 0.5 mm long and loose if their filament shrank as the P4's did: one should measure 201.7 x 104.7.
- **128 P3 V6, 5 mm sleeve wall (trial, Dec 1; not printed):** the owner found the printed 4 mm sleeve halves too flexible off the chassis. `V6P3X2_WALL=5.0 python3 v6p3x2.py <out>` grows the wall outward (414 x 115.3 x 69, each half 207 wide; about 2x a 4 mm wall's bending stiffness, 27% more filament: 154 and 149 cm3). **Print the two sleeve halves and chassis B** from `stl/p3x2-v6-wall5/`; chassis A, the collar, knob, seam keys, diffusers and cleats are `stl/p3x2-v6/`'s, and CI checks they come out byte for byte. The collar sits on the face as on the 4 mm sleeve, so it, the encoder hung from it and the knob are 1 mm higher against the chassis: **chassis B's encoder rails and ledges are 1 mm higher, and its top wall has the V5 pair's 1.2 mm pocket over the encoder board** (p3x2.py: the same 5 mm wall put the board 0.05 into the tray's wall), run on to the front edge as the slot is, because the board's sides pass under it as the chassis slides in; 1.3 of wall is left over the board. Kept: the knob and sensor holes at x 161 / 121; the four countersinks underneath 1 mm deeper, so the same M3 x 10s reach as far; the relief behind the S3's buttons as deep from the bore (1.8 of wall left; 0.8 on the 4 mm sleeve); the light sensor's printed pinhole grows with the wall, Ø2.5 drawn (2.6 printed; 2.1 on the 4 mm sleeve), so its view cone stays about 55 deg (owner: slightly bigger; ream with a 2.5 mm bit). 3.5 mm is left at the back rebate (2.5). **Desk plinth: the existing `stl/plinth/p3x2-v6-plinth-12deg-black.stl` fits as it is** (`V6P3X2_WALL=5.0 PLINTH=p3x2 python3 plinth_v6.py <out> 12 <frames>` passes and writes the same file). **Shipping caps and ring: rebuilt** (`p3x2-wall5-*`, for a 1/8 in and a 1 mm pouch; `V6P3X2_WALL=5.0 PACK=p3x2 python3 packcap.py <out> <frames>`). Not built with it: the tint-sheet option. Not known until printed: whether a plug's body still seats through the 1 mm deeper USB-C opening, whether the light sensor reads as it did through the bigger, deeper pinhole, how the pocket's 1.3 mm roof feels under a knob press (the ledges take the press, as before).
- **128 P3 V7 (Dec 12; not printed, nothing measured; print the coupons and the strips first):** the 128 P3 V6 with no chassis. The 5 mm sleeve is the structure and its own 45 deg rim is the front stop; the stack (acrylic, diffuser halves, the spliced panel pair) floats in the bore, and two PETG doors close the back and push it forward onto the rim through springs over the standoffs (twelve drawn). Each door's top edge hooks into an undercut groove inside the top wall (a 1.7 tongue; only its 45 deg faces bear, so the springs' push draws the top wall down onto the door), and its bottom is screwed from below. The S3 rides on a carrier on panel B at V6's place, so panels, S3, ribbons, power and encoder are one module, wired and lit on the bench before it goes in. This departs from the fixed decision that nothing latches at the top (the doors hook inside the wall; nothing shows). Why, what was tried and the risks: [DESIGN-HISTORY.md](DESIGN-HISTORY.md), "128 P3 V7". `src/v7p3x2.py` (its docstring has the parts and orientations; it builds the 5 mm V6 base fresh in a temporary folder and draws V7 from it), renders `img/p3x2-v7-*.png` (`render_v7p3x2.py`), print set `stl/p3x2-v7/` (`python3 v7p3x2.py ../stl/p3x2-v7`); CI builds it, runs its 66 check rows and meshcheck, and compares the set.
  - **Print the sleeve first, measure its bore, then the rest.** The parts fitted to the bore's ends follow its measured length, `V7_BORE_L` (404 drawn): the diffuser halves' flanges (0.3 clear each end), the carrier's and end plate A's bumpers (0.2 clear) and the carrier's USB-C frame (0.6 off the end wall). Rebuild with `V7_BORE_L=<measured> python3 v7p3x2.py <out>` and print those from it; the sleeve, doors and the rest do not change. A printed bore is expected to come out short; a value over 404 puts the bumpers past the drawn sleeve and the build's overlap rows fail (they say so).
  - **Print** (`stl/p3x2-v7/`): sleeve halves `p3x2-v7-sleeve-{A,B}-walnut.stl`, PLA Matte, back down, no supports (414 x 115.3 x 72.3 when glued, as the V6 5 mm trial with the 3.2 sheet; 165 and 160 cm3); seam keys `-seam-key-{top,bottom}-pla.stl`, PLA, flat (the top one ends at y 61.3, short of the groove); doors `-door-A-black.stl` (226.8 wide, 78 cm3) and `-door-B-black.stl` (178.8, 61 cm3) with `-door-B-window-translucent.stl` as a second part of door B's object, PETG, outer face down (settings below); `-s3-carrier-black.stl`, PETG, back down (20 cm3; see the carrier below); `-end-plate-A-black.stl`, PETG, front down; `-encoder-collar-pla.stl`, the sleeve's filament, flange top down; diffuser halves `-diffuser-{A,B}-white.stl` + `-black.stl`, one object of two parts per half, face down (PR #619's halves: built 0.21% large, no end bumps, end skirts 0.4 clear); reused from the 128 P3 V6 by name: `-splice-plates-black`, `-knob-pla`, `-boot-key`, `-cleat-case-black-x2`, `-cleat-wall-black`. Not checked against V7's back (the doors' face is 0.2 further in than the chassis's was): the cleats, the desk plinth and the shipping caps.
  - **Doors, outer face down.** The hook's tongue starts as a single line on the bed, 0.4 to 0.5 wide, 1.6 mm from the plate's own first layer, and its 45 deg bearing face grows from that line over the next four layers: it is the face the springs' whole push hangs on. Set elephant-foot compensation to 0 for the doors (the 0.15 used for PETG elsewhere on this sheet would thin the line to about 0.1, and a slicer may drop it), or check the first layer in Preview shows the line along the whole top edge. A brim on that edge is fine if it is trimmed clean off the tongue. Print the door slice first and look for: the line present end to end, the 45 deg face clean, the tongue standing 1.7 above the plate's inner face. If it prints ragged, the fallback is a 0.8 upright on the bed instead of 0.4, at the cost of 0.4 of the 3.0 of wall over the groove.
  - **Carrier, back down.** Its two tabs (1.6 thick, under panel B's outer standoffs) are 14.7 mm bridges about 30 mm up, and their underside is the standoffs' clamp face and the springs' seat: put supports under the two tabs, or measure them after printing (1.6 thick and flat; a sagged tab moves those two standoffs back and eats the stop's travel, 0.45 left on a thick stack). The gusset's back over the port's window is a 2.2 mm ledge 15.8 long, held along one side for most of its length; its last 2.8 mm runs past that support, so the far corner is about 3.5 from anything under it. It prints as a short overhang; support it if it droops.
  - **Coupons first** (`stl/p3x2-v7/coupons/`): `coupon-p3x2-v7-top-wall-{A,B}-walnut.stl`, both halves' top wall 40 mm either side of the seam (the groove, the key's rebate, the rim), back down: each stands 72.3 tall on a 40 x 6.5 footprint, so give it a brim; with `coupon-p3x2-v7-top-key-pla.stl` (the top key cut to 56). `coupon-p3x2-v7-door-slice-black.stl`, door A's left end (its tongue, rim, two lands with stop pedestals, a block with its insert pocket), outer face down with the door settings above: hook it into the top-wall coupon, and try two springs on two standoffs against it on a kitchen scale. And the diffuser strips from `stl/p3x2-v6/coupons/` (the "Diffuser fit" note in the 128 P3 V6 entry above) before any halves. Not made yet: a collar fit set in PLA Matte, a rim coupon.
  - **Buy:** springs, SPEC / Associated Spring Raymond **D21570** (Zoro item G301814945; the listing shows both 5 and 10 to a pack and may ask for a minimum number of packs, so check the cart; any seller of D21570 will do): 302 stainless, 8.63 mm OD, 7.37 mm ID, 0.63 mm wire, 37.0 mm free, 0.31 N/mm, ends squared and not ground, solid about 10.2 (the cautious figure: one listing says 7.24, and the 55 mm sibling D21580 is listed at 9.78). Twelve is the most that fit (one per standoff); eight may be what is used (see the force below). Shut they are 32.55 long: 4.45 mm of squeeze, about 1.38 N each, 16.6 N over twelve, 11.0 N over eight; at the stop 30.8, well clear of solid. The part number and figures are from the seller's listing: no spring has been bought or measured. Where the panel's back is not flat under a spring (the model's insert boss is an assumed 8.5 across, against the spring's 8.63), a 9 to 10 mm washer under the standoff gives it a seat. Also: 6 x M3 x 10 black flat heads (from below); 6 x M3 heat-set inserts, D5 x L4 (the doors' blocks); 4 x M3 heat-set inserts in the doors' cleat bosses and 4 x M3 x 10 for the two case cleats, as the 128 P3 V6's; 4 x M2.5 x 8 (the S3 onto the carrier's posts, from the panel side); the 12 M3 x 30 male-female standoffs and the splice plates as the 128 P3 V6. Cables: S3 to panel B data-in, 2x8 IDC female both ends, 15 cm (try 10; about 11 cm folded, the plug sits under the board); panel B data-out to panel A, 2x8 IDC, 10 cm; power to both panels, VH4 to M3 forks, the panels' own leads (about 50 cm each) for the first build (10 and 29 cm needed); S3 to encoder, STEMMA QT (JST SH 4-pin), 200 mm, so both ends are plugged on the bench and the encoder trails out of the back as the module goes in. Gone against the V6 128: both chassis halves, their joint screws and inserts, the twelve back screws and washers, the light sensor and its sled.
  - **Build order:** (1) sleeve halves glued over the keys; the collar into the knob hole. (2) The module on the bench: the S3 onto its carrier (cables plugged in first); standoffs into the panels, the carrier's tabs under panel B's outer pair (the S3 end: right-hand seen from the front, on the left as you work from behind) and end plate A under panel A's outer pair at the other end; splice plates; diffuser halves; both ribbons, the power leads, the encoder on its cable. (3) Bench test: USB-C in; the identify screen, a white screen (the firmware's power limit is off by default: two P3s at full white can ask about 5 A from a 3 A supply), the knob, WiFi setup. Nothing is unplugged afterwards. (4) Sleeve face down on something soft; the acrylic in, clean, lowered on a tape tab (0.4 mm a side); then the module, lowered by its standoffs, the encoder trailing out of the back. (5) The encoder up into its collar, nut on; tie the spare cable above the S3. (6) A spring over each standoff in use. (7) Door B: tilt it about 16 deg, bring its top edge in low and forward of the lip, slide it up the groove's slope, swing it shut against the springs, two screws. Door A the same, over B's edge, four screws. (8) Cleat or plinth (neither is checked against V7 yet). To open it: face down first (with the doors off the stack falls out of the back); six screws, doors off, springs off; knob, nut and encoder out before the panels.
  - **Measure first** (each is assumed in the model): the encoder's body (the collar's square pocket is drawn for 12.4 x 13.4); a standoff's end round its threaded hole (the stop pedestal bears on a ring 0.1 to 0.35 wide there); the panel's back round an insert (where each spring's front end stands); **where the carrier's foot lands**: panel B's back, 49 to 55 mm in from its outer end (the end by the S3, on the left seen from behind) and 17 to 25 mm above its bottom edge. The model has no surface there (the panel's inner ribs are not drawn), and the foot is what takes the push of a USB-C plug going in: look at a real panel's back at that spot before printing the carrier. The ribbon plug's height under the S3 (8.0 assumed: 9.60 between the panel's back and the S3's board, 1.60 left); a printed sleeve's bore, length and height (the length sets `V7_BORE_L`; 404 less 0.3% shrink is under the 403.2 sheet); a printed door's height against the printed bore's (PETG against PLA over 105 mm; by a probe of the model, a door up to 0.2 tall still bears on the hook's 45 deg faces, 0.2 to 0.3 tall bears on the uprights and gets no draw-down, over 0.3 jams on the groove's roof; a door short by s sits s forward with 0.8 - s of bearing face); the acrylic's thickness (it also sets how deep the USB-C port sits in its slot); an existing diffuser half (201.7 x 104.7 if it is the newer size).
  - Not known until printed and built: whether the long walls bulge at the seam under the springs (the main risk; the owner's no-print test with the 4 mm halves comes first); how much push stops the bleed; whether the rim keeps the acrylic under the springs' standing push: twelve D21570 give 16.6 N (21.4 N on a stack 1.3 thicker), about 16% more than drawn and inside the 12 to 25 N in which, with the walls untied, the rim's 1.1 mm overlap is used up at mid-span (the V5 pair's diffuser went through at about 14 N); whether the hooked doors tie the walls enough to change that is unproven. The number of springs is the adjustment: eight (leaving off the two mid-panel standoffs on each panel, whose seat is also unmeasured) give 11.0 N, near the estimated need of about 10 N. For the no-print test use about 1.7 kg on the panel backs for twelve springs, 2.2 kg for the worst stack, 1.1 kg for eight. Also: the groove's surface on a back-down print, the springs' seat, and the USB-C plug on a floating stack.
- **P3 grid rib 0.7 (Dec 4; not printed):** every P3 V6 diffuser (64 and 128) now has 0.7 ribs, was 0.6. At 0.6 the slicer laid each rib as one wide bead, broken at every crossing (uneven ribs, some cell corners round); 0.7 is two lines at the 0.4 nozzle's default width, so each cell prints as its own square loop with no slicer modifier. Cells are 2.3 (were 2.4). Check in Preview that a grid layer shows a closed loop in every cell. Don't set a narrower line width on the grid part instead: it applies to the skirt and snap bumps too, and the diffuser stops gripping the panel. V5's diffuser files (`stl/bar-diffuser-*`) stay 0.6. DESIGN-HISTORY.md has the detail.
- **Three-part diffuser for the P3 V6 (trial, Dec 3; not printed, not seen lit):** one 0.2 layer of translucent gray in front, one 0.08 layer of white behind it (the 0.4 nozzle's smallest), then the plain black grid, 1.4 (seven 0.2 layers), with no colour in the cells. `stl/p3-v6-diffuser3/`: `p3-v6-diffuser3-{gray,white,black}.stl`, one object of three parts, face down. Slice with a 0.2 first layer, a height-range modifier at 0.20-0.28 with 0.08 layers, 0.2 above; iron the white, and raise its flow if lines gap (a 0.12 white on the P4 coupon gapped until ironed). Tips at 1.68, 0.02 short of the two-colour diffuser's 1.70: riding on the panel, its face sits 0.02 further back from the rim (0.17) and its flange 0.02 nearer the chassis; v6p3.check() passes with it so. Fits the standard sleeve and the tint sleeve. `python3 diffuser.py --three ../stl/p3-v6-diffuser3`. Printed Dec 3 without ironing: the owner found it worked well.
- **Gray-only diffuser halves for the 128 P3 V6, and a silver grid (trial, Dec 10; not printed, not seen lit):** two diffusers for the owner to compare under the smoke acrylic sheet, both with the grid in a plain metallic silver PETG in place of black (reflective walls; opaque "solid" silver, not silk or glitter, which pass light). **(1) The two-colour halves as they are** (`stl/p3x2-v6/p3x2-v6-diffuser-{A,B}-white.stl` + `-black.stl`): 0.2 white, the part named black printed in silver. **(2) Gray-only halves** (`p3x2-v6-diffuser-gray2-{A,B}-gray.stl` + `-grid.stl`, one object of two parts per half, face down): the face is two 0.2 layers of translucent gray (0.4), no white; the grid is 1.3, so the stack is the two-colour 1.70 and the outside is the same part: it fits the standard and tint sleeves and the chassis unchanged (`P3X2_GRAY2_FACE`, `P3X2_GRAY2_GRID` in `p3x2.py`; the grid follows `GRID_H`). 0.4 nozzle, 0.2 layers, first layer 30 mm/s, monotonic bottom, elephant foot 0; one filament change, after layer 2. Built by `python3 v6p3x2.py ../stl/p3x2-v6`. Not known until lit: whether the LEDs show through gray with no white behind it (a gray face alone read "raw" on Nov 11, and more gray blurred the letters on Nov 27; the silver walls and the sheet in front are what is new), whether 0.7 mm of silver passes light into the next cell (hold a phone light behind a 0.7 mm chip first), and whether the skirts, fitted in black PETG, grip the same in another PETG. Why: [DESIGN-HISTORY.md](DESIGN-HISTORY.md), "Silver grid and gray-only halves".
- **No-white diffuser for the P3 V6 (trial, Dec 2; not printed, not seen lit):** translucent gray only. Layer 1 (0.2) is all gray; layers 2-3 (0.4) are gray squares filling every cell inside the black grid; from layer 4 the black grid runs on alone, with the frame, flange and skirt as usual. Same outline and stack as the two-colour diffuser (face to grid tips 1.7), so it snaps on the panel and fits the standard P3 V6 sleeve and chassis unchanged. `stl/p3-v6-gray/`: `p3-v6-diffuser-gray-translucent.stl` + `p3-v6-diffuser-gray-grid-black.stl`, one object of two parts, face down; 0.4 nozzle, 0.2 first layer and 0.2 layers (at least through 0.6, so the fill is two whole layers), a prime tower (layers 2-3 change filament). `python3 diffuser.py --gray ../stl/p3-v6-gray`. Not known until lit: how square the pixels read with no white to scatter, how much the grid shows through 0.2 of gray when off, and the brightness lost to 0.6 of gray in each cell.
- **128 P4 V6 (draft 1, Dec 4; not printed):** two P4 panels as one 128 x 32 bar, 539.8 x 155.8 x 73 at a 5 mm wall; a one-off for the owner, wall first. `python3 v6p4x2.py ../stl/p4x2-v6`, and again with `V6P4X2_KNOB=0` for the two parts of the no-knob version; the file's header says how it is built, and CI runs both. The P4 V6 (`v6.py`) round panel.py's `p4x2` profile: the walnut in four quarters, glued in pairs over a seam key at the centre as the 128 P3's halves are; the chassis in three pieces; the diffuser in three; the knob at the right end, or none; the S3 inboard, with a panel-mount USB-C extension's jack over a pocket in the back (the jack's size is assumed: measure it and set `V6P4X2_JACK`). Print the coupons first (`stl/p4x2-v6/coupons/`: the centre joint, the USB pocket). Renders: `img/p4x2-v6-*.png`. Why: [DESIGN-HISTORY.md](DESIGN-HISTORY.md), "128 P4 V6".
- **128 P5 V6 (draft 1, Dec 5; not printed, panels not in hand):** two Waveshare P5 panels as one 128 x 32 bar, 668 x 188 x 77 at a 5 mm wall; a one-off for the owner. `python3 v6p5x2.py ../stl/p5x2-v6`, and again with `V6P5X2_KNOB=0`; CI runs both. The 128 P4 V6 on panel.py's `p5x2` profile, with two changes. The walnut is two planks and two U end caps, no glue: each plank end has a tongue in a pocket under the cap's return, the caps slide on along the bar and take two flat heads each in the end walls, and the top shows no screw (halves and quarters of this bar do not fit the bed). Print the planks last: measure the gap between the caps' ends as built and set `V6P5X2_PLANK_DX` (the file's header), so the lines come out 0.7. The knob is on the right end wall, 40 mm under the top: the V6 top knob turned. Every panel number is from Waveshare's photos (+/-1 mm), and the panels' FM6127 driver is not in the matrix library's list: try one panel first. Coupons: `stl/p5x2-v6/coupons/` (a line, the knob end, the USB pocket). Renders: `img/p5x2-v6-*.png`. Why: [DESIGN-HISTORY.md](DESIGN-HISTORY.md), "128 P5 V6".
- **Tint sheet for the P3 V6 and the 128 P3 V6 (optional; Nov 28; nothing printed, no sheet bought, not seen on a lit board):** a clear smoke acrylic sheet in front of the white diffuser, behind the rim, to darken the face when the board is off. Set `TINT_T` to the sheet's thickness **as measured** (cast acrylic sold as 1/16 in is about 1.6 mm and varies by a few tenths; 1/8 in works too) and build as usual: `TINT_T=1.6 python3 v6p3.py <outdir>`, `TINT_T=1.6 python3 v6p3x2.py <outdir>`. Without `TINT_T` every build is unchanged. **Only the sleeve changes:** the rim keeps the 12 / 3 mm hood in front of the sheet, everything behind it moves back and the case is deeper by the sheet plus 0.1 (70.7 for 1.6 mm, 72.3 for 3.2 mm); the rim reaches 1.5 mm in (1.2 without). The chassis, diffuser, cleats and the rest are the standard set's. Sleeves for a 1.6 mm sheet: `stl/p3-v6-tint/`, `stl/p3x2-v6-tint/`: measure the sheet before printing one. The sheet is the bore's outline 0.4 mm smaller a side, edges cut straight through (no bevel), corners rounded: **211.2 x 104.5 mm, corners R 11.1** for the single P3, **403.2 x 104.5 mm, R 11.1** for the 128 (one piece across both panels), cut to +/-0.2. Cut file, drawing for a quote and a printable stand-in: `tint/` (`TINT_T=1.6 python3 tint_sheet.py ../tint`, with `PANEL=p3x2` for the 128). Assembly: film off, the sheet into the sleeve from the back first (hood down), then the panel as usual. Nothing clamps it: it lies on the rim's seat with 0.25 mm of play in front of the diffuser. **Grid depth** is a setting of its own, with or without the sheet: `GRID_H=1.2` (default 1.5) builds the diffuser with a shorter grid, the LEDs that much nearer the face, and the panel, chassis and case depth follow (the chassis is then not the standard set's: print that build's). 1.2 is the owner's first try (Nov 28), not seen lit: `stl/p3-v6-grid12/` has that diffuser alone; snap it on the bare panel and compare it with the 1.5 one before printing anything else. Face 0.2 + grid 1.2 is seven whole 0.2 layers. Section: `img/p3-v6-tint-section.png` (`render_tint.py`). Not known until tried: whether it ticks when the case is tapped, how the gloss looks under the hood, how much brighter the board has to run, dust between sheet and diffuser. The P4 V6 (`v6.py`) has no such option yet.
- **V6 desk plinth (draft 5, Nov 27; not printed):** optional, black. On a desk the 12 mm hood hides the top LED row from a sightline about 21 deg below level; the plinth tilts the case back 12 deg (clear to about 33). The case keeps its bumpers: they drop into four sockets on short bosses, so it rides on its own rubber 1.0 above the bosses with a 3.0 reveal over the deck. A lip behind the sleeve's back edge (6 mm up, below the louvers) catches the case if it is pushed over backwards, and slopes to the desk 15 mm behind it, over the plinth's rear bumpers; raked front, toe-kick, chamfers; four SJ5312 recesses underneath. One for the P3 V6 (189 x 73 x 16.5) and one for the 128 P3 V6 (274 x 73 x 16.5, one piece under the middle, on the bed's diagonal). **Measure a fitted bumper first** (`FOOT_OD`, `FOOT_H`: 12.7 x 3.6 assumed; the socket depth follows) and print one socket corner before the whole part. The lip, the 128's plinth and the stability figures have only the model's checks behind them (an independent review of the lip-less draft found it tipped at under 1 N at the top). `src/plinth_v6.py` (`python3 plinth_v6.py ../stl/plinth`, then `PLINTH=p3x2 python3 plinth_v6.py ../stl/plinth 12 ../stl/p3x2-v6/frames`), `stl/plinth/`, renders `img/p3-v6-6-plinth.png`, `img/p3x2-v6-9-plinth.png` (not made by a script in the repo).
- **Shipping caps (draft 1, Nov 29; not printed, not drop-tested):** two printed end caps hold a boxed board in the middle of a stock carton: 12 x 8 x 6 in for the P3 V6, 20 x 8 x 6 in for the 128 (8 in, not 6: the knob stands 15.3 above the top). The board goes into two foam pouches first (9 or 10 x 12 in, one over each end, overlapping in the middle), so nothing printed touches the shell. A cap is a 0.84 mm tube round the board's last 25 mm with a flared mouth, bars the board's end rests on (36.6 mm off the box's end; the 128: 42.2), and eight angled fins out to the box's walls; every face is vertical or 45 deg, so no supports. One cap fits both ends (print two). The 128 adds a ring round the middle for the glued seam; slide it on from the left end, before the caps. PETG, two walls, no infill, a brim; about 58 g a cap (64 for the 128's), 18 g the ring. The socket's fit depends on the pouch: `POUCH_T` (3.2, a 1/8 in pouch; the `pouch1` files are for 1 mm ones). Ship the cleats and the plinth loose: the caps are drawn for the bare board. `src/packcap.py` (`python3 packcap.py ../stl/pack`, then `PACK=p3x2 python3 packcap.py ../stl/pack ../stl/p3x2-v6/frames`; `PACK_BOX=LxHxD` for another carton), `stl/pack/`, drawings `img/p3-v6-pack-caps.png`, `img/p3x2-v6-pack-caps.png`. Its checks cover the fit in the model only; how the fins take a drop is not known.

## Archive
`stl/archive/v4/`: the v4 build ([ARCHIVE-v4.md](ARCHIVE-v4.md)). `stl/archive/fit-tests/`: fit sets and coupons whose
questions are answered (knob bore, collar ribs r 12.15, drawer fit, corner inserts, the grille drill guide for v5 shells
printed before the pinhole). `hardware/` is in `.dockerignore`, so none of this ships to Fly.
