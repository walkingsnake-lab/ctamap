"""V6 for the 128 x 32 P3 bar (two Waveshare P3 64x32 side by side, 384 x 96), draft 8 (Nov 27, 2026). Units mm.

    python3 v6p3x2.py ../stl/p3x2-v6      # the print set (p3x2-v6-*.stl, reused parts and coupons included) and the checks

What it is: the single P3 V6 (v6p3.py) twice, joined at the panel seam (x = 0).
- **Walnut**: the P3 V6 sleeve drawn round the 128's bore (404 x 105.3) at the same 4 mm wall (412 x 113.3 x 69), with its
  rebate and seat, cut at x = 0 into two halves (each 206 wide: the X2D takes one whole), then made one sleeve again by
  two glued seam keys (owner, Nov 27: no glue and no threads in walnut were never hard rules; what matters is how it
  looks, without piling on screws).
  - The seam: butted, p3x2's 0.5 x 45 deg V-groove each side and hollowed faces (0.3 off except a 2 mm land along the
    edges you see). The faces stay dry: no glue in the line.
  - **Seam keys**: p3x2's joint plates, 96 x 1.2, PLA (it bonds to the wood PLA; PETG does not as well), one in a rebate
    across the seam inside the top wall and one inside the bottom, 0.1 under the bore. Glued to both halves with slow
    (30 minute) two-part epoxy, on the joined chassis as the jig. Not CA: it grabs in seconds and its fumes can bloom
    white on dark filament.
  - **One locator**: the sleeve seats on the chassis's lip all round and is drawn back by four flat heads from below
    (x +/-50, +/-142). Only half B's inner countersink is round; the other three are slots along x (SLOTS), because one
    412 mm sleeve cannot be pinned at four cones once walnut and PETG shrink differently. The lip stays relieved
    (END_RELIEF) round both outer ends' flats and corners.
  - **Labels**: marks.py's two recesses (setup sticker 1/2 x 1 3/4 in, regulatory label 1 x 2 5/8 in, 0.5 deep), one
    per half, flanking the seam LABEL_IN either side on one row centred front to back (owner, Nov 27): the regulatory
    label under half B, the setup sticker under half A. They lie over the bottom seam key: label_layout(), label_cuts().
  - **Bumpers**: at x +/-FEET_X (p3x2's: +/-180), so the one-piece desk plinth (plinth_v6.py, PLINTH=p3x2) reaches all four.
- **Chassis**: two P3 V6 chassis, one per panel, cut at x = 0 (CH_GAP between them). B (right) is the single P3 V6
  chassis (S3, USB-C frame and stop, encoder slot, rails and ledges, sensor, status window, Boot). A (left) is the same
  tray with none of that. **Both panels sit the normal way up** (Dec 10): the S3 feeds panel B's data-in behind it, a
  short ribbon crosses the seam from B's data-out to A's data-in, and the firmware turns nothing (it can only turn the
  whole chain, never one panel). Draft 8 had panel B turned 180 deg, as the single P3 V6's is; the owner's first build
  found chassis B's posts 180 deg off. Both halves' posts are now at the un-turned inserts. The S3 keeps its place: it
  still fits the band between the un-turned panel's right-hand posts.
  - **Tongues**: A's top and bottom walls run on TONGUE mm inside B's as solid lap tongues, two M3 x 10 flat heads each
    (staggered) through B's wall into inserts in the tongue, flush under the walnut.
  - **Knuckles**: the P4 V6's, two of them: blocks on A's back plate reach 9 mm past the seam into notches in B's (KN_END
    past their tips, so the seam faces stop the halves and not the tips), under bridges inside B; one M3 x 10 flat head from the back through each block into an insert in its bridge, flush. The
    tongues alone were weak against bending in plan (review, Nov 27); the knuckles are the tie at the back. Nothing
    stands outside the back plates.
- **Cleats**: the P4 V6's design (60 deg bevel, pockets in the wall cleat, a stop against sliding along it), the wall
  cleat 300 mm long with three screws: see cleats(). Wall anchors: self-drilling or molly, not small plastic cones.
- **USB-C cable**: a right-angle plug (the port's long side is vertical: the usual kind turns the cable back toward the
  wall), then behind the bar and along a channel in the wall cleat's wall face, down through a slot in its floor (four to
  choose from). Lay it in before the cleat goes on the wall; leave ~30 mm of slack at the plug for the 17 mm lift.
  - Every screw is the builds' black M3 x 10 flat head (DIN 7991) into an M3 x D5 x L4 insert.
- **Panels**: one splice plate (p3x2.py's, 1.6 thick here) on each pair of inner corner inserts holds the rows level across the seam, under
  the inner standoffs, so those two posts' feet sit SPLICE_T further back. Both panels the same way up, so the inner
  inserts line up and each plate's hole and slot are level (SPLICE_DZ 0; p3x2's plate, for a turned B, steps 2 mm).
- **Diffuser**: the P3 pair's two halves (p3x2.diffuser_halves), split joint only: each half ends in its own full-height
  grid wall at the seam (JOINT_WALL, a normal rib), so the seam cell is closed on both sides (owner, Nov 26). The rim and
  seat are the single P3 V6's (45 deg, v5 rim), not the 128 V5's 55 deg / 1.5: that was for a diffuser held by the rim,
  which pushed through under a thumb; in V6 it sits on the screwed-down panel RIM_GAP behind the rim, and the 55 deg seat
  is a 900 mm2 overhang in the back-down print. Print the halves from this set (BEV 0.6): the V5 pair's (BEV 0.2) meet
  the 45 deg rim.
- **The halves' fit on the panels** (Dec 11, after two independent reviews; nothing printed): the halves were built 0.45%
  large (p3x2.DIFF_SHRINK, the P2.5 pair's generic black PETG), with two bumps on each outer end 0.05 from the panel. On
  the P4 that allowance made loose halves, the shrink measured 0.21% both ways (Nov 12, on halves with this 1.5 grid and
  3 mm skirt), and the end bumps pushed each half away from the joint (DESIGN-HISTORY, Nov 11-17). Its bleed went on
  Nov 17 with halves sized to snap on tight, but those also had a 2.4 grid and 5 mm skirts, which the P3's do not: that
  sizing alone cures the 128 is not established. The 128's halves never got the sizing. Now: built DIFF_SHRINK 0.21% large (V6P3X2_DIFF_SHRINK;
  the only figure measured on the owner's PETG, and that was black: the silver is not measured), no end bumps, the
  outer end skirts END_CLR 0.4 clear (V6P3X2_DIFF_END_CLR), and SKIRT_TIGHT (V6P3X2_SKIRT_TIGHT, 0.1 since Dec 15: the owner's strips in the new black PETG, LEDs centred end to
  end on the shrink strip and the one-notch size strip the one that grips) to close the
  opening between the top and bottom skirts once the strips say by how much. **Print the strips first**
  (coupons/coupon-p3x2-v6-diffuser-shrink-black.stl: the bottom 22 mm of half A, flange edge to seam face, built
  201.7 x DIFF_SCALE long, it should measure 201.7 along its cut edge (the other edge is short by the flange's corner
  radius), else V6P3X2_DIFF_SHRINK = 1 - measured / built (or press it on a panel: the LEDs must stay centred in
  their cells from the seam end to the outer end; toward the seam at the outer end means the strip is long); and
  coupon-p3x2-v6-diffuser-size-{0..3}-*.stl: a 28 mm slice of half A at a bump, the opening 0, 0.1, 0.2 and 0.3 mm
  smaller, 0 to 3 notches: press each onto a panel across its height, take the one that goes on tight and stays, and set
  V6P3X2_SKIRT_TIGHT to its figure), in the filament the grids will be printed in.
- **Three-part diffuser halves** (Nov 29, an option beside the two-colour ones; white 0.08 since Dec 3; not printed):
  p3x2-v6-diffuser3-{A,B}-{gray,white,black}.stl, one object of three parts per half (p3x2.diffuser_halves(tint=True)).
  Front 0.2 translucent gray (one layer: the tint), white 0.08 (one layer, the 0.4 nozzle's smallest, behind it: the
  scatter; as the P3 V6's diffuser3, which worked well without ironing), black grid 1.4 (seven 0.2 layers; tips at 1.68 on
  a layer line). The stack is 0.02 shallower than the two-colour 1.70, and the diffuser rides on the panel, so the face
  sits 0.02 further back from the rim. Nothing else in the build changes. Slicing: 0.2 layers and a height-range modifier
  0.20-0.28 at 0.08 on each half; ironing optional (the 0.12 white on the P4 coupon gapped until ironed, the 0.08 on the P3
  did not need it; see
  DESIGN-HISTORY.md). coupons/coupon-p3x2-v6-diffuser-tint-* and -plain-* are two 14 x 13 cell strips off half A's bottom
  edge, the three-part stack and the two-colour one, to hang side by side on a lit P3 panel before printing full halves.
- **Three-part thin-wall halves** (Dec 16, the owner's; not printed): p3x2-v6-diffuser3-thinwall-{A,B}-{gray,white,black}.stl,
  one object of three parts per half. Gray 0.08 (the first layer; V6P3X2_T3_GRAY), white 0.08 (V6P3X2_T3_WHITE), grid 1.4
  in 0.2 layers, tips at 1.56 (0.14 shallower than the two-colour stack, so the face sits 0.14 further back from the
  sheet). Slicing: first layer 0.08, a height-range modifier 0.08-0.16 at 0.08, 0.2 above. Earlier builds: 0.2 / 0.2 and
  0.16 / 0.08 (both Dec 16). Seam walls 0.45 as the thin-wall halves'; the fit as all the halves'.
  coupons/coupon-p3x2-v6-diffuser3-thinwall-{gray,white,black}.stl: a 14 x 13 cell strip of the same stack (three parts,
  one object; the default seam-free bottom edge of half A), to try first-layer settings on before a half.
- **One-wall diffuser halves** (Dec 14, the owner's trial; not printed): p3x2-v6-diffuser-onewall-{A,B}-{white,black}.stl, one
  object of two parts per half (p3x2.diffuser_halves(split=False)). Half A carries the whole joint rib (a normal rib, 0.7)
  and half B has no wall at the seam, so the joint is one grid line where the split halves make two (1.4). A is 0.35
  longer than B. The white seam lies at the rib's edge over B's open cells: with the halves butted nothing shows; if they
  part, bare LED shows through the gap from an angle (why Nov 13 ruled this out on the P4). B's horizontal ribs end as
  free fingers 2.3 long until it is on its panel. Same fit as the split halves. Rows: A's rib solid, nothing of B past
  the seam, the pair as long as the split pair.
- **Thin-wall diffuser halves** (Dec 15, the owner's trial; not printed): p3x2-v6-diffuser-thinwall-{A,B}-{white,black}.stl,
  the split joint with each half's seam wall 0.45 (one bead of the 0.4 nozzle; V6P3X2_THIN_WALL) and not a rib: 0.9 of
  black at the joint, the default has 1.4. Black behind both sides of the white seam, so a gap shows no LED. The risk is
  how a one-line wall prints: gaps where the ribs meet it (the P4, Nov 13; the 0.6 grid, Dec 4). Same fit as the default.
- **Gray-only diffuser halves** (Dec 10, the owner's trial; not printed, not seen lit): p3x2-v6-diffuser-gray2-{A,B}-gray.stl
  + -grid.stl, one object of two parts per half (p3x2.diffuser_halves(skin=GRAY2_FACE, grid=GRAY2_GRID)). Face 0.4
  translucent gray (two 0.2 layers), no white; the grid 1.3, for a silver PETG. Stack 1.70 and the same outside as the
  two-colour halves, so nothing else changes. One filament change, after layer 2.
- Knob 45 mm from the right end (x +161), sensor 40 inboard; V5's 30 mm knob and collar, as the P3 V6 (PLA Matte, README: Fixed decisions).

Glue-up (once; try it on the seam coupon first: coupons/coupon-p3x2-v6-seam-*):
(The owner, Dec 4, 2026: glued once, WITHOUT the chassis, for fear of the epoxy holding the sleeve to it, and it "worked
great". The steps below, on the chassis, are the route as drawn; they have not been tried.)
1. Join the chassis halves back-down on a flat surface: six inserts first (four in the tongues, 0.2 under the face;
   two in B's knuckle bridges, pressed in from the back through the notches), slide A's tongues and blocks into B
   along the bar, then four tongue screws and two knuckle screws.
2. Packing tape on the chassis's top and bottom walls across the seam (epoxy does not hold on it).
3. Slide both walnut halves on from the front and start all four screws from below, loose. Push A against B (or against
   a shim, up to 0.3, if a line looks better than the plain V: the coupon shows), then snug B's inner screw first.
4. Scuff the keys and their rebates, a thin coat of epoxy on each key, and in through the open front into its rebate
   (the panels are not in yet); press it home, wipe what squeezes out, tape or a spring clamp until it cures. A bead left
   to harden inside the bore keeps the chassis from sliding in.
5. Cured: screws out, sleeve off the chassis, tape off.
Assembly after that is the single P3 V6's: panel pair (splice plates, twelve standoffs, diffusers) into the sleeve and a
washer on each standoff; ribbons: the S3's to panel B's data-in (right, under the S3: fold it out past the board's top
or bottom edge), and a short one across the seam from B's data-out to A's data-in; collar and encoder into half B; the
joined chassis in from the back; twelve M3 x 8 from the back, four flat heads from below (B's inner one first), then the
knob. Route the S3's STEMMA QT wires outboard of the lower right standoff (0.5 mm from it otherwise). Chassis B's ribbon
hooks (drawer.tray's, placed for a turned panel) are on neither ribbon's path: use them for slack or not at all.
Before printing chassis B (Dec 10): hold the S3 9.3 mm over panel B's back with the plug in its data-in and check the
plug clears the board and the ribbon gets out (the plug's height, v6p3.PLUG_H, is assumed). Service: the sleeve comes
off in one piece.
"""
import json, math, os, subprocess, sys
STAGE = 'chassis' if '--chassis' in sys.argv else 'skin'
HERE = os.path.dirname(os.path.abspath(__file__))
# V6P3X2_WALL (Dec 1): the sleeve's wall, 4.0 unless set. The owner found the printed 4 mm halves too flexible off the
# chassis and asked for 5 to try. A thicker wall grows OUTWARD only: the bore, the seat, the key rebates and everything
# inside stay where they are, and the chassis stage below runs at 4.0, so chassis A, the collar, knob, keys, diffusers
# and cleats are the 4 mm set's, byte for byte. What follows the outside:
#   - the knob and sensor holes stay at x 161 / 121 (they were 45 mm from the END, which moves);
#   - the countersinks underneath sink by THICK (v6p3.CSK_SINK): the screw heads stay where they were, THICK under the
#     face, and the M3 x 10s reach as far into the inserts;
#   - the collar sits on the face as before, so it, the encoder hung from it and the knob are THICK higher against the
#     chassis: chassis B's encoder slot, rails and ledges move up with them (v6p3.ENC_UP, sensor.EB_TOP / EB_BOT). Only
#     chassis B changes, with the V5 pair's 1.2 pocket over the board in its top wall (p3x2.py: DR.ENC_RECESS). (Tried
#     first: the flange let into a recess in the face, chassis B unchanged. Owner: no.)
#   - the relief behind the S3's buttons keeps its depth from the bore (0.8 + THICK of wall left behind it).
#   - the light sensor's printed pinhole grows with the wall (2.0 x wall / 4: Ø2.5 drawn, 2.6 printed at 5 mm), so its view
#     cone stays as wide (owner, Dec 1: the pinhole slightly bigger).
# The skin stage works in its own frame (z = 0 at the sleeve's new bottom face) and writes its frames THICK lower, in
# the 4 mm case's frame, where the chassis stage's checks run.
SLEEVE_WALL = float(os.environ.get('V6P3X2_WALL', '5.0'))   # V6.1: 5.0 (the owner, Dec 20: no seam clamp fits, so the stiffer wall)
THICK = round(SLEEVE_WALL - 4.0, 4)
assert 0.0 <= THICK <= 1.0, 'V6P3X2_WALL: 4.0 to 5.0 (only 5.0 has been checked)'
os.environ['CASE_WALL'] = '4.0' if STAGE == 'chassis' or not THICK else f'{SLEEVE_WALL:g}'
# The walnut is one sleeve once its seam keys are glued (Nov 27), so it cannot be pinned at four cones: wood PLA and PETG
# shrink differently over the 284 mm between the outer screws. One round countersink locates it along the bar, half B's
# inner one (x +50: B has the knob, the sensor and the USB-C opening); the other three are slots along x, (toward -x,
# toward +x) of room each, sized for a walnut print 0 to SHRINK_MAX small and a seam shimmed 0 to SHIM_MAX at glue-up.
# All four still draw the sleeve back onto its seat (the bias is along y).
# V6.1 (Dec 20): flanged button heads in flat-floored counterbores (v6p3.cbore_under), every hole a slot along the depth
# (v6p3.Y_FWD / Y_BACK: the rim sets the depth). B's inner hole (x +50) is the locator along x (v6p3.UB_LOC_D across);
# the others are slots along x either way, for a sleeve SHRINK_MAX off the chassis about the locator. Chassis A is not
# located by the sleeve: it floats on its panel's posts, so its holes only have to let it.
LOCATOR_X = 50.0
SLOTS = {-142: (-0.45, 0.45), -50: (-0.30, 0.30), 142: (-0.30, 0.30)}   # either way (V6.0: one way, (-0.60, 0.35) ... (-0.05, 0.30))
SHRINK_MAX = 0.0023                # 0.23%: the most both ways that the outer holes take with the flange still over the hole
RIM_DEG, RIM_IN = 55.0, 2.0        # V6.1: the rim on a 55 deg seat (0.70 of the 45 deg seat's outward push on the walls, as V7's
                                   # long edges; here all round) reaching 2.0 in from the bore (V6.0: 45 deg, 1.2)
