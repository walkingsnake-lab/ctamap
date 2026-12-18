# Square frame (64x64 wall frame)

A personal build, separate from the Trackside boards: a square wall frame for one Waveshare RGB-Matrix-P3-64x64 panel and a Matrix Portal S3, showing ambient visualizers and an analog clock. Not for sale; nothing here ships with the app (`hardware/` is excluded from the Docker image).

**Status (Dec 13 2026): draft 6. Fit-checked in CAD only.** The four corner inserts are at the owner's steel-rule measurements on the panel: 173 mm across, 158 mm up. Two back frames have been printed to wrong positions (draft 4 from Waveshare's product photo, draft 5 from a photo of this panel scaled to the wrong outline); the mat and diffuser fit. Print the check plate before the back frame. Decisions, rejected drafts and review findings: [DESIGN-NOTES.md](DESIGN-NOTES.md).

![render](img/frame.png)
216 mm square · 34.5 mm mat edge · 46.5 mm off the wall · wall screws 116 mm apart.

## Print order
| # | File | Material | What it is for |
|---|------|----------|----------------|
| 0 | 0-wall-template | any | strip with two 3 mm holes 116 mm apart: level its top edge, mark the wall |
| 1 | 1-check-plate | any | lay on the panel's back, two notches at the top, corner notch top-LEFT: an M3 must drop into all 8 inserts and both headers show in their windows. Holes are 4.0 mm (tighter than the frame's 5.0) |
| 2 | 2-coupon-diffuser-corner-face + -grid, 2-coupon-diffuser-ring | white face + black grid (load both as one object); ring black | rib alignment on the LEDs; snap and clearance round the whole panel |
| 3 | 3-coupon-mat-corner, -ring | mat filament | lip overlap, heat-set insert; bore fit round the whole diffuser |
| 4 | 4-coupon-keyhole, -post-corner, -standoff | PETG | your wall screw; screw seat, vent bridge, mat-screw counterbore; M2.5 pilot |
| 5 | 5-diffuser-face + 5-diffuser-grid | white 0.2 mm face, black grid | load BOTH as one multi-part object. Wall generator: Arachne (ribs are 0.7 mm) |
| 6 | 6-mat | wood / matte PLA | face down. Mouse ears at the corners, not a brim. Wood-fill: a 0.6 nozzle is safer |
| 7 | 7-back-frame | PETG | wall face down, no supports, **0.2 mm layers** (the eight screw seats are drawn as two-layer bridges for that height) |

## Hardware and tools
- 4x M3x8 flanged button head (back frame -> panel)
- 4x M3x10 socket cap head (head Ø5.5) + 4x M3 heat-set inserts for a Ø4.0 hole, <= 6 mm long (back frame -> mat)
- 4x M2.5x8 pan head (S3)
- 2 wall screws: #8 pan head, head <= Ø9
- 16-way ribbon and the panel's power lead (both normally ship with the panel; the lead's ring/fork ends go on the S3's two M3 posts — check + and - against the silkscreen)
- small cable tie · USB-C to USB-C cable, plug body <= 35 mm long · 5 V / 3 A USB-C supply · recommended: 3 A inline fuse in the panel lead
- Tools: 2 mm hex key with a shaft >= 40 mm (post bores are 9.5 wide, 25 deep), soldering iron for the inserts, multimeter, USB power meter

## Assembly
1. Set the four heat-set inserts in the mat's back corners, flush.
2. S3: check continuity from the E pad to HUB75 pin 8; bridge the E jumper to 8 if it is open.
3. Diffuser snaps onto the panel face.
4. Mat face down. Panel into the mat from the back, arrows on the panel's back pointing UP (data-in header toward the top, away from the cable notch).
5. S3 onto the back frame's four stand-offs: USB-C face up, USB-C toward the cable-tie tab. The small socket on its underside drops into the window (it only fits one way). 4x M2.5x8.
6. Plug USB-C into the S3. Lay the cable on the saddle and tie it through the two slots; the strap sits in the channel on the wall face.
7. Stand the back frame on edge beside the mat (hinged along one side). Ribbon: panel data-in -> S3 header. Power lead: panel -> S3 posts.
8. Close the back frame onto the mat: its four tabs drop into the mat's opening, the cable into the notch. Fold the spare ribbon flat.
9. 4x M3x8 down the post bores into the panel, all four started before any is tightened: they pull the panel back onto the post tips. Then 4x M3x10 into the mat.
10. Wall: mark with the template, drive both screws leaving 3 mm between wall and head. Hang, slide down 12 mm.

## Measure before printing 5–7 (limits; outside them, change the constant in `src/frame.py`)
| Measure | Limit | Changes |
|---------|-------|---------|
| Panel thickness, LED face to back rim, 4 corners | 13.5–14.5 mm | `PAN_T` (post length) |
| Corner inserts, centre to centre (same edge to same edge of the brass) | 173 mm across, 158 mm up | `INSERTS` |
| Panel insert thread depth | >= 4.5 mm | panel screw length |
| Ribbon plug seated in the S3 header: board to the highest point incl. the fold | <= 16 mm | total depth |
| S3 underside socket height | <= 11 mm | back frame |
| USB-C plug body length | <= 35 mm | S3 position |
| 8 insert positions | check plate passes | hole positions |

## Power and heat (review estimates, +/-40%)
- Cap global brightness so full white reads <= 1.6 A on the USB meter (~7 W).
- Test: 2 h full white at the cap; diffuser top-centre and the air at the top vents within 20 K of room. >= 4.75 V at the S3 posts; no resets in 1 h on WiFi.

## Known trade-offs
- Lifting it 12 mm unhooks it. · S3 buttons need the back off (8 screws). · Diffuser can sit up to 0.45 mm off-centre in the opening.

## Files
- `src/frame.py` — the parametric model (Python, manifold3d). `src/coupons.py` — test prints. `src/checks.py` — fit checks, exits 1 on a failure. `src/export.py` — writes `stl/`. `src/render.py` — writes `img/frame.png` using the bar case's renderer.
- `stl/` — print files, already in print orientation. Regenerate with `cd src && python3 export.py` rather than editing them.
- `simulator/index.html` — the visualizer and clock mock-up for the 64x64 panel: open it in a browser. It is the reference for the firmware in [`firmware-frame/`](../../firmware-frame/README.md), whose tests run this page's script: keep `window.__viz` working.

Requirements: `pip install -r ../bar-sleeve-case/requirements.txt` (rendering also needs `pyrender` with EGL or OSMesa).