RIM_COUPON_X, RIM_COUPON_Y = 70.0, 16.0   # V6.1's rim-end coupon: half B's outer 70 mm, its front 16 (V7's size)
KEY_END = 0.5                      # V6.1: each seam key this much shorter than its rebate at each end (V6.0: 0, both PX.JP_L), so a
                                   # key a touch long, its first layer's flare or epoxy in the rebate's end cannot hold the seam open
FEET_X = 127.0                     # the bumpers (p3x2's: +/-180), inboard so one 274 mm plinth (plinth_v6.py) reaches all four:
                                   # 4.9 mm from the outer countersinks' slots
LABEL_IN = 12.0                    # the label recesses, one per half (regulatory on B, setup on A), their inner edges this far
                                   # from the seam (owner, Nov 27: close to it; before: both under half B about x 110, clear of
                                   # the key). They lie over the bottom seam key: LABEL_WALL of walnut is left between a
                                   # recess and the key's rebate, and the glued key backs it
LABEL_WALL = 2.0                   # at least this much walnut under a label recess
CH_GAP = 0.3                       # between the chassis halves
PANEL_CX = 96.0
SPLICE_T = 1.6                     # the splice plates (p3x2's are 2.0): at 2.0 the inner posts' back-screw heads stood 0.2 proud of
                                   # the back plate, under the wall cleat's face (review, Nov 27); at 1.6 they end 0.2 inside it

if STAGE == 'skin':
    os.environ['PANEL'] = 'p3x2'
    os.environ['P3X2_NO_PLATES'] = '1'
    os.environ['KNOB_X'] = '161'   # 45 from the right end at the 4 mm wall (412 wide); p3x2's 162 was its 5 mm wall's
    import numpy as np
    from manifold3d import Manifold
    if THICK:
        os.environ['V6P3_KNOB_X'] = os.environ['KNOB_X']   # v6p3 counts 45 from the end, which a thicker wall moves
    import p3x2 as PX              # the 128 profile and its diffuser halves, the screws from below at +/-50, +/-142
    PX.V.set_seat()                # ... but the single P3 V6's rim and seat (45 deg), not the 128 V5's 55 deg (see the docstring)
    PX._DF.BEV = 0.6
    # the halves' fit on the panels (the docstring, "The halves' fit"): the shrink the owner's PETG measured on the P4,
    # no end bumps, wide end skirts, and the top-to-bottom opening tightened by what the size strips say
    DIFF_SHRINK = float(os.environ.get('V6P3X2_DIFF_SHRINK', os.environ.get('DIFF_SHRINK', '0.0021')))   # p3x2's own DIFF_SHRINK still works here
    PX.DIFF_SHRINK, PX.DIFF_SCALE = DIFF_SHRINK, 1.0 / (1.0 - DIFF_SHRINK)
    PX._DF.END_BUMPS = False
    PX._DF.END_CLR = float(os.environ.get('V6P3X2_DIFF_END_CLR', '0.4'))
    SKIRT_TIGHT = float(os.environ.get('V6P3X2_SKIRT_TIGHT', '0.1'))
    if SKIRT_TIGHT:
        PX._DF.HOUSE_H = PX._DF.PH - SKIRT_TIGHT
    STRIP_W, STRIP_H = 28.0, 22.0   # the size strips' width (the P4's); the shrink strip's height: twice the flange's corner radius, so half of it is full length
    import v6p3 as S               # the P3 V6 sleeve, drawn on that bore
    from case import box, ADD
    import case as C
    import drawer as DR

    PX.SPLICE_T = SPLICE_T
    PX.PANEL_TURNED = {'A': False, 'B': False}   # both panels the normal way up (Dec 10; see the chassis): the inner inserts
    PX.SPLICE_DZ = 0.0             # line up, so each splice plate's hole and slot are level
    S.CSK_SINK = THICK
    S.UB_DEEPER = 0.5 * THICK      # the counterbores 0.5 deeper at the 5 mm wall: 2.65 of walnut left, and the M3 x 8's tip still
                                   # takes the whole 4 mm insert (plan review, Dec 20)
    PX.V.set_seat(RIM_DEG, RIM_IN, 0.6)   # after v6p3, which sets the 64's (45 deg, 1.8)
    S.RIM_IN = RIM_IN
    S.SHRINK_MAX = SHRINK_MAX
    S.UNDER_HOLES = [(sx * x, DR.BOT_Y, (0.0, 0.0) if sx * x == LOCATOR_X else SLOTS[sx * x], S.UB_LOC_D if sx * x == LOCATOR_X else None)
                     for sx in (-1, 1) for x in (50.0, 142.0)]
    S.LABELS = False                # the single's centred label recesses would cross the seam: label_cuts() below
    PX.JP_L = 96.0                  # 48 into each half (100 put the ends' edges on the countersinks' x, 50: a bad weld)
    PX.JP_Y1 = DR.Y1 - 5.0          # the keys' rebates end 3 mm in front of the back rebate's seat (p3x2's ran to 63)


    def label_layout():
        """marks.layout()'s two results for this bar: the regulatory label under half B and the setup sticker under half A,
        flanking the seam (inner edges LABEL_IN from it), on one row centred front to back on the bottom face. Installed
        as marks.layout below, so marks.cuts() and marks.preview() draw these"""
        import marks as MK
        (sw, sh), (rw, rh) = MK.SETUP, MK.REG
        cl, r = MK.REC_CL, MK.REC_R + MK.REC_CL
        y0 = (S.V.front_y(0) + C.D) / 2 - rh / 2 - cl
        ys = y0 + (rh - sh) / 2
        xr, xs = LABEL_IN, -LABEL_IN - sw - 2 * cl
        items = [('regulatory label', MK._rrect(xr, xr + rw + 2 * cl, y0, y0 + rh + 2 * cl, r), MK.REC_DEPTH, True),
                 ('setup sticker', MK._rrect(xs, xs + sw + 2 * cl, ys, ys + sh + 2 * cl, r), MK.REC_DEPTH, True)]
        return items, [('reg', xr + cl, y0 + cl, rw, rh), ('setup', xs + cl, ys + cl, sw, sh)]

    def feet():
        return [(math.copysign(FEET_X, fx), fy) for fx, fy in S.V.FEET]

    def underside():
        """nearest gaps on the bottom face, for the check: bumper recesses to label recesses and to the countersinks (slots
        included); label recesses to the countersinks, the seam and the bottom face's front edge"""
        fr = C.FOOT_D / 2
        bs = [(n, cs.bounds()) for n, cs, *_ in label_layout()[0]]
        slot = lambda x: SLOTS.get(round(x), (0.0, 0.0))
        rb = S.UB_HEAD_D / 2 + S.UB_CL                                  # V6.1: the counterbore, over its whole range
        gl = [math.hypot(max(b[0] - fx, fx - b[2], 0.0), max(b[1] - fy, fy - b[3], 0.0)) - fr for fx, fy in feet() for _, b in bs]
        gs = [math.hypot(max(x + slot(x)[0] - fx, fx - x - slot(x)[1], 0.0), max(y - S.Y_FWD - fy, fy - y - S.Y_BACK, 0.0)) - fr - rb for fx, fy in feet() for x, y in S.UNDER_XY]
        gc = [math.hypot(max(b[0] - x - slot(x)[1], x + slot(x)[0] - b[2], 0.0), max(b[1] - y - S.Y_BACK, y - S.Y_FWD - b[3], 0.0)) - rb for _, b in bs for x, y in S.UNDER_XY]
        return dict(feet=feet(), labels=[[n] + [round(q, 2) for q in b] for n, b in bs], key_hx=PX.JP_L / 2,
                    foot_label=round(min(gl), 2), foot_csk=round(min(gs), 2), label_csk=round(min(gc), 2),
                    label_seam=round(min(min(abs(b[0]), abs(b[2])) for _, b in bs), 2),
                    label_front=round(min(b[1] for _, b in bs) - S.V.front_y(0), 2))

    def label_cuts():
        """the two label recesses under the bar (marks.py: the setup sticker and the regulatory label, 0.5 deep), as on the
        V5 shells and the P4, placed by label_layout()"""
        import marks as MK
        MK.layout = label_layout
        return MK.cuts()

    def halves():
        """the sleeve cut at x = 0, butted: p3x2's V-groove (0.5 x 45 deg a side) and hollowed seam faces (0.3 off except a
        2 mm land along the edges you see, so two not-quite-flat faces close where it shows), and the keys' rebates. Bumper
        recesses at +/-FEET_X; one label recess under each half"""
        saved = S.V.FEET, S.V.BTN_WALL
        S.V.FEET = feet()
        S.V.BTN_WALL = saved[1] + THICK     # V5's relief behind the S3's buttons (right end wall) stays as deep from the bore
        saved_sd, S.V.SENSOR_D = S.V.SENSOR_D, S.V.SENSOR_D * SLEEVE_WALL / 4.0     # the pinhole's view cone kept as the wall grows
        try:
            sh = S.sleeve()
        finally:
            S.V.FEET, S.V.BTN_WALL = saved
            S.V.SENSOR_D = saved_sd
        s_ = sh - PX.v_groove(sh) - PX.hollow_cuts(sh) - Manifold.batch_boolean(PX.rebate_cuts(), ADD) - label_cuts()
        a = s_ ^ box(-C.HW - 1, 0.0, -50, C.D + 1, -1, C.H + 1)
        b = s_ ^ box(0.0, C.HW + 1, -50, C.D + 1, -1, C.H + 1)
        big = lambda m: max(m.decompose(), key=lambda q: q.volume())
        return big(a), big(b)

    def diffusers(tint=False):
        """the split diffuser halves in the case frame (built scale undone: the frame is the part as it comes off the bed).
        tint: the three-part halves (p3x2.TINT_GRAY / TINT_WHITE / TINT_GRID). The diffuser rides on the panel, so its
        face sits forward of the two-colour one's by whatever its stack is deeper (tint_deeper(): 0.02)"""
        h = PX.diffuser_halves(split=True, wall=PX.JOINT_WALL, tint=tint)
        un = 1.0 / PX.DIFF_SCALE
        to_case = [[1, 0, 0, 0], [0, 0, 1, C.Y_FACE + S.RIM_GAP - (tint_deeper() if tint else 0.0)], [0, -1, 0, C.ZC]]
        return {k: v.scale([un, un, 1.0]).transform(to_case) for k, v in h.items()}, h

    def fit_strips():
        """the strips to print before the halves (one material, the grid's; face down as exported; the docstring, "The halves'
        fit"). 'shrink': the bottom STRIP_H of half A over its whole length, flange edge to seam face, built DIFF_SCALE
        larger as the halves are. Its cells are open (no face over them), to look through at the LEDs. 'size-N-minus-0.Nmm' (N 0 to 3): a STRIP_W slice of half A, full height, at its outer
        bump, the opening between the top and bottom skirts 0.1 x N smaller than the halves' (SKIRT_TIGHT included), N
        notches in its top edge. Returns ({name: manifold} in the diffuser's frame, the shrink strip's (built, wanted) length)"""
        import diffuser as DF
        whole = lambda: Manifold.batch_boolean([m for (side, col), m in PX.diffuser_halves(split=True, wall=PX.JOINT_WALL, scale=1.0).items() if side == 'A'], ADD)
        a = whole()
        lo = a.bounding_box()
        # the shrink strip's cells are open (Dec 15: printed in the grid's black with its face on, it hid the LEDs it is laid
        # over): the face is kept only under the grid, flange and skirt, so the ribs still start on the bed
        sk, hy_, rb = PX.DIFF_FACE, DF.PH / 2, PX.panel.P['rib']
        strip = a ^ box(lo[0] - 1, lo[3] + 1, lo[1] - 1, lo[1] + STRIP_H, -1, 30)
        lay = strip ^ box(lo[0] - 1, lo[3] + 1, lo[1] - 1, lo[4] + 1, sk + 0.01, sk + 0.11)          # the grid just behind the face
        under = Manifold.extrude(lay.project(), sk + 1.5).translate([0, 0, -1.2])                    # ... carried down through it
        cells = box(-2 * PX.PANEL_CX + rb / 2 + 0.01, -PX.JOINT_WALL - 0.01, -hy_ + rb / 2 + 0.01, lo[1] + STRIP_H + 1, -1, sk + 0.02) - under
        strip = strip - cells                                                                        # the face stays under ribs, flange and skirt
        out = {'shrink': strip.scale([PX.DIFF_SCALE, PX.DIFF_SCALE, 1.0])}
        want = lo[3] - lo[0]
        xb, h0 = min(DF.BUMP_XS), DF.HOUSE_H
        xc = xb - DF.PITCH / 2                                  # the slice is cut through cells, not along a rib
        try:
            for n in range(4):
                DF.HOUSE_H = (h0 or DF.PH) - 0.1 * n
                s_ = whole() ^ box(xc - STRIP_W / 2, xc + STRIP_W / 2, -200, 200, -5, 30)
                y1 = s_.bounding_box()[4]
                if n:
                    s_ = s_ - Manifold.batch_boolean([box(xc - STRIP_W / 2 + 3 + 3.0 * i, xc - STRIP_W / 2 + 4.5 + 3.0 * i, y1 - 1.5, y1 + 1, -1, 30) for i in range(n)], ADD)
                out[f'size-{n}-minus-{0.1 * n:.1f}mm'] = s_.scale([PX.DIFF_SCALE, PX.DIFF_SCALE, 1.0])
        finally:
            DF.HOUSE_H = h0
        return out, (round(want * PX.DIFF_SCALE, 2), round(want, 2))

    def tint_deeper():
        """how much deeper the three-part diffuser's stack (face to the grid's tips) is than the two-colour one's"""
        return PX.TINT_SKIN + PX.TINT_GRID - (PX.DIFF_FACE + PX._DF.GRID_H)

    def seam_walls(h, skin=None, grid=None):
        """each half's grid at the seam: the fraction of a slab a normal rib less 0.1 wide (0.5: the thinnest bead the grid
        prints) on its own side of x = 0, over the grid's full height and the lit rows, that is solid. 1.0 = a full wall on
        both halves; a rib split down the middle (0.3 each) fails"""
        import diffuser as DF
        out = {}
        skin = PX.DIFF_FACE if skin is None else skin
        grid = DF.GRID_H if grid is None else grid
        w = PX.panel.P['rib'] - 0.1
        for side, x0, x1 in (('A', -w - 0.05, -0.05), ('B', 0.05, w + 0.05)):
            m = h[(side, 'black')].scale([1 / PX.DIFF_SCALE, 1 / PX.DIFF_SCALE, 1])
            slab = box(x0, x1, -DF.PH / 2 + 3.0, DF.PH / 2 - 3.0, skin + 0.05, skin + grid - 0.05)
            out[side] = round((m ^ slab).volume() / slab.volume(), 3)
        return out

    if __name__ == '__main__':
        import trimesh
        out = sys.argv[1] if len(sys.argv) > 1 else '.'
        fr = f'{out}/frames'
        os.makedirs(fr, exist_ok=True)
        a, b = halves()
        dif, h = diffusers()
        dif3, h3 = diffusers(tint=True)
        h2 = PX.diffuser_halves(split=True, wall=PX.JOINT_WALL, skin=PX.GRAY2_FACE, grid=PX.GRAY2_GRID)   # the gray-only halves
        g2 = dict(face=PX.GRAY2_FACE, grid=PX.GRAY2_GRID, base_face=PX.DIFF_FACE, deeper=round(PX.GRAY2_FACE + PX.GRAY2_GRID - (PX.DIFF_FACE + PX._DF.GRID_H), 4))
        for side in ('A', 'B'):                                    # against the two-colour half: nothing missing, and all that is
            w2, w1 = h2[(side, 'white')] + h2[(side, 'black')], h[(side, 'white')] + h[(side, 'black')]   # added is face inside the cells
            more, bb = w2 - w1, w2.bounding_box()
            band = more ^ box(bb[0] - 1, bb[3] + 1, bb[1] - 1, bb[4] + 1, PX.DIFF_FACE, PX.GRAY2_FACE)   # the face's second layer
            g2[side] = dict(missing=round(abs((w1 - w2).volume()), 3), added=round(band.volume(), 1),
                            elsewhere=round(abs(more.volume() - band.volume()), 3))
        whole3 = lambda side: dif3[(side, 'gray')] + dif3[(side, 'white')] + dif3[(side, 'black')]
        for n, m in (('sleeve-A', a), ('sleeve-B', b), ('diffuser-A', dif[('A', 'white')] + dif[('A', 'black')]),
                     ('diffuser-B', dif[('B', 'white')] + dif[('B', 'black')]),
                     ('diffuser3-A', whole3('A')), ('diffuser3-B', whole3('B')),
                     ('keys', PX.joint_plate(True, PX.JP_L - 2 * KEY_END) + PX.joint_plate(False, PX.JP_L - 2 * KEY_END)),
                     ('splice-top', PX.splice_in_case(True).translate([0, S.RIM_GAP, 0])),
                     ('splice-bot', PX.splice_in_case(False).translate([0, S.RIM_GAP, 0]))):
            PX.tm(m.translate([0, 0, -THICK]) if THICK else m).export(f'{fr}/{n}.stl')   # in the 4 mm case's frame
        down = trimesh.transformations.rotation_matrix(-math.pi / 2, [1, 0, 0])
        k_sl = 1.0 / (1.0 - S.SLEEVE_SHRINK)                           # V6.1: written larger across the bed for its measured shrink
        for m, n in ((a, 'A'), (b, 'B')):
            t = PX.tm(m.scale([k_sl, 1.0, k_sl]) if S.SLEEVE_SHRINK else m, down); t.apply_translation(-t.bounds[0]); t.export(f'{out}/p3x2-v6-sleeve-{n}-walnut.stl')
            print(f'p3x2-v6-sleeve-{n}-walnut', np.round(t.extents, 1).tolist(), 'watertight', t.is_watertight, f'{t.volume / 1000:.1f} cm3')
        for side in ('A', 'B'):
            w, k = PX.tm(h[(side, 'white')], process=True), PX.tm(h[(side, 'black')], process=True)
            lo = np.minimum(w.bounds[0], k.bounds[0])
            for col, t in (('white', w), ('black', k)):
                t.apply_translation(-lo); t.export(f'{out}/p3x2-v6-diffuser-{side}-{col}.stl')
            print(f'p3x2-v6-diffuser-{side}', np.round(k.extents, 1).tolist())
        for side in ('A', 'B'):                                    # the three-part halves: one object, three parts, one frame
            ts = {col: PX.tm(h3[(side, col)], process=True) for col in ('gray', 'white', 'black')}
            lo = np.min([t.bounds[0] for t in ts.values()], axis=0)
            for col, t in ts.items():
                t.apply_translation(-lo); t.export(f'{out}/p3x2-v6-diffuser3-{side}-{col}.stl')
            print(f'p3x2-v6-diffuser3-{side}', np.round(ts['black'].extents, 1).tolist(),
                  f'gray {PX.TINT_GRAY} + white {PX.TINT_WHITE} + grid {PX.TINT_GRID} = {PX.TINT_SKIN + PX.TINT_GRID:.2f}')
        for side in ('A', 'B'):                                    # the gray-only halves: one object, two parts, one frame
            ts = {'gray': PX.tm(h2[(side, 'white')], process=True), 'grid': PX.tm(h2[(side, 'black')], process=True)}
            lo = np.min([t.bounds[0] for t in ts.values()], axis=0)
            for col, t in ts.items():
                t.apply_translation(-lo); t.export(f'{out}/p3x2-v6-diffuser-gray2-{side}-{col}.stl')
            print(f'p3x2-v6-diffuser-gray2-{side}', np.round(ts['grid'].extents, 1).tolist(),
                  f'gray {PX.GRAY2_FACE} + grid {PX.GRAY2_GRID} = {PX.GRAY2_FACE + PX.GRAY2_GRID:.2f}', g2[side])
        # the one-wall halves (Dec 14, the owner's trial): A carries the whole joint rib, a normal rib wide, and B has no wall
        # at the seam, so the joint is one grid line and not two. The white seam then lies at the rib's edge over B's open
        # cells: if the halves part, bare LED shows through the gap from an angle (the Nov 13 objection). Same fit as the
        # split halves (shrink, no end bumps, end skirts clear).
        h1 = PX.diffuser_halves(rib=PX.panel.P['rib'], split=False)
        rib1, un1 = PX.panel.P['rib'], 1.0 / PX.DIFF_SCALE
        for side in ('A', 'B'):
            w, k = PX.tm(h1[(side, 'white')], process=True), PX.tm(h1[(side, 'black')], process=True)
            assert w.is_watertight and k.is_watertight and len(h1[(side, 'black')].decompose()) == 1, f'one-wall half {side}'
            lo = np.minimum(w.bounds[0], k.bounds[0])
            for col, t in (('white', w), ('black', k)):
                t.apply_translation(-lo); t.export(f'{out}/p3x2-v6-diffuser-onewall-{side}-{col}.stl')
        ga, gb = (h1[(sd, 'black')].scale([un1, un1, 1.0]) for sd in ('A', 'B'))
        hy1 = PX._DF.PH / 2
        zs = (PX.DIFF_FACE + 0.05, PX.DIFF_FACE + PX._DF.GRID_H - 0.05)
        slab = lambda x0, x1: box(x0, x1, -hy1 + 2.0, hy1 - 2.0, zs[0], zs[1])
        full = slab(-rib1 / 2 + 0.02, rib1 / 2 - 0.02).volume()
        wall_a = (ga ^ slab(-rib1 / 2 + 0.02, rib1 / 2 - 0.02)).volume() / full          # A's rib at the joint: solid
        b_past = (gb ^ box(-5, rib1 / 2 - 0.001, -hy1 - 5, hy1 + 5, -5, 30)).volume()     # nothing of B on A's side of the seam
        b_open = (gb ^ slab(rib1 / 2 + 0.02, rib1 / 2 + 0.3)).volume() / slab(rib1 / 2 + 0.02, rib1 / 2 + 0.3).volume()   # B at the seam: rib ends only
        both = (ga ^ gb).volume()
        lens = [float(np.ptp(PX.tm(h1[(sd, 'black')]).vertices[:, 0])) for sd in ('A', 'B')]
        std = [float(np.ptp(PX.tm(h[(sd, 'black')]).vertices[:, 0])) for sd in ('A', 'B')]
        print(f'p3x2-v6-diffuser-onewall: A {lens[0]:.2f} long (split half {std[0]:.2f}), B {lens[1]:.2f} ({std[1]:.2f}); A\'s joint rib {rib1} wide,'
              f' solid {wall_a:.3f}; B past the seam {b_past:.4f} mm3, B solid in the first 0.3 beside the rib {b_open:.2f} (rib ends only); overlap {both:.4f} mm3')
        assert wall_a > 0.999 and b_past < 1e-3 and 0.05 < b_open < 0.5 and both < 1e-3, 'one-wall halves'
        assert abs(sum(lens) - sum(std)) < 0.01, 'the one-wall pair is as long as the split pair'
        # the thin-wall halves (Dec 15, the owner's trial): the split joint with each half's wall one bead of the 0.4 nozzle
        # (THIN_WALL, V6P3X2_THIN_WALL) and not a rib (0.7): 0.9 of black at the joint where the default has 1.4, and black
        # behind both sides of the white seam, so a gap shows no LED. One-line walls printed with gaps at the rib crossings
        # on the P4 (Nov 13) and on this grid's 0.6 ribs (Dec 4); here the line is the half's own outer wall.
        THIN_WALL = float(os.environ.get('V6P3X2_THIN_WALL', '0.45'))
        ht = PX.diffuser_halves(split=True, wall=THIN_WALL)
        # THIN_SLIT (V6P3X2_THIN_SLIT; 0 = none): the ribs stop this far short of each seam wall, behind the face, except the
        # top and bottom frame. The slicer then sees the wall as one plain strip 96 long and lays it as ONE line end to end;
        # joined to the ribs it is a row of short stretches between crossings, which is how one-line walls came out broken
        # (P4 Nov 13, the 0.6 grid Dec 4). Wider than twice the slicer's gap-closing radius (0.049), narrow enough for the
        # rib ends' lines to squash across. The white face and the frame at both ends hold the wall. Not sliced or printed.
        # Off by default since Dec 15: the owner printed the 0.45 walls without it (Classic walls) and they came out solid.
        THIN_SLIT = float(os.environ.get('V6P3X2_THIN_SLIT', '0'))
        if THIN_SLIT > 0:
            sc_, yk = PX.DIFF_SCALE, PX._DF.PH / 2 - 1.0
            for side, x0, x1 in (('A', -THIN_WALL - THIN_SLIT, -THIN_WALL), ('B', THIN_WALL, THIN_WALL + THIN_SLIT)):
                ht[(side, 'black')] = ht[(side, 'black')] - box(x0 * sc_, x1 * sc_, -yk * sc_, yk * sc_, PX.DIFF_FACE - 0.001, 30)
        for side in ('A', 'B'):
            w, k = PX.tm(ht[(side, 'white')], process=True), PX.tm(ht[(side, 'black')], process=True)
            assert w.is_watertight and k.is_watertight and len(ht[(side, 'black')].decompose()) == 1, f'thin-wall half {side}'
            lo = np.minimum(w.bounds[0], k.bounds[0])
            for col, t in (('white', w), ('black', k)):
                t.apply_translation(-lo); t.export(f'{out}/p3x2-v6-diffuser-thinwall-{side}-{col}.stl')
        ta, tb = (ht[(sd, 'black')].scale([un1, un1, 1.0]) for sd in ('A', 'B'))
        in_a, in_b = slab(-THIN_WALL + 0.02, -0.02), slab(0.02, THIN_WALL - 0.02)
        wa, wb = (ta ^ in_a).volume() / in_a.volume(), (tb ^ in_b).volume() / in_b.volume()       # each wall: solid over its width
        past = slab(-THIN_WALL - THIN_SLIT - 0.25, -THIN_WALL - THIN_SLIT - 0.03)
        gapv = [(m_ ^ slab(*xs)).volume() for m_, xs in ((ta, (-THIN_WALL - THIN_SLIT + 0.01, -THIN_WALL - 0.01)), (tb, (THIN_WALL + 0.01, THIN_WALL + THIN_SLIT - 0.01)))] if THIN_SLIT > 0.03 else [0.0, 0.0]
        ends = [(m_ ^ box(x0, x1, *sorted((sy * (PX._DF.PH / 2 - 0.3), sy * (PX._DF.PH / 2 - 0.05))), zs[0], zs[1])).volume() > 1e-4       # ... and joined to the frame at both ends
                for m_, (x0, x1) in ((ta, (-THIN_WALL - THIN_SLIT, -THIN_WALL)), (tb, (THIN_WALL, THIN_WALL + THIN_SLIT))) for sy in (-1, 1)] if THIN_SLIT > 0.03 else [True] * 4
        beyond = (ta ^ past).volume() / past.volume()                                              # and no wider: rib ends only
        tl = [float(np.ptp(PX.tm(ht[(sd, 'black')]).vertices[:, 0])) for sd in ('A', 'B')]
        print(f'p3x2-v6-diffuser-thinwall: each half\'s joint wall {THIN_WALL} (default {PX.JOINT_WALL}), {2 * THIN_WALL:.2f} of black at the joint;'
              f' solid A {wa:.3f} / B {wb:.3f}; a {THIN_SLIT} slit between each wall and the rib ends ({gapv[0]:.4f} / {gapv[1]:.4f} mm3 in it, walls joined to the frame at {sum(ends)} of 4 ends); past the slit {beyond:.2f} solid (rib ends only); halves {tl[0]:.2f} / {tl[1]:.2f} long (default {std[0]:.2f})')
        assert wa > 0.999 and wb > 0.999 and 0.05 < beyond < 0.5 and (ta ^ tb).volume() < 1e-3, 'thin-wall halves'
        assert max(gapv) < 1e-4 and all(ends), 'thin-wall halves: the slit is clear and the walls are joined to the frame'
        assert max(abs(tl[0] - std[0]), abs(tl[1] - std[1])) < 0.01, 'the thin-wall halves are as long as the default ones'
        # the three-part thin-wall halves (Dec 16, the owner: "I want the size adjustments and wall changes applied to this
        # too. Also I'd like it to work as a .2 base layer .2 white layer .2 grid layers"): gray 0.2, white T3_WHITE 0.2 (the
        # default three-part's is 0.08 and needs a height-range modifier), grid 1.4, every layer a plain 0.2 one; the seam
        # walls THIN_WALL as the thin-wall halves'; the fit as all the halves'. Stack 1.80: 0.10 deeper than the two-colour.
        # Dec 16, later (the owner: "Let's try layer 1 .16, layer 2 .08, then .2 beyond"): gray T3_GRAY 0.16, white 0.08.
        # Dec 18 (the owner: "Let's try layer 1 .08, layer 2 .08, then .2 beyond"): gray 0.08, white 0.08. The grid stays 1.4
        # (seven 0.2 layers), so only the face differs between the trials; the stack is 1.56, 0.14 shallower than the
        # two-colour one. A 14 x 13 cell strip of the same stack is exported with the coupons, for trying slicer settings on.
        T3_GRAY = float(os.environ.get('V6P3X2_T3_GRAY', '0.08'))
        T3_WHITE = float(os.environ.get('V6P3X2_T3_WHITE', '0.08'))
        keep3 = (PX.TINT_GRAY, PX.TINT_WHITE, PX.TINT_SKIN)
        try:
            PX.TINT_GRAY, PX.TINT_WHITE, PX.TINT_SKIN = T3_GRAY, T3_WHITE, T3_GRAY + T3_WHITE
            h3t = PX.diffuser_halves(split=True, wall=THIN_WALL, tint=True)
            c3t = PX.tint_coupons()['tint']
        finally:
            PX.TINT_GRAY, PX.TINT_WHITE, PX.TINT_SKIN = keep3
        skin3 = T3_GRAY + T3_WHITE
        for side in ('A', 'B'):
            ts3 = {col: PX.tm(h3t[(side, col)], process=True) for col in ('gray', 'white', 'black')}
            assert all(t.is_watertight for t in ts3.values()) and len(h3t[(side, 'black')].decompose()) == 1, f'three-part thin-wall half {side}'
            lo = np.min([t.bounds[0] for t in ts3.values()], axis=0)
            zz = {col: (round(float(t.bounds[0][2]), 3), round(float(t.bounds[1][2]), 3)) for col, t in ts3.items()}
            assert zz['gray'] == (0.0, T3_GRAY) and zz['white'] == (T3_GRAY, round(skin3, 3)) and zz['black'][0] == round(skin3, 3), (side, zz)
            for col, t in ts3.items():
                t.apply_translation(-lo); t.export(f'{out}/p3x2-v6-diffuser3-thinwall-{side}-{col}.stl')
        os.makedirs(f'{out}/coupons', exist_ok=True)
        cs3 = {col: PX.tm(m, process=True) for col, m in c3t.items()}
        lo = np.min([t.bounds[0] for t in cs3.values()], axis=0)
        cz = {col: (round(float(t.bounds[0][2]), 3), round(float(t.bounds[1][2]), 3)) for col, t in cs3.items()}
        assert all(t.is_watertight for t in cs3.values()) and cz['gray'] == (0.0, T3_GRAY) and cz['white'] == (T3_GRAY, round(skin3, 3)) and cz['black'][0] == round(skin3, 3), cz
        for col, t in cs3.items():
            t.apply_translation(-lo); t.export(f'{out}/coupons/coupon-p3x2-v6-diffuser3-thinwall-{col}.stl')
        print('coupon-p3x2-v6-diffuser3-thinwall', np.round(np.max([t.bounds[1] for t in cs3.values()], axis=0), 2).tolist(), cz)
        z3 = (skin3 + 0.05, skin3 + PX.TINT_GRID - 0.05)
        slab3 = lambda x0, x1: box(x0, x1, -hy1 + 2.0, hy1 - 2.0, z3[0], z3[1])
        t3a, t3b = (h3t[(sd, 'black')].scale([un1, un1, 1.0]) for sd in ('A', 'B'))
        w3 = [(m_ ^ slab3(*xs)).volume() / slab3(*xs).volume() for m_, xs in ((t3a, (-THIN_WALL + 0.02, -0.02)), (t3b, (0.02, THIN_WALL - 0.02)))]
        p3_ = slab3(-THIN_WALL - 0.25, -THIN_WALL - 0.03)
        b3 = (t3a ^ p3_).volume() / p3_.volume()
        tips3 = max(float(PX.tm(h3t[(sd, 'black')] ^ box(-2 * PX.PANEL_CX + 3, -3, -hy1 + 3, hy1 - 3, -1, 30)).bounds[1][2]) for sd in ('A',))
        l3 = [float(np.ptp(PX.tm(h3t[(sd, 'black')]).vertices[:, 0])) for sd in ('A', 'B')]
        print(f'p3x2-v6-diffuser3-thinwall: gray {T3_GRAY} + white {T3_WHITE} + grid {PX.TINT_GRID}, tips at {tips3:.2f} (two-colour {PX.DIFF_FACE + PX._DF.GRID_H:.2f});'
              f' seam walls {THIN_WALL}, solid A {w3[0]:.3f} / B {w3[1]:.3f}, past A\'s {b3:.2f}; halves {l3[0]:.2f} / {l3[1]:.2f} long')
        assert min(w3) > 0.999 and 0.05 < b3 < 0.5 and (t3a ^ t3b).volume() < 1e-3 and max(abs(l3[0] - std[0]), abs(l3[1] - std[1])) < 0.01, 'three-part thin-wall halves'
        assert abs(tips3 - (skin3 + PX.TINT_GRID)) < 0.011 and abs(round(PX.TINT_GRID / 0.2) * 0.2 - PX.TINT_GRID) < 1e-6, 'three-part thin-wall: the grid is whole 0.2 layers above the white'
        for top, n in ((True, 'top'), (False, 'bottom')):
            t = PX.tm(PX.joint_plate(top, PX.JP_L - 2 * KEY_END)); t.apply_translation(-t.bounds[0]); t.export(f'{out}/p3x2-v6-seam-key-{n}-pla.stl')
            print(f'p3x2-v6-seam-key-{n}', np.round(t.extents, 2).tolist())
        os.makedirs(f'{out}/coupons', exist_ok=True)                 # the seam coupon: both halves' top wall, 60 wide, and a 56 mm key
        for m, n in zip(PX.coupon(a, b), ('A', 'B')):
            t = PX.tm(m, down); t.apply_translation(-t.bounds[0]); t.export(f'{out}/coupons/coupon-p3x2-v6-seam-{n}-walnut.stl')
        t = PX.tm(PX.joint_plate(True, 56.0)); t.apply_translation(-t.bounds[0]); t.export(f'{out}/coupons/coupon-p3x2-v6-seam-key-pla.stl')
        # V6.1: the rim-end coupon (as V7's): half B's outer RIM_COUPON_X, its front RIM_COUPON_Y, full height, printed as the
        # sleeve is (the cut face on the bed): the 55 deg seat at both corners, the end and the long edges, and the USB-C opening
        rc = max((b ^ box(C.HW + 1.0 - RIM_COUPON_X, C.HW + 5.0, -50, RIM_COUPON_Y, -50, C.H + 50)).decompose(), key=lambda q: q.volume())
        t = PX.tm(rc, down); t.apply_translation(-t.bounds[0]); t.export(f'{out}/coupons/coupon-p3x2-v6-rim-end-B-walnut.stl')
        print('coupon-p3x2-v6-rim-end-B-walnut', np.round(t.extents, 1).tolist(), 'watertight', t.is_watertight)
        for name, parts in PX.tint_coupons().items():               # the three-part strip and a two-colour one to hold beside it
            ts = {col: PX.tm(m, process=True) for col, m in parts.items()}
            lo = np.min([t.bounds[0] for t in ts.values()], axis=0)
            for col, t in ts.items():
                t.apply_translation(-lo); t.export(f'{out}/coupons/coupon-p3x2-v6-diffuser-{name}-{col}.stl')
            print(f'coupon-p3x2-v6-diffuser-{name}', np.round(np.max([t.bounds[1] for t in ts.values()], axis=0), 2).tolist(), sorted(ts))
        strips, (built, want) = fit_strips()                         # print these before the halves
        for name, m in strips.items():
            t = PX.tm(m, process=True); t.apply_translation(-t.bounds[0]); t.export(f'{out}/coupons/coupon-p3x2-v6-diffuser-{name}-black.stl')
            print(f'coupon-p3x2-v6-diffuser-{name}', np.round(t.extents, 2).tolist(), 'watertight', t.is_watertight, 'bodies', len(m.decompose()))
        print(f'diffuser halves: built {PX.DIFF_SHRINK * 100:.2f} % large; the shrink strip is built {built} long and should measure {want};'
              f' end skirts {PX._DF.END_CLR} clear, no end bumps; top-to-bottom opening {SKIRT_TIGHT} tighter than drawn')
        sp = [PX.tm(PX.splice_plate(PX.SPLICE_HOLE)) for _ in range(2)]
        PX.layout([sp], gap=6.0)
        trimesh.util.concatenate(sp).export(f'{out}/p3x2-v6-splice-plates-black.stl')
        if os.environ.get('V6P3X2_PREVIEW'):                        # the underside as marks.py draws it (render_v6p3x2.py's 8th image)
            import marks as MK
            MK.preview(a + b, os.environ['V6P3X2_PREVIEW'], px=0.12, stickers=True, title='128 P3 V6, underneath (front edge at the top)')
        json.dump(dict(hw=C.HW, h=C.H, d=C.D, zc=C.ZC - THICK, yf=DR.YF, y1=DR.Y1, kx=S.KX, sensor_x=S.V.SENSOR_X,
                       under=[list(q) for q in S.UNDER_XY], seam_walls=seam_walls(h), joint_wall=PX.JOINT_WALL,
                       seam_walls3=seam_walls(h3, PX.TINT_SKIN, PX.TINT_GRID),
                       seam_walls2=seam_walls(h2, PX.GRAY2_FACE, PX.GRAY2_GRID), gray2=g2,
                       tint=dict(gray=PX.TINT_GRAY, white=PX.TINT_WHITE, grid=PX.TINT_GRID, deeper=round(tint_deeper(), 4)),
                       split=True, underside=underside()), open(f'{fr}/skin.json', 'w'), indent=1)
        print('diffuser seam walls (solid fraction, A / B):', seam_walls(h))
        env = dict(os.environ); env.pop('PANEL', None); env.pop('KNOB_X', None)
        if THICK:
            env.pop('V6P3_KNOB_X', None)
        sys.exit(subprocess.run([sys.executable, __file__, out, '--chassis'], env=env).returncode)

# ==================================================================== the chassis stage (PANEL=p3: one panel's frame)
os.environ['PANEL'] = 'p3'
import numpy as np
import trimesh
from manifold3d import Manifold, Mesh
import v6p3 as S                   # the P3 V6, knob at x 65 in panel B's frame = 161 in the case
from v6p3 import DR, P3, CO, SN, box, cyl_y, cyl_z, ADD, ZC, H, D, KY, BORE_HX, BORE_HZ, BORE_R, along_x, along_y, along_z
if THICK:                          # V6P3X2_WALL: the collar on the thicker sleeve's face, the encoder and knob THICK higher;
    S.ENC_UP = THICK                # chassis B's slot, rails and ledges follow the encoder board (drawer.enc_board, v6p3.ledges)
    SN.EB_TOP += THICK
    SN.EB_BOT += THICK
    DR.ENC_RECESS = 1.2             # ... and the board's top face would sit 0.05 into chassis B's top wall: the V5 pair's pocket over
                                    # the board (p3x2.py, same 5 mm wall, same 0.05), 1.3 of wall left over it
    DR.ENC_RECESS_OPEN = True       # run on to the front edge, as the slot: the board's sides pass under it as the chassis slides in
S.UB_DEEPER = 0.5 * THICK          # as the skin stage: the counterbores and the screws from below
S.SHRINK_MAX = SHRINK_MAX
HOLES = [(sx * x, DR.BOT_Y, (0.0, 0.0) if sx * x == LOCATOR_X else SLOTS[sx * x], S.UB_LOC_D if sx * x == LOCATOR_X else None)
         for sx in (-1, 1) for x in (50.0, 142.0)]
import panel

INS = panel.P['inserts']           # un-turned (the P3's own list), both panels since Dec 10; the single's (turned) are DR.INSERTS
A_CORNERS = [max([q for q in INS if q[0] * sx > 0 and q[1] * sz > 0], key=lambda q: (abs(q[0]), abs(q[1]))) for sx in (-1, 1) for sz in (-1, 1)]
A_CENTRE = [q for q in INS if q not in A_CORNERS]
# the S3 stays where the single P3 V6 puts it (between the turned panel's right-hand posts): it must also clear the
# un-turned panel's, by the band drawer.py keeps (half of DR.SO_D, V5's 9 mm post, + 0.6: conservative, since at the S3's
# depth V6 has only the 5.5 mm hex standoff), with 1 mm to spare below
_R = sorted(z for x, z in A_CORNERS if x > 0)
S3_BAND = (_R[0] + DR.SO_D / 2 + 0.6, _R[1] - DR.SO_D / 2 - 0.6)
S3_SPAN = (DR.S3_Z0 - ZC, DR.S3_Z0 - ZC + 44.45)
assert S3_BAND[0] + 1.0 <= S3_SPAN[0] and S3_SPAN[1] <= S3_BAND[1], ('S3 outside the un-turned panel\'s right-hand posts', S3_BAND, S3_SPAN)
# the louver ties round the centre posts (v6p3.TIES, the turned panel's) mirrored for the un-turned centre posts
A_TIES = dict(top=[(min(x for x, z in A_CENTRE if z > 0) - 8.0, min(x for x, z in A_CENTRE if z > 0) + 8.0)],
              bottom=[(min(x for x, z in A_CENTRE if z < 0) - 8.0, min(x for x, z in A_CENTRE if z < 0) + 8.0)])

# the joint (v6.tongue_legs' numbers)
TONGUE, TONGUE_T, TONGUE_CL = 16.0, 7.5, 0.15   # into B; thick (inner face 4 mm above the splice plates and inner posts); clear
_BACK = S.C.TINT + (S.C.GRID_H - 1.5)   # how far the panel's back and the case's stand behind the plain build's (a tint sheet, another grid)
TONGUE_SCREWS = ((12.0, 33.5 + _BACK), (4.5, 47.0 + _BACK))   # (x into B, y) of each tongue's two screws: staggered in x and y (review, Nov 27:
                                 # both at one x left a 10 mm couple against bending in plan), inside the 45 deg back edge
TONGUE_YS = tuple(y for _, y in TONGUE_SCREWS)
INS_RECESS = 0.2                   # the inserts set this far under the tongue's face: one left proud cannot hold the joint open
CSK_HEAD_K = 1.5                   # DIN 7991 M3: 6.0 head, 90 deg
TONGUE_ROOT = 10.0                 # how far back into A the tongues are rooted
SEAM_PAD_FREE = 14.0               # B has no pad strip within this of the seam (the joint screws' heads)
LEG_Y0, LEG_Y1 = None, None        # set below: behind the panel, in front of the louver band
STRAIGHT_X = 93.0                  # panel frame: the slab 92-93 lies past the inner posts (91.75), short of the corner (94.5)
INS_D, INS_DEPTH, INS_RELIEF = S.INS_D, S.INS_DEPTH, S.INS_RELIEF


def inner(c, side):
    return c[0] > 0 if side == 'A' else c[0] < 0


def end_relief(grow=0.0):
    """the outer end's flats and corners (v6p3.end_flats covers the flats only): the halves are placed sideways by their
    countersinks"""
    x0 = BORE_HX - BORE_R - 0.5 - grow
    return Manifold.batch_boolean([box(x0, BORE_HX + 5, 0, D + 1, -5, H + 5), box(-BORE_HX - 5, -x0, 0, D + 1, -5, H + 5)], ADD)


def chassis_half(side):
    """v6p3.chassis() in the panel's own frame, for B (everything) or A (no S3 or controls), both at the un-turned posts, the two inner
    posts' feet SPLICE_T further back, the lip relieved round the outer end"""
    saved = DR.CORNERS, DR.FASTEN, DR.INSERT_D, DR.INSERT_L, S.KX, S.end_flats
    corners = A_CORNERS            # both panels un-turned (Dec 10)
    centre = A_CENTRE
    allins = corners + centre
    DR.CORNERS = corners
    DR.FASTEN, DR.INSERT_D, DR.INSERT_L = S.FASTEN, INS_D, INS_DEPTH
    S.end_flats = end_relief
    if side == 'A':
        S.KX = 1e3                 # no knob: pads() keeps off nothing there
    try:
        dy = {c: S.FOOT_DY + (SPLICE_T if inner(c, side) else 0.0) for c in corners}
        kw = {} if side == 'B' else dict(s3=False, controls=False)
        t = DR.tray(post_dy=dy, ties=A_TIES, blind=S.BLIND, boss_blind=True, **kw)
        with DR._foot(S.FOOT_DY):
            adds = [P3.standoff(x, z, DR.Y0) for x, z in centre]
            cuts = [cyl_y(x, ZC + z, P3.FOOT_Y + P3.SO_FLOOR + 0.02, DR.Y1 + 1, P3.SO_BORE + 0.04, 64) for x, z in centre]
        for x, z in allins:        # every post's hole again, with its bridge layers (v6p3.base_tray)
            with DR._foot(dy.get((x, z), S.FOOT_DY)):
                cuts.append(cyl_y(x, ZC + z, P3.FOOT_Y - 1.01, P3.FOOT_Y + P3.SO_FLOOR + 0.1, P3.SO_HOLE + 0.04, 32))
                ys, hh, lh, zc = P3.FOOT_Y + P3.SO_FLOOR, P3.SO_HOLE / 2 + 0.02, DR.BRIDGE_LH, ZC + z
                cuts.append(box(x - hh, x + hh, ys - lh, ys + 0.01, zc - P3.SO_BORE, zc + P3.SO_BORE) ^ cyl_y(x, zc, ys - 2 * lh, ys + 0.02, P3.SO_BORE - 0.06, 48))
                cuts.append(box(x - hh, x + hh, ys - 2 * lh, ys - lh + 0.01, zc - hh, zc + hh))
        t = (t + Manifold.batch_boolean(adds, ADD)) - Manifold.batch_boolean(cuts, ADD)
        if side == 'B':
            pf_add, pf_cut = S.port_frame()
            t = (t + pf_add + S.port_stop()) - pf_cut - S.s3_post_relief()
        t = t ^ S.prism_y(S.rr_cs(BORE_HX - DR.TRAY_CL, BORE_HZ - DR.TRAY_CL, BORE_R - DR.TRAY_CL), 0, D)
        t = t - box(-400, 400, 0, DR.YF + S.RIM_GAP + S.FRONT_CL, -5, H + 5)
        if side == 'B':
            t = t + S.at_knob(S.ledges())
        rec = S.WASHER_REC
        t = t - Manifold.batch_boolean([cyl_y(x, ZC + z, S.BOSS_Y + (SPLICE_T if (x, z) in dy and inner((x, z), side) else 0) - rec[1] - 1,
                                              S.BOSS_Y + (SPLICE_T if (x, z) in dy and inner((x, z), side) else 0), rec[0], 48) for x, z in allins], ADD)
        t = t + S.back_lip()
        pd = S.pads(t)
        if side == 'B':
            pd = pd - box(-200, -PANEL_CX + SEAM_PAD_FREE, -5, D + 5, -5, H + 5)
        t = t + pd + S.lands()
    finally:
        DR.CORNERS, DR.FASTEN, DR.INSERT_D, DR.INSERT_L, S.KX, S.end_flats = saved
    t = straight_end(t, -1 if side == 'B' else 1)
    return max(t.decompose(), key=lambda m: m.volume())


def straight_end(t, sx):
    """the seam end made straight: the single P3's tray turns its corner from |x| 94.5 (panel frame), 1.35 mm before the
    seam (96), which dipped the walls, the lip and the back plate by up to 0.08 outside and more inside. Everything past
    STRAIGHT_X toward the seam is replaced by a 1 mm slab inboard of it (walls, back plate, lip; no louver or pad reaches
    it, but B's top inner post foot grazes it: a 1.4 mm2 ridge along the back plate's inside, harmless), run on past the cut"""
    xs = sx * STRAIGHT_X
    c = xs - sx * 1.0                                          # a 1 mm slab inboard of xs, stretched outward about its inner face:
    slab = t ^ (box(c, xs, -50, 200, -50, 200) if sx > 0 else box(xs, c, -50, 200, -50, 200))   # its face there is
    k = (PANEL_CX + 2.0 - abs(c))                              # the kept part's cut face, vertex for vertex
    run = slab.translate([-c, 0, 0]).scale([k, 1, 1]).translate([c, 0, 0])
    keep = box(-400, c, -50, 200, -50, 200) if sx > 0 else box(c, 400, -50, 200, -50, 200)
    return (t ^ keep) + run


def joint():
    """(adds to A, cuts in A, cuts in B, screw ys), case frame: A's top and bottom walls run on inside B's as solid tongues,
    TONGUE_T thick, TONGUE_CL clear of B's wall, behind the panel and in front of the louver band. Their back edge (the
    print's underside: both halves print back-down) climbs 45 deg from A's end, so a tongue builds on itself with nothing
    under it. Two M3 x 10 flat heads each, through B's wall from outside, flush (under the walnut), into inserts set in
    the tongue's outer face. No bosses: the tongue is thick enough for the insert and the screw's tip"""
    global LEG_Y0, LEG_Y1
    cl, g = TONGUE_CL, CH_GAP / 2
    LEG_Y0 = S.PB + 1.0
    LEG_Y1 = DR.Y1 - DR.LV_DEPTH - 1.5 - 0.5
    x0, x1 = -g - TONGUE_ROOT, g + TONGUE
    adds, cut_a, cut_b = [], [], []
    ys = TONGUE_YS
    for sx_, y in TONGUE_SCREWS:
        xm = g + sx_
        assert y - INS_D / 2 - 1.5 >= LEG_Y0 and y + INS_D / 2 + 1.5 <= LEG_Y1 - (xm + INS_D / 2 + g), (sx_, y)
    for sz in (1, -1):
        zw = S.ZIN1 if sz > 0 else S.ZIN0                       # the wall's inner face
        za, zb = zw - sz * cl, zw - sz * (cl + TONGUE_T)       # the tongue's outer and inner face
        lap = [(x0, LEG_Y0), (x1, LEG_Y0), (x1, LEG_Y1 - (x1 + g)), (-g, LEG_Y1), (x0, LEG_Y1)]
        adds.append(along_z(lap, *sorted((za, zb))))
        adds.append(along_z([(x0, LEG_Y0), (-g, LEG_Y0), (-g, DR.Y1 - DR.LV_DEPTH + 0.5), (x0, DR.Y1 - DR.LV_DEPTH + 0.5)], *sorted((zw + sz * 0.01, zb))))
        # the root, in A, runs back into the louver band (solid there): it stands on it in the print
        for sx_, y in TONGUE_SCREWS:
            xm = g + sx_
            cut_a.append(cyl_z(xm, y, *sorted((za - sz * INS_DEPTH, za + sz * 0.01)), INS_D, 32))
            cut_a.append(cyl_z(xm, y, *sorted((zb - sz * 1.0, za + sz * 0.01)), INS_RELIEF, 32))
            zo = zw + sz * DR.TRAY_WT
            cut_b.append(cyl_z(xm, y, *sorted((zw - sz * 1.0, zo + sz * 1.0)), S.SKIN_CL_D, 32))
            cs = Manifold.cylinder(S.CSK_K + 0.01, S.SKIN_CL_D / 2, S.CSK_D / 2 + 0.01, 48)
            cut_b.append(cs.translate([xm, y, zo - S.CSK_K]) if sz > 0 else cs.mirror([0, 0, 1]).translate([xm, y, zo + S.CSK_K]))
    u = lambda l: Manifold.batch_boolean(l, ADD)
    return u(adds), u(cut_a), u(cut_b), ys


def joint_screws(ys=None):
    """the four M3 x 10 flat heads (DIN 7991), seated flush in B's countersinks"""
    g = CH_GAP / 2
    out = []
    for sx_, y in TONGUE_SCREWS:
        xm = g + sx_
        for zo, sz in ((S.ZO1, 1), (S.ZO0, -1)):
            m = Manifold.cylinder(CSK_HEAD_K, 1.5, 3.0 - 0.02, 32).translate([0, 0, -CSK_HEAD_K]) + Manifold.cylinder(10.0, 1.5, 1.5, 24).translate([0, 0, -10.0])
            out.append((m if sz > 0 else m.mirror([0, 0, 1])).translate([xm, y, zo]))
    return Manifold.batch_boolean(out, ADD)


def insert_bodies():
    """the four inserts as set (INS_RECESS under the tongue's outer face, 4 long, 5.0 round)"""
    g = CH_GAP / 2
    out = []
    for sx_, y in TONGUE_SCREWS:
        for zw, sz in ((S.ZIN1, 1), (S.ZIN0, -1)):
            za = zw - sz * TONGUE_CL
            out.append(cyl_z(g + sx_, y, *sorted((za - sz * INS_RECESS, za - sz * (INS_RECESS + 4.0))), 4.4, 32))
    return Manifold.batch_boolean(out, ADD)


# The knuckles on the back plate (Nov 27: the P4 V6's, p4v55.knuckles, on this chassis; they replace a strap screwed on
# outside). A's plate carries blocks that reach KN_BLOCK past the seam, on the print bed; B's plate is notched for each
# and bridges over it between two piers. One M3 x 10 flat head from the back through each block into an insert pressed
# into the bridge's underside (through the notch, before the halves are joined), its head flush. They tie the halves at
# the back, 15-30 mm behind the tongues' screws: the couple against bending in plan the tongues alone lacked.
# (z, block half height, pier). Two, not the P4's three: the P3's back is 96 tall, and between the inner posts (to z 32.2
# and from 81) and the ribbons crossing the seam at mid height (z ~49 to 69, in front of the bridges) there is room for two
KNUCKLES = ((40.5, 4.5, 2.5), (72.7, 4.5, 2.5))
KN_BLOCK, KN_CL, KN_GAP = 9.0, 0.2, 0.5      # reach past the seam; clearance beside a block; block to bridge (v6.KN_GAP)
KN_END = 0.8                                 # the notch's end, past a block's tip (Nov 29: was KN_CL. The first print's halves sat
                                             # ~1 mm apart, wider at the back: the tips bottomed. Tip and notch end both print on the
                                             # bed and flare, and 0.2 closed 0.1 before the seam faces did even as drawn)
KN_Y1 = DR.Y1 - 4.0                          # the blocks' inner face: 4 mm blocks (the 2 mm plate and 2 more)
KN_ROOF = KN_Y1 - KN_GAP                     # the bridges' underside
KN_Y0 = KN_ROOF - INS_DEPTH                  # ... and their front face: the insert's hole runs through
KN_SCREW_X = KN_BLOCK / 2 + 0.3
KN_FLARE = 0.4                               # check: with the seam faces shut, the tips still have this much room


def knuckles():
    """(A adds, A cuts, B adds, B cuts), case frame: p4v55.knuckles() with inserts, about the seam at x = 0"""
    la, lc, ra, rc = [], [], [], []
    xs, lh, g = KN_SCREW_X, DR.BRIDGE_LH, CH_GAP / 2
    for zc, hz, pier in KNUCKLES:
        la.append(box(-8.0, KN_BLOCK, KN_Y1, DR.Y1, zc - hz, zc + hz))
        lc.append(cyl_y(xs, zc, KN_Y1 - 1, DR.Y1 + 1, S.SKIN_CL_D, 32))
        lc.append(Manifold.cylinder(S.CSK_K + 0.01, S.SKIN_CL_D / 2, S.CSK_D / 2 + 0.01, 48).rotate([-90, 0, 0]).translate([xs, DR.Y1 - S.CSK_K, zc]))
        z0, z1 = zc - hz - KN_CL, zc + hz + KN_CL
        cav = box(-0.01, KN_BLOCK + KN_END, KN_ROOF, DR.Y1 + 0.01, z0, z1)
        ra.append(box(g, KN_BLOCK + KN_END + 2.0, KN_Y0, DR.Y0 + 0.01, z0 - pier, z1 + pier) - cav)
        rc.append(cav)
        r = INS_D / 2
        rc.append(cyl_y(xs, zc, KN_Y0 - 1, KN_ROOF - INS_DEPTH + 0.01, INS_RELIEF, 32))       # room for the screw's tip
        rc.append(cyl_y(xs, zc, KN_ROOF - INS_DEPTH, KN_ROOF - 2 * lh + 0.01, INS_D, 32))     # the insert
        rc.append(box(xs - r, xs + r, KN_ROOF - lh, KN_ROOF + 0.01, z0 - 0.01, z1 + 0.01))    # layer 1: strands pier to pier
        rc.append(box(xs - r, xs + r, KN_ROOF - 2 * lh, KN_ROOF - lh + 0.01, zc - r, zc + r)) # layer 2: across them
    u = lambda l: Manifold.batch_boolean(l, ADD)
    return u(la), u(lc), u(ra), u(rc)


def knuckle_screws():
    return Manifold.batch_boolean([Manifold.cylinder(CSK_HEAD_K, 1.5, 3.0 - 0.02, 32).rotate([-90, 0, 0]).translate([KN_SCREW_X, DR.Y1 - CSK_HEAD_K, zc])
                                   + cyl_y(KN_SCREW_X, zc, DR.Y1 - 10.0, DR.Y1, 3.0, 24) for zc, _, _ in KNUCKLES], ADD)


def knuckle_inserts():
    """as set: INS_RECESS above the bridge's underside, 4 long"""
    return Manifold.batch_boolean([cyl_y(KN_SCREW_X, zc, KN_ROOF - INS_RECESS - 4.0, KN_ROOF - INS_RECESS, 4.4, 32) for zc, _, _ in KNUCKLES], ADD)


# The cleats (Nov 27): the P4 V6's (p4.py, Nov 17) on this back. A 60 deg bevel (about 17 mm of lift to unhook, V5's 45
# deg: 10), pockets in the wall cleat's wall face, a flat counterbore wide enough for a flanged head, two wall screws.
# The stop: the P4's wall cleat has one outside each end of its single case cleat. Here the two case cleats (x 21 to 171
# each side) run past the wall cleat's ends, so the stop is one block between their inner ends: plugging in the USB-C at
# the right end pushes the bar toward -x and the right case cleat's inner end lands on it; pulling the plug, the left one's.
# Review, Nov 27 (independent, of the 220 mm cleat with screws at +/-95, z 42): the mechanism is right and safe (about 1 kg
# hung), but the cleat ended 51 mm short of the knob, so a firm press there (about 2.2 x the weight) rocked the bar on the
# cleat's end; its screws sat 12 mm above its bottom edge, poor leverage for the anchors; and 0.5 at the stop was tight
# for hanging blind. So: 300 mm long (rocks at about 13.6 x the weight; it prints on the bed's diagonal, as the P4's
# walnut halves do), screws at +/-135 and one at the centre for a stud, at z WALL_SCREW_Z, and 0.8 at the stop.
CLEAT_BEVEL = 60.0
CLEAT_STOP = (0.8, 5.0)            # clearance to each case cleat's inner end, lead-in
CLEAT_POCKETS = (8.0, 4.0)         # depth (of 12), rib
WALL_CLEAT_HW, WALL_CLEAT_XS = 150.0, (-135.0, 0.0, 135.0)
# The USB-C cable (Nov 27): from a right-angle plug at the right end it turns back to the wall, runs behind the bar (12 mm
# between the back plate and the wall, 8 behind the walnut's rim) and into a channel in the wall cleat's wall face: under
# the screws, through the pockets' ribs, the cleat's full length, with slots down through its floor where the cable can
# drop (or it runs on out of the left end). Laid in before the cleat is screwed to the wall; the wall closes it. Hooks
# under the cleat's bottom edge were drawn first: the walnut's bottom rim sweeps that space as the bar is lifted on and
# off, and they could not print without supports. The channel is a groove in the face that prints upward.
CABLE_CH = (5.0, 6.5, 6.5)         # the channel: its floor this far above the cleat's bottom edge, its height, its depth from the wall
CABLE_D = 5.5                      # the thickest cable it is checked for
CABLE_EXITS = (-110.0, -25.0, 25.0, 110.0)   # x of the slots down through the floor (7 wide)
WALL_SCREW_Z = 50.0                # the wall screws' height (cleat.py's default: 42.2, the middle of the wall face): 20 mm above the bottom edge


def cleats():
    """(case cleat in its panel's frame, wall cleat in the case frame)"""
    import cleat as CLT
    CLT.BEVEL_DEG, CLT.WALL_STOPS, CLT.WALL_POCKETS, CLT.CBORE_D = CLEAT_BEVEL, None, CLEAT_POCKETS, 7.4
    CLT.wall_screws = lambda xs=None: [(x, WALL_SCREW_Z) for x in (WALL_CLEAT_XS if xs is None else xs)]
    assert WALL_SCREW_Z + CLT.WS_D / 2 + 1.5 <= CLT.ZB - CLT.drop(), 'the wall screws come out through the bevel'
    wc = CLT.wall_cleat(hw=WALL_CLEAT_HW, xs=list(WALL_CLEAT_XS))
    cl, lead = CLEAT_STOP
    xe = PANEL_CX - DR.CLEAT_HW - cl                                  # the stop's faces, +/- this
    ztop = CLT.ZB - CLT.tip_z()
    v = CLT.poly([(CLT.YW, CLT.ZB - CLT.drop() - 0.01), (DR.Y1 + CLT.TIP - 0.01, ztop), (CLT.YW, ztop)])   # the V above the bevel
    blk = CLT.prism_x(v, -xe, xe)
    w = Manifold.extrude(CLT.poly([(0, 0), (lead, 0), (0, -lead)]), 3 * CLT.T).rotate([90, 0, 0]).translate([0, CLT.YW + CLT.T, ztop + 0.01])
    blk = blk - w.translate([-xe, 0, 0]).mirror([1, 0, 0]) - w.translate([-xe, 0, 0])   # its faces lean away from the cleats toward the top
    z0, zh, dp = CABLE_CH
    za = CLT.ZW0 + z0
    assert za + zh + 3.0 <= WALL_SCREW_Z - CLT.WS_D / 2, 'the cable channel reaches the wall screws'
    cut = [box(-WALL_CLEAT_HW - 1, WALL_CLEAT_HW + 1, CLT.YW - dp, CLT.YW + 1, za, za + zh)]
    cut += [box(x - 3.5, x + 3.5, CLT.YW - dp, CLT.YW + 1, CLT.ZW0 - 1, za + 0.01) for x in CABLE_EXITS]
    return CLT.case_cleat(), (wc + blk) - Manifold.batch_boolean(cut, ADD), CLT


def cable(exit_x):
    """a CABLE_D cable from the right end behind the bar, along the channel and down the slot at exit_x"""
    import cleat as CLT
    z0, zh, dp = CABLE_CH
    y, z = CLT.YW - CABLE_D / 2 - 0.3, CLT.ZW0 + z0 + zh / 2
    run = Manifold.cylinder(PANEL_CX + BORE_HX + 4.0 - exit_x, CABLE_D / 2, CABLE_D / 2, 24).rotate([0, 90, 0]).translate([exit_x, y, z])
    return run + cyl_z(exit_x, y, -5.0, z, CABLE_D, 24)


def turn(m):
    """the single's (turned) panel frame to an un-turned panel: 180 deg about the case's depth axis through its centre"""
    return m.rotate([0, 180, 0]).translate([0, 0, 2 * ZC])


def load(path):
    t = trimesh.load(path)
    return Manifold(Mesh(vert_properties=np.asarray(t.vertices, np.float32), tri_verts=np.asarray(t.faces, np.uint32)))


def standoffs_side(side):
    """the six standoffs and washers for a panel, the inner corners' SPLICE_T further back (on the plate)"""
    af = S.STANDOFF_AF / math.sqrt(3)
    corners = A_CORNERS
    ins = list(INS)
    out = []
    for x, z in ins:
        dy = SPLICE_T if ((x, z) in corners and inner((x, z), side)) else 0.0
        out.append(Manifold.cylinder(S.STANDOFF_L, af, af, 6).rotate([-90, 0, 0]).translate([x, S.PB + dy, ZC + z]))
        out.append(cyl_y(x, ZC + z, S.PB + dy + S.STANDOFF_L, S.PB + dy + S.STANDOFF_L + S.WASHER_T, 7.0, 32))
    return Manifold.batch_boolean(out, ADD)


def back_screws_side(side):
    corners = A_CORNERS
    ins = list(INS)
    out = []
    for x, z in ins:
        dy = SPLICE_T if ((x, z) in corners and inner((x, z), side)) else 0.0
        seat = S.BOSS_Y + dy - S.WASHER_REC[1] + P3.SO_FLOOR
        out.append(cyl_y(x, ZC + z, seat - 8.0, seat, 3.0, 24) + cyl_y(x, ZC + z, seat, seat + 1.65, 6.9, 32))
    return Manifold.batch_boolean(out, ADD)


PANEL_TURNED = {'A': False, 'B': False}    # how each panel sits (Dec 10: both the normal way up)


def place_panel(m, side):
    """something drawn in the single P3 V6's (turned) panel frame, placed on panel A or B as it sits"""
    m = m if PANEL_TURNED[side] else turn(m)
    return m.translate([-PANEL_CX if side == 'A' else PANEL_CX, 0, 0])


def panel_inserts(side):
    """the panel's six inserts in the case frame, as the panel sits (independent of the chassis's post lists)"""
    cx = -PANEL_CX if side == 'A' else PANEL_CX
    return [(cx + (x if PANEL_TURNED[side] else -x), z if PANEL_TURNED[side] else -z) for x, z in DR.INSERTS]


def build(fr):
    a = chassis_half('A').translate([-PANEL_CX, 0, 0]) ^ box(-500, -CH_GAP / 2, -50, 200, -50, 200)
    b = chassis_half('B').translate([PANEL_CX, 0, 0]) ^ box(CH_GAP / 2, 500, -50, 200, -50, 200)
    big = lambda m: max(m.decompose(), key=lambda q: q.volume())
    a, b = big(a), big(b)
    j_add, j_cut_a, j_cut_b, ys = joint()
    pre_b = b
    kl_add, kl_cut, kr_add, kr_cut = knuckles()
    inside_plate = box(-400, 400, -50, DR.Y0 - 0.02, -50, 200)        # what the knuckles add in front of the back plates
    kn_hit = ((kl_add ^ inside_plate) ^ a).volume() + ((kr_add ^ inside_plate) ^ (b + j_add)).volume()
    a = big((a + j_add + kl_add) - j_cut_a - kl_cut)
    b = big(((b - kr_cut) + kr_add) - j_cut_b - kr_cut)
    B = lambda m: m.translate([PANEL_CX, 0, 0])
    A = lambda m: turn(m).translate([-PANEL_CX, 0, 0])
    sa, sb = load(f'{fr}/sleeve-A.stl'), load(f'{fr}/sleeve-B.stl')
    P = dict(chassis_a=a, chassis_b=b, sleeve_a=sa, sleeve_b=sb, joint_add=j_add, joint_in_b=(j_add ^ pre_b).volume(), ys=ys,
             panel=place_panel(S.panel_p3(), 'A') + place_panel(S.panel_p3(), 'B'), plug_b=place_panel(S.data_plug(), 'B'),
             diffuser=load(f'{fr}/diffuser-A.stl') + load(f'{fr}/diffuser-B.stl'), diffuser_ab=(load(f'{fr}/diffuser-A.stl'), load(f'{fr}/diffuser-B.stl')),
             diffuser3=load(f'{fr}/diffuser3-A.stl') + load(f'{fr}/diffuser3-B.stl'),
             splice=load(f'{fr}/splice-top.stl') + load(f'{fr}/splice-bot.stl'), keys=load(f'{fr}/keys.stl'),
             standoffs=standoffs_side('A').translate([-PANEL_CX, 0, 0]) + B(standoffs_side('B')),
             encoder=B(S.encoder()), collar=B(S.collar()), plain_collar=B(S.plain_collar()),
             s3=B(DR.s3_envelope()), sensor=B(DR.sensor_envelope() + DR.sensor_plugs()), sled=B(DR.sled()),
             back=back_screws_side('A').translate([-PANEL_CX, 0, 0]) + B(back_screws_side('B')),
             jscrews=joint_screws(), kn_screws=knuckle_screws(), kn_adds=(kl_add + kr_add) ^ inside_plate, kn_hit=kn_hit)
    u = S.under_screws(face=-THICK)                            # the two from below, per half (the sleeve's face THICK lower)
    P['under'] = u.translate([-PANEL_CX, 0, 0]) + B(u)
    return P


def check(P, sk):
    v = lambda a, b: round((a ^ b).volume(), 2)
    ca, cb, sa, sb = P['chassis_a'], P['chassis_b'], P['sleeve_a'], P['sleeve_b']
    ch, sl = ca + cb, sa + sb
    pan, dif, so, spl, enc = P['panel'], P['diffuser'], P['standoffs'], P['splice'], P['encoder']
    s3, sen, sled = P['s3'], P['sensor'], P['sled']
    inside = pan + dif + so + spl
    rows = []
    # Dec 10: the posts and standoffs are drawn from one list, so no other row could see them off the panel's inserts (the
    # first build's chassis B was 180 deg off). This one compares them with the panel as it sits, worked out on its own.
    off = 0.0
    for side, cx in (('A', -PANEL_CX), ('B', PANEL_CX)):
        posts = [(cx + x, z) for x, z in A_CORNERS + A_CENTRE]
        ins = panel_inserts(side)
        off = max([off] + [min(math.hypot(px - ix, pz - iz) for ix, iz in ins) for px, pz in posts] + [0.0 if len(posts) == len(ins) else 9.0])
    rows.append((f'posts and standoffs on the panels\' inserts, both panels the normal way up (worst {off:.2f} off; 0.05 or less)', 0.0 if off <= 0.05 else round(off, 2)))
    gap = s3.min_gap(P['plug_b'], 5.0)
    rows.append((f'S3 seated / the ribbon plug on panel B\'s data-in under it: {gap:.2f} clear (1.0 or more; the plug {S.PLUG_H:g} tall is ASSUMED)', 0.0 if gap >= 1.0 else round(1.0 - gap, 2)))
    rows.append(('S3 seated / panels', v(s3, pan)))
    for n, m, want in (('chassis A', ca, DR.Y1), ('chassis B', cb, DR.Y1), ('sleeve A', sa, D), ('sleeve B', sb, D)):
        bb = m.bounding_box()
        rows.append((f'{n} on the bed (its back at {bb[4]:.3f}) and on the X2D ({bb[3] - bb[0]:.1f} x {bb[5] - bb[2]:.1f})',
                     round(abs(bb[4] - want) * 100, 2) + (0 if max(bb[3] - bb[0], bb[5] - bb[2]) <= 250 else 1)))
    for n, s_, c_ in (('A', sa, ca), ('B', sb, cb)):
        rows.append((f'sleeve {n} / chassis as drawn (V6.1: the lips {S.SEAT_FWD:g} off the seat, the diffusers on the rim)', v(s_, ch)))
        rows.append((f'chassis {n} {S.Y_FWD:g} forward / sleeve {n}: free', v(c_.translate([0, -S.Y_FWD, 0]), s_)))
        rows.append((f'chassis {n} {S.Y_FWD + 0.1:g} forward / sleeve {n}: its lip meets the seat (> 0)', 0.0 if v(c_.translate([0, -S.Y_FWD - 0.1, 0]), s_) > 0.2 else 1.0))
    rows.append(('walnut halves, butted at the seam', v(sa, sb)))
    if S.C.TINT:                                                # the tint sheet: one piece across both panels (tint_sheet.py)
        TS, thx = S.tint_sheet(), PANEL_CX + BORE_HX - S.C.TINT_C
        rows += TS.rows(sl, dif, S.RIM_GAP, hx=thx)
        rows.append(('tint sheet / panels, splice plates, standoffs, chassis', v(TS.sheet(hx=thx), inside + ch)))
    u = sk['underside']
    rows.append((f'bumper recesses at x +/-{abs(u["feet"][0][0]):g}: {u["foot_label"]} from a label recess (1.0 or more), {u["foot_csk"]} from a countersink or its slot (2.0 or more)',
                 0.0 if u['foot_label'] >= 1.0 and u['foot_csk'] >= 2.0 else 1.0))
    rows.append((f'label recesses, one per half: {u["label_seam"]} from the seam (5 or more: clear of its groove and land), {u["label_front"]} behind the bottom face\'s front edge (1.5 or more), {u["label_csk"]} from a countersink (2.0 or more)',
                 0.0 if u['label_seam'] >= 5.0 and u['label_front'] >= 1.5 and u['label_csk'] >= 2.0 else 1.0))
    thin = None
    for q in u['labels']:                                              # walnut left under each recess, over the seam key and beside it
        for x0, x1 in ((max(q[1], -u['key_hx']) + 1, min(q[3], u['key_hx']) - 1), (max(q[1], u['key_hx']) + 1, q[3] - 1), (q[1] + 1, min(q[3], -u['key_hx']) - 1)):
            if x1 - x0 < 2:
                continue
            t = (box(x0, x1, q[2] + 2, q[4] - 2, -1 - THICK, 3.2) ^ sl).volume() / ((x1 - x0) * (q[4] - q[2] - 4))
            thin = t if thin is None else min(thin, t)
    rows.append((f'walnut left under the label recesses: {thin:.2f} at its thinnest, over the seam key ({LABEL_WALL} or more)', 0.0 if thin >= LABEL_WALL - 0.01 else 1.0))
    lab = [box(q[1] + 2, q[3] - 2, q[2] + 2, q[4] - 2, 0.05 - THICK, 0.3 - THICK) for q in u['labels']]
    rows.append(('label recesses are cut (a 0.3 slab in each, clear of walnut)', v(Manifold.batch_boolean(lab, ADD), sl)))
    ft = [cyl_z(fx, fy, 0.05 - THICK, 1.3 - THICK, 12.7, 32) for fx, fy in u['feet']]
    rows.append(('bumper recesses are cut (a 12.7 peg in each, clear of walnut)', v(Manifold.batch_boolean(ft, ADD), sl)))
    rows += S.under_rows(sl, ch, v, face=-THICK, holes=HOLES)       # V6.1: the counterbores, their ranges, the flange's cover, the thread
    plg = S.usb_housing().translate([PANEL_CX, 0, 0])
    rows += S.float_rows(sl + P['plain_collar'] + enc + P['keys'], ch + P['s3'] + P['sensor'] + P['sled'] + P['back'], plg, v)
    ks, ki, kn = P['kn_screws'], knuckle_inserts(), P['kn_adds']
    rows.append(('knuckles (inside the back plates) / chassis before they were added, panels, standoffs, splice plates, S3, sensor, sled, encoder',
                 round(P['kn_hit'] + (kn ^ (pan + so + spl + s3 + sen + sled + enc)).volume(), 2)))
    rows.append(('knuckle screws (DIN 7991 heads) / chassis outside the inserts, back screws', v(ks - ki, ch + P['back'])))
    rows.append(('knuckle inserts, set 0.2 in / chassis (their holes)', v(ki, ch)))
    eng = (ks ^ ki).volume() / (math.pi * 1.5 ** 2) / len(KNUCKLES)
    rows.append((f'knuckle screws: {eng:.2f} mm in each insert (3.5 or more)', 0.0 if eng >= 3.5 else round(3.5 - eng, 2)))
    bk = ca.bounding_box()[4]
    rows.append((f'knuckle blocks on the bed with the plate (A\'s back {bk:.3f})', round(abs(bk - DR.Y1) * 100, 2)))
    rows.append(('chassis A slid out along the bar (0.5-30 mm) / chassis B: tongues and knuckles go together that way',
                 round(max(v(ca.translate([-q, 0, 0]), cb) for q in (0.5, 1, 2, 4, 6, 8, 10, 14, 18, 24, 30)), 2)))
    blocks = ca ^ box(CH_GAP / 2 + 0.01, 400, KN_Y1 - 0.01, 200, -50, 200)      # A past B's seam face, behind the tongues: the blocks
    rows.append((f'knuckle blocks pushed {CH_GAP + KN_FLARE:.1f} into B (seam faces shut, {KN_FLARE} of first-layer flare at the tips) / chassis B: '
                 'the seam faces stop the halves, not the blocks\' tips', 1.0 if blocks.volume() < 1.0 else v(blocks.translate([CH_GAP + KN_FLARE, 0, 0]), cb)))
    keys = P['keys']
    rows.append(('seam keys / chassis', v(keys, ch)))
    rows.append(('seam keys / walnut (in their rebates)', v(keys, sl)))
    rows.append((f'seam keys: each half holds them ({v(keys, sa.translate([0, 0, 0.3])) > 0} / {v(keys, sb.translate([0, 0, 0.3])) > 0}: a 0.3 step at the seam hits)', 0.0 if v(keys, sa.translate([0, 0, 0.3])) > 0 and v(keys, sb.translate([0, 0, 0.3])) > 0 else 1.0))
    cg = ca.min_gap(cb, 2.0)
    rows.append((f'chassis A / B, joined: nearest {cg:.2f} (0.1 or more)', 0.0 if cg >= 0.1 else round(0.15 - cg, 2)))
    rows.append(('the joint\'s tongues and lap / chassis B before its cuts (they sit in clear space)', round(P['joint_in_b'], 2)))
    js, ins = P['jscrews'], insert_bodies()
    rows.append(('joint screws (DIN 7991 heads) / chassis B (holes and countersinks open)', v(js, cb)))
    rows.append(('joint screws / chassis A, outside the inserts (insert holes and reliefs open)', v(js - ins.translate([0, 0, 0]), ca)))
    rows.append(('inserts, set 0.2 under / chassis A, B (their holes)', v(ins, ca + cb)))
    rows.append(('joint screws / walnut, panels, splice plates, S3, sensor', v(js, sl + pan + spl + s3 + sen)))
    eng = (js ^ ins).volume() / (math.pi * 1.5 ** 2) / 4                 # mm of thread per screw inside its insert
    rows.append((f'joint screws: {eng:.2f} mm in each insert (3.5 or more of its 4)', 0.0 if eng >= 3.5 else round(3.5 - eng, 2)))
    tip = min(abs(S.ZO1 - 10.0 - (S.ZIN1 - TONGUE_CL - TONGUE_T)), abs(S.ZO0 + 10.0 - (S.ZIN0 + TONGUE_CL + TONGUE_T)))
    rows.append((f'joint screws\' tips {tip:.2f} inside the tongue\'s inner face', 0.0 if S.ZO1 - 10.0 > S.ZIN1 - TONGUE_CL - TONGUE_T else 1.0))
    rows += [('chassis / panels', v(ch, pan)), ('chassis / diffusers', v(ch, dif)), ('sleeve / diffusers', v(sl, dif)),
             (f'the diffusers on the rim as drawn: {sl.min_gap(dif, 1.0):.3f} (under 0.02)', 0.0 if sl.min_gap(dif, 1.0) < 0.02 else 1.0),
             ('sleeve 0.05 further back / diffusers: the rim bears on both flanges (> 0 on each)', 0.0 if min(v(sl.translate([0, 0.05, 0]), d_) for d_ in P['diffuser_ab']) > 0.01 else 1.0),
             ('diffusers 0.25 further back / chassis', v(dif.translate([0, 0.25, 0]), ch)),
             ('chassis / standoffs', v(ch, so)), ('chassis / splice plates', v(ch, spl)),
             ('splice plates / standoffs', v(spl, so)), ('splice plates / panels', v(spl, pan)),
             ('chassis / sensor and plugs', v(ch, sen)), ('chassis / sled', v(ch, sled)),
             ('chassis / encoder and its plug, seated', v(ch, enc)),
             ('collar, less its crush ribs / sleeve, chassis, encoder', v(P['plain_collar'], sl + ch + enc)),
             ('encoder / panels, S3, sensor, sled, splice plates', v(enc, pan + s3 + sen + sled + spl)),
             ('screws from below / sleeve and chassis, as drawn', v(P['under'], ch + sl)),
             ('back screws / chassis (holes open; the posts\' bridge layers at both seat depths aside)',
              v(P['back'], ch - Manifold.batch_boolean([box(-400, 400, sd - 0.01, sd + 0.03, -5, H + 5) for sd in
                                                         (S.BOSS_Y - S.WASHER_REC[1] + P3.SO_FLOOR, S.BOSS_Y + SPLICE_T - S.WASHER_REC[1] + P3.SO_FLOOR)], ADD))),
             ('back screws / panels, S3, sensor, encoder', v(P['back'], pan + s3 + sen + enc))]
    # the ways in: the panel pair (spliced) into both halves, then the joined chassis past the hung encoder
    steps = (0.3, 0.5, 1, 1.5, 2, 3, 4, 6, 8, 12, 16, 24, 32, 40, 50, 60, 70)
    rows.append(('panel pair, standoffs, splice plates, diffusers into the walnut first (0.3-70 out)', round(max(v(inside.translate([0, q, 0]), sl) for q in steps), 2)))
    cha = ch + s3 + sen + sled
    rows.append(('joined chassis sliding in past the encoder and the seated panels (0.3-70 out)', round(max(v(cha.translate([0, q, 0]), sl + P['collar'] + enc + inside) for q in steps), 2)))
    rows.append((f'encoder {S.LEDGE_GAP + 0.1:.1f} lower (a knob press) / chassis: the ledges take it (> 0)', 0.0 if v(enc.translate([0, 0, -S.LEDGE_GAP - 0.1]), ch) > 0.05 else 1.0))
    for n, s_, c_, sx in (('A', sa, ca, -1), ('B', sb, cb, 1)):
        xr = PANEL_CX + BORE_HX - BORE_R + 0.5               # the relieved outer end (end_relief)
        reg = box(xr, 400, -5, D + 5, -5, H + 5) if sx > 0 else box(-400, -xr, -5, D + 5, -5, H + 5)
        eg = (c_ ^ reg).min_gap(s_, 1.0)
        rows.append((f'half {n}: lip round the outer end {eg:.2f} off the seat (0.1 or more: placed by its screws)', 0.0 if eg >= 0.1 else round(0.15 - eg, 2)))
    for n, m in (('A', ca), ('B', cb)):
        va = S.vent_area(m.translate([PANEL_CX if n == 'A' else -PANEL_CX, 0, 0]))
        rows.append((f'louvers, half {n}: {va:.0f} mm2 (the single P3 V6: 2376; at least {S.VENT_MIN:.0f} less the cut ends)', 0.0 if va >= S.VENT_MIN - 150 else round(S.VENT_MIN - va, 1)))
    w = sk['seam_walls']
    rows.append((f'diffuser seam: a full grid wall on each half (solid A {w["A"]}, B {w["B"]})', 0.0 if min(w.values()) >= 0.98 and sk['split'] else 1.0))
    # the three-part diffuser halves (p3x2-v6-diffuser3-*): the same fit rows as the two-colour halves above
    d3, t3 = P['diffuser3'], sk['tint']
    rows += [('chassis / three-part diffusers', v(ch, d3)), ('sleeve / three-part diffusers', v(sl, d3)),
             (f'three-part diffusers: their stack {t3["deeper"]:+.2f} deeper than the two-colour, so, on the rim, the chassis sits that much '
              f'further back: inside its range ({S.Y_BACK:g}; drawn riding on the panel, {d3.min_gap(sl, 1.0):.3f} from the rim)',
              0.0 if abs(t3['deeper']) <= min(S.Y_FWD, S.Y_BACK) - 0.2 else 1.0),
             ('three-part diffusers 0.25 further back / chassis', v(d3.translate([0, 0.25, 0]), ch)),
             ('panel pair, standoffs, splice plates, three-part diffusers into the walnut first (0.3-70 out)',
              round(max(v((pan + d3 + so + spl).translate([0, q, 0]), sl) for q in steps), 2))]
    w3 = sk['seam_walls3']
    rows.append((f'three-part diffuser seam: a full grid wall on each half (solid A {w3["A"]}, B {w3["B"]})', 0.0 if min(w3.values()) >= 0.98 else 1.0))
    # the gray-only diffuser halves (p3x2-v6-diffuser-gray2-*): the two-colour halves with the cells' face 0.2 thicker and no
    # other difference, so the fit rows above are theirs too
    g2, w2 = sk['gray2'], sk['seam_walls2']
    for n in ('A', 'B'):
        q = g2[n]
        ok = q['missing'] < 0.01 and q['elsewhere'] < 0.01 and q['added'] > 0 and abs(g2['deeper']) < 1e-6
        rows.append((f'gray-only diffuser {n}: the two-colour half plus {q["added"]} mm3 of face in the cells (z {g2["base_face"]}-{g2["face"]}), '
                     f'nothing added elsewhere ({q["elsewhere"]}) or removed ({q["missing"]}), stack {g2["deeper"]:+.2f}', 0.0 if ok else 1.0))
    rows.append((f'gray-only diffuser seam: a full grid wall on each half (solid A {w2["A"]}, B {w2["B"]})', 0.0 if min(w2.values()) >= 0.98 else 1.0))
    return rows


if __name__ == '__main__':
    out = [x for x in sys.argv[1:] if not x.startswith('--')][0]
    fr = f'{out}/frames'
    sk = json.load(open(f'{fr}/skin.json'))
    assert abs(sk['yf'] - DR.YF) < 1e-6 and abs(sk['zc'] - ZC) < 1e-6 and abs(sk['y1'] - DR.Y1) < 1e-6, sk
    assert abs(sk['kx'] - (S.KX + PANEL_CX)) < 1e-6, (sk['kx'], S.KX)
    P = build(fr)

    def save(m, name, frame=None):
        mm = m.rotate([-90, 0, 0]); ref = (frame if frame is not None else m).rotate([-90, 0, 0])
        me = mm.to_mesh()
        t = trimesh.Trimesh(np.asarray(me.vert_properties)[:, :3], np.asarray(me.tri_verts)); t.merge_vertices()
        b = ref.bounding_box()
        t.apply_translation([-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]]); t.export(f'{out}/{name}.stl')
        print(f'{name}: {np.round(t.extents, 1).tolist()}, {m.volume() / 1000:.1f} cm3, {len(t.split(only_watertight=False))} body')
    save(P['chassis_a'], 'p3x2-v6-chassis-A-black')
    save(P['chassis_b'], 'p3x2-v6-chassis-B-black')
    reg = box(-30, 30, -50, 200, S.ZO1 - 14.0, H + 5)                # the seam coupon's chassis: both top walls, the tongue and its two screws
    save(P['chassis_a'] ^ reg, 'coupons/coupon-p3x2-v6-seam-chassis-A-black')
    save(P['chassis_b'] ^ reg, 'coupons/coupon-p3x2-v6-seam-chassis-B-black')
    save(DR.status_window().translate([PANEL_CX, 0, 0]), 'p3x2-v6-chassis-B-window-translucent', frame=P['chassis_b'])
    t = CO.export(CO.collar(), f'{out}/p3x2-v6-encoder-collar-pla.stl'); print('collar', np.round(t.extents, 1).tolist())
    me = DR.sled().to_mesh(); t = trimesh.Trimesh(np.asarray(me.vert_properties)[:, :3], np.asarray(me.tri_verts)); t.apply_translation(-t.bounds[0]); t.export(f'{out}/p3x2-v6-sensor-sled-black.stl')
    import shutil
    cc, wc, CLT = cleats()
    for m, n, rot in ((cc, 'cleat-case-black-x2', -90), (wc, 'cleat-wall-black', 90)):     # case cleat wall face down; wall cleat front face down
        me = m.rotate([rot, 0, 0]).to_mesh(); t = trimesh.Trimesh(np.asarray(me.vert_properties)[:, :3], np.asarray(me.tri_verts)); t.merge_vertices()
        if n.startswith('cleat-wall'):                             # 300 long: turned 45 deg on the plate, as it has to print
            t.apply_transform(trimesh.transformations.rotation_matrix(math.pi / 4, [0, 0, 1]))
        t.apply_translation(-t.bounds[0]); t.export(f'{out}/p3x2-v6-{n}.stl'); print(n, np.round(t.extents, 1).tolist())
    for a, b in (('bar-knob', 'knob-pla'), ('bar-boot-key', 'boot-key')):
        shutil.copyfile(os.path.join(HERE, '..', 'stl', a + '.stl'), os.path.join(out, f'p3x2-v6-{b}.stl'))
    # hung on the wall: both case cleats on the one wall cleat
    ccs = cc.translate([-PANEL_CX, 0, 0]) + cc.translate([PANEL_CX, 0, 0])
    hung = [P['kn_screws'], P['back'], P['chassis_a'], P['chassis_b'], P['sleeve_a'], P['sleeve_b'], ccs]
    seated = lambda dz=0.0, dx=0.0: round(sum((m.translate([dx, 0, dz]) ^ wc).volume() for m in hung), 2)
    rows = check(P, sk)
    rows.append(('case cleats / chassis, back and knuckle screws', round((ccs ^ (P['chassis_a'] + P['chassis_b'] + P['back'] + P['kn_screws'])).volume(), 2)))
    worst = max(round((cable(x) ^ (wc + ccs + P['chassis_a'] + P['chassis_b'] + P['sleeve_a'] + P['sleeve_b'] + P['back'])).volume(), 2) for x in CABLE_EXITS)
    rows.append((f'a {CABLE_D} mm cable from the right end, behind the bar, along the wall cleat\'s channel and down each slot / cleats, chassis, walnut', worst))
    rows.append((f'hung, 0.5 either way along the wall cleat: free', max(seated(dx=-0.5), seated(dx=0.5))))
    rows.append((f'hung, 1.5 either way along the wall cleat: on the stop (> 0 both ways)', 0.0 if min(seated(dx=-1.5), seated(dx=1.5)) > 1.0 else 1.0))
    wb = wc.bounding_box()
    rows.append((f'wall cleat {wb[3] - wb[0]:.0f} long, on the back between the louver bands (z {wb[2]:.1f} to {wb[5]:.1f}; {DR.CLEAT_ZBOT:.1f} to {DR.CLEAT_ZTOP:.1f} free)', 0.0 if wb[2] >= DR.CLEAT_ZBOT and wb[5] <= DR.CLEAT_ZTOP else 1.0))
    diag = ((wb[3] - wb[0]) + (wb[5] - wb[2])) / math.sqrt(2)
    rows.append((f'wall cleat on the bed\'s diagonal: needs a {diag:.0f} mm square (250 or less)', 0.0 if diag <= 250 else round(diag - 250, 1)))
    bh = max(P['back'].bounding_box()[4], P['kn_screws'].bounding_box()[4])
    rows.append((f'back and knuckle screw heads at or under the back plate\'s face ({bh - DR.Y1:+.2f})', 0.0 if bh <= DR.Y1 + 0.001 else round(bh - DR.Y1, 2)))
    rows.append(('wall cleat / everything hung', seated()))
    rows.append((f'lifted straight off the wall cleat (0.5 to {CLT.hook() + 6:.0f})', max(seated(q) for q in np.arange(0.5, CLT.hook() + 6.01, 0.5))))
    print(dict(case=[round(2 * sk['hw'], 1), round(sk['h'], 1), sk['d']], knob_x=sk['kx'], sensor_x=sk['sensor_x'], 
               tongue_y=(round(LEG_Y0, 2), round(LEG_Y1, 2)), joint_screws_y=[round(y, 1) for y in P['ys']]))
    hits = 0
    for name, val in rows:
        print(f'  {"ok  " if val < 0.05 else "HIT "} {name}: {val}')
        hits += val >= 0.05
    print('PASS' if not hits else f'FAIL ({hits})')
    sys.exit(1 if hits else 0)
