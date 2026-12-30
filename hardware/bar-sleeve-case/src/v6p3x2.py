"""V6.1 for the 128 x 32 P3 bar (two Waveshare P3 64x32 side by side, 384 x 96) (Dec 20, 2026; V6 draft 8 was Nov 27).
Units mm. Not printed.

    python3 v6p3x2.py ../stl/p3x2-v6      # the print set (p3x2-v6-*.stl, reused parts and coupons included) and the checks
    V6_SLEEVE_SHRINK=<k> python3 ...      # the walnut halves written 1 / (1 - k) larger across the bed: set it from the
                                          # right-end coupon (113.3 high as drawn at the 4 mm wall) BEFORE printing a sleeve
                                          # (the build's NOTE gives the height for the wall it built)

V6.1 (Dec 20; the owner: "nothing should have to be just right"; reviewed independently at each stage): v6p3.py's V6.1
(the seat the one depth datum, the diffusers RIM_GAP 0.4 behind the rim, no washers, flanged button heads in counterbores
underneath), and for the bar:
- **A chassis spine, split off the seam.** The two P3 V6 chassis are drawn as one and split at x +26 (SPLIT_X), not at
  the panel seam: the spine (x -201 to +25.25, 228 long on the bed) carries panel A and panel B's inner column; the right
  piece (+26.75 to +201, 176) the rest of panel B, the S3 and USB-C and the encoder. V6.0 put the walnut's
  seam, the panels' seam and the chassis's joint on one line at x 0 and joined the halves with knuckles and six screws
  (their 0.5 of air pulled panel A proud at the seam). Now nothing joins the pieces: both sit on the seat. Nothing mounted
  crosses the split (9.5 clear); the louver rows are blind 2.5 either side of it, so each cut face is one solid section.
- **No splice plates.** The spine holds both panels' inner corners: those four posts' holes are 4.4 along the rows and
  3.4 across (SEAM_HOLE), so the rows stay level across the seam (as the plates' 3.45 holes held them) while the panels
  butt. Every post's foot is at one height (V6.0's inner feet stood 1.6 back on the plates).
- **Underneath**: one locator along x, the right piece's x +50 (3.3 round), as V6.0's; -50 (+/-0.30), -142 (-0.60 to
  +0.30) and +142 (+/-0.30) are slots. The spine has no locator: it hangs on the panels' standoffs, and panel B is also
  on the right piece, so the panels and its slots place it (a second locator at -50 closed a loop through panel B with
  too little room: review, Dec 20). It may sit 0.85 closer to the right piece or 1.01 further off than drawn (split_shift), which
  the 1.5 split and the cleat stop's 1.5 on the spine's side take.
- **The rim 2.0 in from the bore on a 55 deg seat, all round** (V6.0: 45 deg, 1.2): 0.70 of a 45 deg seat's outward push
  on the walls, as V7's long edges. About 1,210 mm2 a half past 45 deg in the back-down print, none steeper than 56 deg:
  print the right-end coupon in PLA Matte first.
- **Seam keys 1 mm shorter** than their rebates (KEY_END 0.5 a side), so a key cannot hold the seam open.
- **Case cleats 130 long** (V6.0: 150), each centred on its panel's two cleat screws, so cleat B stays on the right
  piece; the cleat stop 1.5 clear of cleat A (it moves with the spine), 0.8 of B (V6.0: 0.8 both). **They print standing
  on end, with a brim** (Dec 21; the STL is exported that way), and their screw seats are 5.5 thick, as the 64's (Dec 29):
  see cleats().
- **V6_CHASSIS_SHRINK** writes the chassis pieces larger across the bed, as V6_SLEEVE_SHRINK does the walnut.
- The 4 mm wall stays the default (V6.1's first draft drew 5; V6P3X2_WALL=5.0 still builds stl/p3x2-v6-wall5).
Coupons: coupons/coupon-p3x2-v6-right-end-B-walnut.stl (half B's outer 70 mm, whole front to back: the rim, the seat, the
USB-C opening, the knob hole and the x +142 counterbore; its height gives the walnut's shrink; the right piece with the S3,
the encoder and its collar, and the owner's plug go in it), coupon-p3x2-v6-underside-B-walnut.stl (a flanged head's counterbore and the 3.3 locator; 60 tall on a
6 mm footprint: print it with a brim) and
coupon-p3x2-v6-seam-posts-black.stl (the spine's middle 28 mm: screw both panels' inner corners to it and look at the rows
across the seam).

What it is (V6, Nov 27): the single P3 V6 (v6p3.py) twice, joined at the panel seam (x = 0).
- **Walnut**: the P3 V6 sleeve drawn round the 128's bore (404 x 105.3), with its
  rebate and seat, cut at x = 0 into two halves (each 207 wide: the X2D takes one whole), then made one sleeve again by
  two glued seam keys (owner, Nov 27: no glue and no threads in walnut were never hard rules; what matters is how it
  looks, without piling on screws).
  - The seam: butted, p3x2's 0.5 x 45 deg V-groove each side and hollowed faces (0.3 off except a 2 mm land along the
    edges you see). The faces stay dry: no glue in the line.
  - **Seam keys**: p3x2's joint plates, 96 x 1.2, PLA (it bonds to the wood PLA; PETG does not as well), one in a rebate
    across the seam inside the top wall and one inside the bottom, 0.1 under the bore. Glued to both halves with slow
    (30 minute) two-part epoxy, back down on glass (the glue-up below).
  - **Locators**: four screws from below (x +/-50, +/-142; V6.1: flanged button heads in counterbores). V6.0 located the
    sleeve at half B's inner hole alone, the other three slots along x, because one 414 mm sleeve cannot be pinned at
    four places once walnut and PETG shrink differently; V6.1 locates each chassis piece at its own inner hole (above).
  - **Labels**: marks.py's two recesses (setup sticker 1/2 x 1 3/4 in, regulatory label 1 x 2 5/8 in, 0.5 deep), one
    per half, flanking the seam LABEL_IN either side on one row centred front to back (owner, Nov 27): the regulatory
    label under half B, the setup sticker under half A. They lie over the bottom seam key: label_layout(), label_cuts().
  - **Bumpers**: at x +/-FEET_X (p3x2's: +/-180), so the one-piece desk plinth (plinth_v6.py, PLINTH=p3x2) reaches all four.
- **Chassis**: two P3 V6 chassis, one per panel, side by side (V6.1: drawn as one and split at SPLIT_X, above). B's
  (right) is the single P3 V6 chassis (S3, USB-C frame and stop, encoder slot, rails and ledges, status window,
  Boot). A's (left) is the same tray with none of that. **Both panels sit the normal way up** (Dec 10): the S3 feeds panel B's data-in behind it, a
  short ribbon crosses the seam from B's data-out to A's data-in, and the firmware turns nothing (it can only turn the
  whole chain, never one panel). Draft 8 had panel B turned 180 deg, as the single P3 V6's is; the owner's first build
  found chassis B's posts 180 deg off. Both halves' posts are now at the un-turned inserts. The S3 keeps its place: it
  still fits the band between the un-turned panel's right-hand posts.
  - V6.0's tongues and knuckles joined the halves at x 0 with six M3 x 10 flat heads into inserts (git history, main c30acae).
- **Cleats**: the P4 V6's design (60 deg bevel, pockets in the wall cleat, a stop against sliding along it), the wall
  cleat 300 mm long with three screws: see cleats(). Wall anchors: self-drilling or molly, not small plastic cones.
- **USB-C cable**: a right-angle plug (the port's long side is vertical: the usual kind turns the cable back toward the
  wall), then behind the bar and along a channel in the wall cleat's wall face, down through a slot in its floor (four to
  choose from). Lay it in before the cleat goes on the wall; leave ~30 mm of slack at the plug for the 17 mm lift.
  - V6.1's case screws are all M3 x 8 flanged button heads (ISO 7380-2): twelve from the back into the standoffs, four
    from below into M3 x D5 x L4 inserts.
- **Panels**: both the same way up, so their inner inserts line up across the seam, on the spine's four seam posts
  (V6.0: a splice plate on each pair of inner inserts, 1.6 thick, under the inner standoffs).
- **Diffuser**: the P3 pair's two halves (p3x2.diffuser_halves), split joint only: each half ends in its own full-height
  grid wall at the seam (JOINT_WALL, a normal rib), so the seam cell is closed on both sides (owner, Nov 26). They ride on
  the panels RIM_GAP (0.4) behind the rim (55 deg, 2.0 in). Print the halves from this set (BEV 0.6): the V5 pair's
  (BEV 0.2) do not fit. Open (review, Dec 20): with a gap at the rim, only the halves' grip on the panels keeps them on
  the LEDs, and the Dec 15 strips did not grip at the seam end; the fit strips below decide it.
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
  a layer line). The stack is 0.02 shallower than the two-colour 1.70, so its face sits 0.42 behind the rim. Nothing else
  in the build changes. Slicing: 0.2 layers and a height-range modifier
  0.20-0.28 at 0.08 on each half; ironing optional (the 0.12 white on the P4 coupon gapped until ironed, the 0.08 on the P3
  did not need it; see
  DESIGN-HISTORY.md). coupons/coupon-p3x2-v6-diffuser-tint-* and -plain-* are two 14 x 13 cell strips off half A's bottom
  edge, the three-part stack and the two-colour one, to hang side by side on a lit P3 panel before printing full halves.
- **Three-part thin-wall halves** (Dec 16, the owner's; not printed): p3x2-v6-diffuser3-thinwall-{A,B}-{gray,white,black}.stl,
  one object of three parts per half. Gray 0.08 (the first layer; V6P3X2_T3_GRAY), white 0.08 (V6P3X2_T3_WHITE), grid 1.4
  in 0.2 layers, tips at 1.56 (0.14 shallower than the two-colour stack: its face sits 0.54 behind the rim). Slicing: first layer 0.08, a height-range modifier 0.08-0.16 at 0.08, 0.2 above. Earlier builds: 0.2 / 0.2 and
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
- Knob 45 mm from the right end (x +161); no light sensor (v6p3.py: owner, Dec 21); V5's 30 mm knob and collar, as the P3 V6 (PLA Matte, README: Fixed decisions).

Glue-up (V6.1; once; try it on the seam coupon first: coupons/coupon-p3x2-v6-seam-*). Without the chassis, as the owner
glued his (Dec 4: "worked great"):
1. Dry: both halves back down on glass (or the bed plate), pushed together along the bar; the keys in their rebates.
   Look at the seam (a straightedge across the rim). The back faces printed on the bed are flat and square: they, and
   the glass, set the halves' depth to each other; face down the bar would rest on the slanted hood and rock.
2. Scuff the keys and their rebates. A thin coat of slow (30 minute) two-part epoxy on each key's face, none on its ends
   (they stand 0.5 short of the rebates' ends, so only the seam's lands meet), and into its rebate; wipe what squeezes out.
3. Rubber bands lengthwise round the bar over both end walls: a steady pull that follows the cure, where tape creeps
   and the epoxy pushed the seam open. A straightedge across the rim at the seam before it sets.
Not CA: it grabs in seconds and its fumes can bloom white on dark filament.

Assembly (V6.1):
1. On the bench: twelve standoffs (no washers) in the two panels' inserts, the diffuser halves on, both panels the normal
   way up; ribbons: the S3's to panel B's data-in (right, under the S3: fold it out past the board's top or bottom edge),
   and a short one across the seam from B's data-out to A's data-in.
2. Sleeve face down: the panels in, onto the rim, butted at the seam. Sleeve top down (the panels stay forward on the
   rim): the collar into half B, the encoder up into it from inside, nut on. Then face down again.
3. The spine in from the back, its lip onto the seat, its posts over panel A's six standoffs and panel B's two inner
   ones. Push panel B against panel A at the seam (its outer end is still open). Then the right piece (S3 on it,
   the cables plugged in) over panel B's other four. Nothing tightened yet. Face down from here on: both pieces
   rest on the seat by their weight.
4. Start the four from below loose, the locator (x +50) first: they hold each piece where the sleeve puts it.
5. The twelve back screws, tight (each draws its standoff, and the panel, back onto its post's foot, off the rim; the
   posts' holes take wherever the panels lie).
6. The four from below snug, +50 first. Flanged heads only underneath: a plain button head does not cover the slots.
   Turn the bar over once so the diffusers settle on the LEDs. Then the knob.
Tightening the back screws first would tie both pieces to the panels wherever they lay, and the screws from below would
then have to pull the lot.
Route the S3's STEMMA QT wires outboard of the lower right standoff (0.5 mm from it otherwise). The right piece's ribbon
hooks (drawer.tray's, placed for a turned panel) are on neither ribbon's path: use them for slack or not at all.
Before printing the right piece (Dec 10): hold the S3 9.1 mm over panel B's back (V6.0: 9.3; the panel sits 0.25 further
back) with the plug in its data-in and check the plug clears the board and the ribbon gets out (the plug's height,
v6p3.PLUG_H, is assumed). Service: the sleeve comes off in one piece.
"""
import json, math, os, subprocess, sys
STAGE = 'chassis' if '--chassis' in sys.argv else 'skin'
HERE = os.path.dirname(os.path.abspath(__file__))
# V6P3X2_WALL (Dec 1): the sleeve's wall, 4.0 unless set. The owner found the printed 4 mm halves too flexible off the
# chassis and asked for 5 to try. A thicker wall grows OUTWARD only: the bore, the seat, the key rebates and everything
# inside stay where they are, and the chassis stage below runs at 4.0, so the spine, the collar, knob, keys, diffusers
# and cleats are the 4 mm set's. What follows the outside:
#   - the knob hole stays at x 161 (it was 45 mm from the END, which moves);
#   - the counterbores underneath sink by 0.5 x THICK (v6p3.UB_DEEPER): 2.65 of walnut over their floors, and the M3 x 8s
#     still take the whole inserts (V6.0's countersinks sank by THICK);
#   - the collar sits on the face as before, so it, the encoder hung from it and the knob are THICK higher against the
#     chassis: the right piece's encoder slot, rails and ledges move up with them (v6p3.ENC_UP, sensor.EB_TOP / EB_BOT).
#     Only the right piece changes, with the V5 pair's 1.2 pocket over the board in its top wall (p3x2.py: DR.ENC_RECESS).
#     (Tried first: the flange let into a recess in the face, chassis B unchanged. Owner: no.)
# The skin stage works in its own frame (z = 0 at the sleeve's new bottom face) and writes its frames THICK lower, in
# the 4 mm case's frame, where the chassis stage's checks run.
SLEEVE_WALL = float(os.environ.get('V6P3X2_WALL', '4.0'))   # 4.0 (V6.1's first draft drew 5.0 by default; review, Dec 20: 4.0)
THICK = round(SLEEVE_WALL - 4.0, 4)
assert 0.0 <= THICK <= 1.0, 'V6P3X2_WALL: 4.0 to 5.0 (only 5.0 has been checked)'
os.environ['CASE_WALL'] = '4.0' if STAGE == 'chassis' or not THICK else f'{SLEEVE_WALL:g}'
# The walnut is one sleeve once its seam keys are glued (Nov 27), so it cannot be pinned at four places: wood PLA and PETG
# shrink differently over the 284 mm between the outer screws. V6.0: one round countersink located it along the bar, half
# B's inner one (x +50: B has the knob and the USB-C opening); the other three were slots along x, and all four
# drew the sleeve back onto its seat.
# V6.1 (Dec 20): flanged button heads in flat-floored counterbores (v6p3.cbore_under), round along the depth (the seat sets
# it). One locator along x for the whole bar, the right piece's inner hole (x +50, v6p3.UB_LOC_D round), as V6.0's; the
# other three are slots along x. The spine has no locator of its own: it hangs on the panels' standoffs, and panel B is
# also on the right piece, so the panels and its slots place it (review, Dec 20: a second locator at -50 closed a loop
# through panel B with too little room; a row keeps it to one). So the spine's holes see the walnut's own shrink over the distance from the locator (100 and 192
# mm), which pulls them toward +x, a seam left open at glue-up, which pushes them toward -x, and the spine's own PETG
# shrink about panel A's centre; the right piece's +142 sees a sleeve SHRINK_MAX off it. Uncompensated, the walnut takes
# SLEEVE_K_MAX; with V6_SLEEVE_SHRINK set from a measured print (the right-end coupon's height: 113.3 at the 4 mm wall), SLEEVE_K_RES either way.
LOCATOR_X = 50.0
SLOTS = {-142: (-0.60, 0.30), -50: (-0.30, 0.30), 142: (-0.30, 0.30)}
SHRINK_MAX = 0.0023                # 0.23%: the right piece against the sleeve, either way, at +142 (its flange still over the hole)
SLEEVE_K_MAX, SLEEVE_K_RES = 0.0025, 0.0005   # the walnut's own shrink, unmeasured (0 to this) / left after V6_SLEEVE_SHRINK
SEAM_GAP_MAX = 0.2                 # a seam left this open at glue-up (the owner has seen about that, Dec 20)
CHASSIS_K, CHASSIS_K_RES = 0.0021, 0.0005    # the chassis's own PETG shrink (0.21%, as the diffuser's) / left after V6_CHASSIS_SHRINK:
                                   # the spine's bosses are 46 from panel A's centre, so +/-0.10, which the shank's clearance in its
                                   # slot takes (S.SLOT_SHANK)


def chassis_k():
    return CHASSIS_K_RES if S.CHASSIS_SHRINK else CHASSIS_K


def slot_need(x, dist):
    """where a slot's screw can sit about its hole: the spine's (x < 0) against the walnut's shrink and the seam, the right
    piece's +142 against SHRINK_MAX either way"""
    if x > 0:
        return -dist * SHRINK_MAX, dist * SHRINK_MAX, 0.0
    own = abs(abs(x) - PANEL_CX) * chassis_k()
    if S.SLEEVE_SHRINK:
        return -dist * SLEEVE_K_RES - own, SEAM_GAP_MAX + dist * SLEEVE_K_RES + own, S.SLOT_SHANK
    return -dist * SLEEVE_K_MAX - own, SEAM_GAP_MAX + own, S.SLOT_SHANK


def under_holes():
    """(x, y, x range, hole width) of the four screws from below: the locator round, the others slots along x"""
    return [(sx * x, DR.BOT_Y, (0.0, 0.0) if sx * x == LOCATOR_X else SLOTS[sx * x], S.UB_LOC_D if sx * x == LOCATOR_X else None)
            for sx in (-1, 1) for x in (50.0, 142.0)]


def set_slots():
    """v6p3's slot rows: this bar's needs"""
    S.SHRINK_MAX, S.SLOT_NEED = SHRINK_MAX, slot_need
    S.SLOT_WHY = (f'the spine: the walnut {"compensated, " + format(SLEEVE_K_RES * 100, "g") + "% left" if S.SLEEVE_SHRINK else "0 to " + format(SLEEVE_K_MAX * 100, "g") + "% small"}'
                  f', a seam 0 to {SEAM_GAP_MAX:g} open and the spine {chassis_k() * 100:g}% small about panel A\'s centre; the right piece: {SHRINK_MAX * 100:g}% off the sleeve either way')


RIM_DEG, RIM_IN = 55.0, 2.0        # V6.1: the rim on a 55 deg seat (0.70 of the 45 deg seat's outward push on the walls, as V7's
                                   # long edges; here all round) reaching 2.0 in from the bore (V6.0: 45 deg, 1.2)
END_COUPON_H = 113.3              # the committed right-end coupon's height as drawn (the 4 mm wall's sleeve)
END_COUPON_X = 70.0                # the right-end coupon (Dec 29): half B's outer 70 mm, whole front to back. Its cut face is 7.5 past
                                   # the collar's flange and 1.9 past the x +142 counterbore's slot, and it stops short of the bumper's
                                   # recess. (The rim-end coupon before it was the front 16 mm only: the rim and the height, but neither
                                   # the USB-C opening its notes claimed nor the knob hole)
KEY_END = 0.5                      # V6.1: each seam key this much shorter than its rebate at each end (V6.0: 0, both PX.JP_L), so a
                                   # key a touch long, its first layer's flare or epoxy in the rebate's end cannot hold the seam open
FEET_X = 127.0                     # the bumpers (p3x2's: +/-180), inboard so one 274 mm plinth (plinth_v6.py) reaches all four:
                                   # 4.4 mm from the outer counterbores' slots (a row)
LABEL_IN = 12.0                    # the label recesses, one per half (regulatory on B, setup on A), their inner edges this far
                                   # from the seam (owner, Nov 27: close to it; before: both under half B about x 110, clear of
                                   # the key). They lie over the bottom seam key: LABEL_WALL of walnut is left between a
                                   # recess and the key's rebate, and the glued key backs it
LABEL_WALL = 2.0                   # at least this much walnut under a label recess
PANEL_CX = 96.0


def right_end(b, hw):
    """the right-end coupon cut from sleeve half B (hw: the end wall's outer face, x). Both stages: the skin stage writes it,
    the chassis stage puts the right piece in it (end_coupon_rows)"""
    from manifold3d import Manifold
    cut = Manifold.cube((END_COUPON_X + 5.0, 400.0, 400.0)).translate((hw - END_COUPON_X, -100.0, -100.0))
    return max((b ^ cut).decompose(), key=lambda q: q.volume())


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

    PX.PANEL_TURNED = {'A': False, 'B': False}   # both panels the normal way up (Dec 10; see the chassis)
    S.UB_DEEPER = 0.5 * THICK      # the counterbores 0.5 deeper at the 5 mm wall: 2.65 of walnut left, and the M3 x 8's tip still
                                   # takes the whole 4 mm insert (plan review, Dec 20)
    PX.V.set_seat(RIM_DEG, RIM_IN, 0.6)   # after v6p3, which sets the 64's (45 deg, 1.8)
    S.RIM_IN = RIM_IN
    set_slots()
    S.UNDER_HOLES = under_holes()
    S.LABELS = False                # the single's centred label recesses would cross the seam: label_cuts() below
    PX.JP_L = 96.0                  # 48 into each half (100 put the ends' edges on the screws' x, 50: a bad weld)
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
        """nearest gaps on the bottom face, for the check: bumper recesses to label recesses and to the counterbores (slots
        included); label recesses to the counterbores, the seam and the bottom face's front edge"""
        fr = C.FOOT_D / 2
        bs = [(n, cs.bounds()) for n, cs, *_ in label_layout()[0]]
        slot = lambda x: SLOTS.get(round(x), (0.0, 0.0))
        rb = S.UB_HEAD_D / 2 + S.UB_CL                                  # V6.1: the counterbore, over its whole range
        gl = [math.hypot(max(b[0] - fx, fx - b[2], 0.0), max(b[1] - fy, fy - b[3], 0.0)) - fr for fx, fy in feet() for _, b in bs]
        gs = [math.hypot(max(x + slot(x)[0] - fx, fx - x - slot(x)[1], 0.0), abs(fy - y)) - fr - rb for fx, fy in feet() for x, y in S.UNDER_XY]
        gc = [math.hypot(max(b[0] - x - slot(x)[1], x + slot(x)[0] - b[2], 0.0), max(b[1] - y, y - b[3], 0.0)) - rb for _, b in bs for x, y in S.UNDER_XY]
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
        saved = S.V.FEET
        S.V.FEET = feet()
        try:
            sh = S.sleeve()
        finally:
            S.V.FEET = saved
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
                     ('keys', PX.joint_plate(True, PX.JP_L - 2 * KEY_END) + PX.joint_plate(False, PX.JP_L - 2 * KEY_END))):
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
        # Dec 19 (the owner: "I need the file again with a 1 layer solid face of .16"): the thin-wall halves with ONE face part,
        # T1_FACE 0.16 thick (a single 0.16 first layer, any one filament), and the grid T1_GRID 1.6 (eight 0.2 layers):
        # cells 0.1 deeper than the two-colour halves' 1.5, since the 1.4 cells of the 0.08 / 0.08 build sat proud on both
        # panels (Dec 18; cell depth is the suspect, not proven). Tips at 1.76.
        # Dec 19, later (the owner: "I think I've settled on first layer dark gray at .24 then grid layers .2 black above
        # that"): the same with a 0.24 face, 'face024', tips at 1.84: 0.14 deeper than the two-colour 1.70, so in V6.1
        # the face sits 0.26 behind the rim, not 0.40 (the stacks row). A 0.24 grid layer was weighed and dropped: cells of 1.44 (between the
        # 1.4 that sat proud and the 1.5 that sat well) or 1.68 (0.03 of play left).
        T1_GRID = float(os.environ.get('V6P3X2_T1_GRID', '1.6'))
        assert abs(T1_GRID / 0.2 - round(T1_GRID / 0.2)) < 1e-6
        t1_deeper = {}
        for tag, face in (('face016', float(os.environ.get('V6P3X2_T1_FACE', '0.16'))), ('face024', float(os.environ.get('V6P3X2_T2_FACE', '0.24')))):
            h1f = PX.diffuser_halves(split=True, wall=THIN_WALL, skin=face, grid=T1_GRID)
            for side in ('A', 'B'):
                w, k = PX.tm(h1f[(side, 'white')], process=True), PX.tm(h1f[(side, 'black')], process=True)
                assert w.is_watertight and k.is_watertight and len(h1f[(side, 'black')].decompose()) == 1, f'{tag} half {side}'
                assert abs(w.bounds[0][2]) < 1e-6 and abs(w.bounds[1][2] - face) < 1e-6 and abs(k.bounds[0][2] - face) < 0.011, (w.bounds, k.bounds)
                k0 = PX.tm(ht[(side, 'black')], process=True)
                assert abs(k.extents[0] - k0.extents[0]) < 1e-6 and abs(k.extents[1] - k0.extents[1]) < 1e-6 and abs(k.bounds[1][2] - face - T1_GRID - 3.0) < 1e-6, (k.bounds, k0.bounds)
                lo = np.minimum(w.bounds[0], k.bounds[0])
                for col, t in (('face', w), ('black', k)):
                    t.apply_translation(-lo); t.export(f'{out}/p3x2-v6-diffuser-thinwall-{tag}-{side}-{col}.stl')
            t1_deeper[f'one {face:g} face'] = round(face + T1_GRID - (PX.DIFF_FACE + PX._DF.GRID_H), 4)
            print(f'p3x2-v6-diffuser-thinwall-{tag}: one face {face} + grid {T1_GRID}, tips at {face + T1_GRID:.2f}; plan size as the thin-wall halves')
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
        # V6.1: the right-end coupon: half B's outer END_COUPON_X, whole, back down as the sleeve prints
        ec = right_end(b, C.HW)
        t = PX.tm(ec, down); t.apply_translation(-t.bounds[0]); t.export(f'{out}/coupons/coupon-p3x2-v6-right-end-B-walnut.stl')
        print('coupon-p3x2-v6-right-end-B-walnut', np.round(t.extents, 1).tolist(), f'{ec.volume() / 1000:.1f} cm3', 'watertight', t.is_watertight)
        # V6.1: the counterbore coupon (review, Dec 20): half B's bottom wall, 20 mm round its locator (x +50), front to back,
        # printed as the sleeve is: an M3 x 8 flanged button head's seat, the 3.3 hole and the walnut over it
        uc = max((b ^ box(LOCATOR_X - 10.0, LOCATOR_X + 10.0, -50, C.D + 50, -50, 10.0)).decompose(), key=lambda q: q.volume())
        t = PX.tm(uc, down); t.apply_translation(-t.bounds[0]); t.export(f'{out}/coupons/coupon-p3x2-v6-underside-B-walnut.stl')
        print('coupon-p3x2-v6-underside-B-walnut', np.round(t.extents, 1).tolist(), 'watertight', t.is_watertight)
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
        if os.environ.get('V6P3X2_PREVIEW'):                        # the underside as marks.py draws it (render_v6p3x2.py's 8th image)
            import marks as MK
            MK.preview(a + b, os.environ['V6P3X2_PREVIEW'], px=0.12, stickers=True, title='128 P3 V6, underneath (front edge at the top)')
        json.dump(dict(hw=C.HW, h=C.H, d=C.D, zc=C.ZC - THICK, yf=DR.YF, y1=DR.Y1, kx=S.KX,
                       under=[list(q) for q in S.UNDER_XY], seam_walls=seam_walls(h), joint_wall=PX.JOINT_WALL,
                       seam_walls3=seam_walls(h3, PX.TINT_SKIN, PX.TINT_GRID),
                       seam_walls2=seam_walls(h2, PX.GRAY2_FACE, PX.GRAY2_GRID), gray2=g2,
                       tint=dict(gray=PX.TINT_GRAY, white=PX.TINT_WHITE, grid=PX.TINT_GRID, deeper=round(tint_deeper(), 4)),
                       stacks={'three-part': round(tint_deeper(), 4), 'three-part thin-wall': round(skin3 + PX.TINT_GRID - (PX.DIFF_FACE + PX._DF.GRID_H), 4),
                               'gray-only': g2['deeper'], **t1_deeper},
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
from manifold3d import CrossSection, Manifold, Mesh
import v6p3 as S                   # the P3 V6, knob at x 65 in panel B's frame = 161 in the case
from v6p3 import DR, P3, CO, SN, box, cyl_y, cyl_z, ADD, ZC, H, D, KY, BORE_HX, BORE_HZ, BORE_R, along_x, along_y, along_z
if THICK:                          # V6P3X2_WALL: the collar on the thicker sleeve's face, the encoder and knob THICK higher;
    S.ENC_UP = THICK                # chassis B's slot, rails and ledges follow the encoder board (drawer.enc_board, v6p3.ledges)
    SN.EB_TOP += THICK
    SN.EB_BOT += THICK
    DR.ENC_RECESS = 1.2             # ... and the board's top face would sit 0.05 into chassis B's top wall: the V5 pair's pocket over
                                    # the board (p3x2.py, same 5 mm wall, same 0.05), 1.3 of wall left over it
    DR.ENC_RECESS_IN = True         # ... between the rails, as the P4 and P5 pairs': out to their outer faces it cut both rails free of the wall
                                    # over the board, 1.6 x 0.69 slivers 15 tall (independent review, Dec 29)
    DR.ENC_RECESS_OPEN = True       # run on to the front edge, as the slot: the board's sides pass under it as the chassis slides in
S.UB_DEEPER = 0.5 * THICK          # as the skin stage: the counterbores and the screws from below
set_slots()
HOLES = under_holes()
# V6.1: the chassis spine (review, Dec 20). The two P3 V6 chassis are drawn as one, continuous across the panel seam, and
# split at SPLIT_X instead: the spine (panel A, the seam and panel B's inner column) and the right piece (the rest of panel
# B, the S3 and USB-C, the encoder). So the walnut's seam, the panels' seam and the chassis's split no longer
# lie on one line, and nothing joins the two pieces: both sit on the seat; the right piece is placed along x by the
# locator underneath, the spine by the panels (LOCATOR_X).
# Nothing mounted crosses the split (rows). The spine also holds both panels' inner corners, so the splice plates went: the
# four seam posts' holes are SEAM_HOLE slots, tight across the rows and long along them, so the rows stay level across the
# seam while the panels butt; every post's foot is at one height.
SPLIT_X = 26.0                     # the split's centre (case frame), SPLIT_GAP wide: B's inner posts end at 9, the +50 boss starts
SPLIT_GAP = 1.5                    # at 40 (the window the review gave: 17 to 40), and case cleat B starts at 31 (CASE_CLEAT_HW).
                                   # 1.5: the spine sits where the panels put it, within its slots (split_shift)
SPLIT_TIE = 2.5                    # the louver rows blind (drawer.tray's blind: slots from behind, the band's inner 2.5 left) this
                                   # far either side of the split, so each cut face is one solid section, not loose slats
SEAM_HOLE = (4.4, 3.4)             # the seam posts' holes, along x and across (z): +/-0.7 and +/-0.2 for an M3 (a splice plate's
                                   # 3.45 hole held the rows as closely)
CASE_CLEAT_HW = 65.0               # the case cleats 130 long (V6.0: 150), each centred on its panel's two cleat screws: cleat B
                                   # (x 31 to 161) stays on the right piece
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

STRAIGHT_X = 93.8                  # panel frame: the slab 92.8-93.8 lies past the inner posts' rings (to 92.75), short of the corner (94.5)
                                   # (V6.1: 93.0 put the rings' edge in the slab, a ridge stretched to the seam: the spine is one piece there)
INS_D, INS_DEPTH, INS_RELIEF = S.INS_D, S.INS_DEPTH, S.INS_RELIEF


def inner(c, side):
    return c[0] > 0 if side == 'A' else c[0] < 0


def end_relief(grow=0.0):
    """the outer end's flats and corners (v6p3.end_flats covers the flats only): the chassis is placed sideways by the
    screws from below and the panels, not by the end walls"""
    x0 = BORE_HX - BORE_R - 0.5 - grow
    return Manifold.batch_boolean([box(x0, BORE_HX + 5, 0, D + 1, -5, H + 5), box(-BORE_HX - 5, -x0, 0, D + 1, -5, H + 5)], ADD)


def post_hole(x, z, seam):
    """a post's hole through its floor and the floor's two bridge layers (drawer.floor_bridge_cuts), at P3.FOOT_Y as it
    stands: POST_HOLE round, or (seam) the SEAM_HOLE slot along x"""
    zc, ys, lh = ZC + z, P3.FOOT_Y + P3.SO_FLOOR, DR.BRIDGE_LH
    if seam:
        hx, hz = SEAM_HOLE[0] / 2 + 0.02, SEAM_HOLE[1] / 2 + 0.02
        cs = CrossSection.batch_hull([CrossSection.circle(hz, 32).translate([x + q, zc]) for q in (hz - hx, hx - hz)])
    else:
        hx = hz = P3.SO_HOLE / 2 + 0.02
        cs = CrossSection.circle(hz, 32).translate([x, zc])
    first = box(x - hx, x + hx, ys - lh, ys + 0.01, zc - P3.SO_BORE, zc + P3.SO_BORE) ^ cyl_y(x, zc, ys - 2 * lh, ys + 0.02, P3.SO_BORE - 0.06, 48)
    return [S.prism_y(cs, P3.FOOT_Y - 1.01, ys + 0.1), first, box(x - hx, x + hx, ys - 2 * lh, ys - lh + 0.01, zc - hz, zc + hz)]


def chassis_half(side):
    """v6p3.chassis() in the panel's own frame, for B (everything) or A (no S3 or controls), both at the un-turned posts, the
    inner corners' posts with SEAM_HOLE slots, the lip relieved round the outer end, B's louvers blind round the split"""
    saved = DR.CORNERS, DR.FASTEN, DR.INSERT_D, DR.INSERT_L, S.KX, S.end_flats, P3.SO_HOLE, DR.POST_HOLE
    corners = A_CORNERS            # both panels un-turned (Dec 10)
    centre = A_CENTRE
    allins = corners + centre
    DR.CORNERS = corners
    DR.FASTEN, DR.INSERT_D, DR.INSERT_L = S.FASTEN, INS_D, INS_DEPTH
    S.end_flats = end_relief
    if side == 'A':
        S.KX = 1e3                 # no knob: pads() keeps off nothing there
    blind = {k: list(q) for k, q in S.BLIND.items()}
    if side == 'B':
        g = SPLIT_X - PANEL_CX     # the split in B's frame
        for k in ('top', 'bottom'):
            blind[k] = blind.get(k, []) + [(g - SPLIT_TIE, g + SPLIT_TIE)]
    try:
        kw = dict(sensor=False) if side == 'B' else dict(s3=False, controls=False)
        P3.SO_HOLE = DR.POST_HOLE = SEAM_HOLE[1]   # the tray's corner posts with the smallest hole: each is cut again below
        t = DR.tray(post_dy={c: S.FOOT_DY for c in corners}, ties=A_TIES, blind=blind, boss_blind=True, **kw)
        P3.SO_HOLE, DR.POST_HOLE = saved[6], saved[7]
        with DR._foot(S.FOOT_DY):
            adds = [P3.standoff(x, z, DR.Y0) for x, z in centre]
            cuts = [cyl_y(x, ZC + z, P3.FOOT_Y + P3.SO_FLOOR + 0.02, DR.Y1 + 1, P3.SO_BORE + 0.04, 64) for x, z in centre]
            for x, z in allins:    # every post's hole again, with its bridge layers (v6p3.base_tray)
                cuts += post_hole(x, z, (x, z) in corners and inner((x, z), side))
        t = (t + Manifold.batch_boolean(adds, ADD)) - Manifold.batch_boolean(cuts, ADD)
        if side == 'B':
            pf_add, pf_cut = S.port_frame()
            t = (t + pf_add + S.port_stop()) - pf_cut - S.s3_post_relief()
        t = t ^ S.prism_y(S.rr_cs(BORE_HX - DR.TRAY_CL, BORE_HZ - DR.TRAY_CL, BORE_R - DR.TRAY_CL), 0, D)
        t = t - box(-400, 400, 0, DR.YF + S.RIM_GAP + S.FRONT_CL, -5, H + 5)
        if side == 'B':
            t = t + S.at_knob(S.ledges()) + S.post_cones()
        t = t + S.back_lip()
        t = t + S.pads(t) + S.lands()
    finally:
        DR.CORNERS, DR.FASTEN, DR.INSERT_D, DR.INSERT_L, S.KX, S.end_flats, P3.SO_HOLE, DR.POST_HOLE = saved
    t = straight_end(t, -1 if side == 'B' else 1)
    return max(t.decompose(), key=lambda m: m.volume())


def straight_end(t, sx):
    """the seam end made straight: the single P3's tray turns its corner from |x| 94.5 (panel frame), 1.35 mm before the
    seam (96), which dipped the walls, the lip and the back plate by up to 0.08 outside and more inside. Everything past
    STRAIGHT_X toward the seam is replaced by a 1 mm slab inboard of it (walls, back plate, lip; no louver, pad or post
    reaches it), run on past the cut. The spine joins the two halves' runs at the seam, in the same section"""
    xs = sx * STRAIGHT_X
    c = xs - sx * 1.0                                          # a 1 mm slab inboard of xs, stretched outward about its inner face:
    slab = t ^ (box(c, xs, -50, 200, -50, 200) if sx > 0 else box(xs, c, -50, 200, -50, 200))   # its face there is
    k = (PANEL_CX + 2.0 - abs(c))                              # the kept part's cut face, vertex for vertex
    run = slab.translate([-c, 0, 0]).scale([k, 1, 1]).translate([c, 0, 0])
    e = 0.01 * sx                                              # the kept part runs 0.01 into the run (the slab's own section there):
    keep = box(-400, c + e, -50, 200, -50, 200) if sx > 0 else box(c + e, 400, -50, 200, -50, 200)   # touching faces alone did not
    return (t ^ keep) + run                                    # always fuse (B's, at STRAIGHT_X 93.8: two bodies)


# The cleats (Nov 27): the P4 V6's (p4.py, Nov 17) on this back. A 60 deg bevel (about 17 mm of lift to unhook, V5's 45
# deg: 10), pockets in the wall cleat's wall face, a flat counterbore wide enough for a flanged head, two wall screws.
# The stop: the P4's wall cleat has one outside each end of its single case cleat. Here the two case cleats (x 21 to 171
# each side; V6.1: 31 to 161, CASE_CLEAT_HW) run past the wall cleat's ends, so the stop is one block between their inner ends: plugging in the USB-C at
# the right end pushes the bar toward -x and the right case cleat's inner end lands on it; pulling the plug, the left one's.
# Review, Nov 27 (independent, of the 220 mm cleat with screws at +/-95, z 42): the mechanism is right and safe (about 1 kg
# hung), but the cleat ended 51 mm short of the knob, so a firm press there (about 2.2 x the weight) rocked the bar on the
# cleat's end; its screws sat 12 mm above its bottom edge, poor leverage for the anchors; and 0.5 at the stop was tight
# for hanging blind. So: 300 mm long (rocks at about 13.6 x the weight; it prints on the bed's diagonal, as the P4's
# walnut halves do), screws at +/-135 and one at the centre for a stud, at z WALL_SCREW_Z, and 0.8 at the stop.
# The case cleats print standing on end, 130 tall on a 12 x 33 foot, with a brim (Dec 21; V6.0 and the first V6.1 export:
# wall face down). Hung, the bevel pulls the cleat's lower edge toward the wall and it pivots on its top edge, 7 mm above
# the screws, so the screws hold it by prying. Wall face down, that pull is straight across the layers at the counterbore's
# corner. Computed with the 4.0 seat (3D Builds' stress solver, one cleat, PETG, 4 walls, 40% infill, no friction, the wall not touching the
# cleat's back; target 2; nothing printed): a hard 50 N press on the knob plus a 1.5 kg bar, 0.62 wall face down, 2.03 on
# end; hung for months, 3.1 and 9.2. With the cleat's back on the wall, as drawn, the wall takes the prying (6.9 for the
# press, wall face down). Since Dec 29 the seats are the 64's, S.CLEAT_SEAT (5.5; were 4.0), for the same M3 x 10: a second
# solver gave the 4.0 seat 1.7 to 1.9 for the press. The 5.5 seat's figures are in README ("V6.1"); infill is open (40% or solid).
CLEAT_BEVEL = 60.0
CLEAT_STOP = (1.5, 0.8, 5.0)       # clearance to case cleat A's inner end, to B's, and the lead-in (V6.0: 0.8 both sides). V6.1:
                                   # cleat A moves with the spine, up to split_shift() closer to or further from the right piece,
                                   # so 1.5 on its side; cleat B is on the located right piece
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
    CLT.CLEAT_HW, CLT.CBORE_LEFT = CASE_CLEAT_HW, S.CLEAT_SEAT
    CLT.wall_screws = lambda xs=None: [(x, WALL_SCREW_Z) for x in (WALL_CLEAT_XS if xs is None else xs)]
    assert WALL_SCREW_Z + CLT.WS_D / 2 + 1.5 <= CLT.ZB - CLT.drop(), 'the wall screws come out through the bevel'
    wc = CLT.wall_cleat(hw=WALL_CLEAT_HW, xs=list(WALL_CLEAT_XS))
    cla, clb, lead = CLEAT_STOP
    xa, xb = PANEL_CX - CASE_CLEAT_HW - cla, PANEL_CX - CASE_CLEAT_HW - clb   # the stop's faces, at -xa and +xb
    ztop = CLT.ZB - CLT.tip_z()
    v = CLT.poly([(CLT.YW, CLT.ZB - CLT.drop() - 0.01), (DR.Y1 + CLT.TIP - 0.01, ztop), (CLT.YW, ztop)])   # the V above the bevel
    blk = CLT.prism_x(v, -xa, xb)
    w = Manifold.extrude(CLT.poly([(0, 0), (lead, 0), (0, -lead)]), 3 * CLT.T).rotate([90, 0, 0]).translate([0, CLT.YW + CLT.T, ztop + 0.01])
    blk = blk - w.translate([-xb, 0, 0]).mirror([1, 0, 0]) - w.translate([-xa, 0, 0])   # its faces lean away from the cleats toward the top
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


def seam_post(c, side):
    return c in A_CORNERS and inner(c, side)


def standoff_list(side):
    """the six standoffs for a panel, one by one"""
    af = S.STANDOFF_AF / math.sqrt(3)
    return [Manifold.cylinder(S.STANDOFF_L, af, af, 6).rotate([-90, 0, 0]).translate([x, S.PB, ZC + z]) for x, z in INS]


def standoffs_side(side):
    return Manifold.batch_boolean(standoff_list(side), ADD)


def back_screws_side(side, seam=None):
    """the panel's six M3 x 8 from the back, seated; seam True / False: only the seam posts' / only the others"""
    seat = S.BOSS_Y + P3.SO_FLOOR
    return Manifold.batch_boolean([cyl_y(x, ZC + z, seat - 8.0, seat, 3.0, 24) + cyl_y(x, ZC + z, seat, seat + 1.65, 6.9, 32)
                                   for x, z in INS if seam is None or seam_post((x, z), side) == seam], ADD)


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
    big = lambda m: max(m.decompose(), key=lambda q: q.volume())
    ha, hb = chassis_half('A').translate([-PANEL_CX, 0, 0]), chassis_half('B').translate([PANEL_CX, 0, 0])
    a = ha ^ box(-500, 0.5, -50, 200, -50, 200)                # each half's straight end runs 2 past the seam (straight_end), so
    b = hb ^ box(-0.5, 500, -50, 200, -50, 200)                # they overlap 1 mm there, in the same section (a row)
    band = box(-0.5, 0.5, -50, 200, -50, 200)
    whole = big(a + b)                                         # V6.1: one chassis across the panel seam, split at SPLIT_X
    spine = big(whole ^ box(-500, SPLIT_X - SPLIT_GAP / 2, -50, 200, -50, 200))
    right = big(whole ^ box(SPLIT_X + SPLIT_GAP / 2, 500, -50, 200, -50, 200))
    B = lambda m: m.translate([PANEL_CX, 0, 0])
    A_ = lambda m: m.translate([-PANEL_CX, 0, 0])
    sa, sb = load(f'{fr}/sleeve-A.stl'), load(f'{fr}/sleeve-B.stl')
    P = dict(chassis_s=spine, chassis_r=right, sleeve_a=sa, sleeve_b=sb, whole_bodies=len((a + b).decompose()),
             seam_mismatch=round(((a ^ band) - (b ^ band)).volume() + ((b ^ band) - (a ^ band)).volume(), 3),
             panel=place_panel(S.panel_p3(), 'A') + place_panel(S.panel_p3(), 'B'), plug_b=place_panel(S.data_plug(), 'B'),
             diffuser=load(f'{fr}/diffuser-A.stl') + load(f'{fr}/diffuser-B.stl'), diffuser_ab=(load(f'{fr}/diffuser-A.stl'), load(f'{fr}/diffuser-B.stl')),
             diffuser3=load(f'{fr}/diffuser3-A.stl') + load(f'{fr}/diffuser3-B.stl'), keys=load(f'{fr}/keys.stl'),
             standoffs=A_(standoffs_side('A')) + B(standoffs_side('B')),
             standoff_list=[A_(m) for m in standoff_list('A')] + [B(m) for m in standoff_list('B')],
             encoder=B(S.encoder()), collar=B(S.collar()), plain_collar=B(S.plain_collar()),
             s3=B(DR.s3_envelope()),
             back=A_(back_screws_side('A')) + B(back_screws_side('B')),
             back_seam=A_(back_screws_side('A', True)) + B(back_screws_side('B', True)),
             back_round=A_(back_screws_side('A', False)) + B(back_screws_side('B', False)),
             posts=Manifold.batch_boolean([cyl_y(cx + x, ZC + z, S.BOSS_Y - 0.5, DR.Y1, P3.SO_OD + 1.0, 32) for cx in (-PANEL_CX, PANEL_CX) for x, z in INS], ADD))
    u = S.under_screws(face=-THICK)                            # the two from below, per half (the sleeve's face THICK lower)
    P['under'] = A_(u) + B(u)
    return P


def split_shift():
    """how far the spine and the right piece can sit closer together or further apart than drawn: the right piece on its
    locator (its shank across the hole); the spine anywhere its -50 screw lets it in its slot (the panels place it there),
    and that hole moved by the walnut's shrink toward the locator or a seam left open away from it; the pieces' own PETG
    shrink (only opens the split). The panels' 4.0 holes bound it further (+/-0.5 at each piece), which the rows ignore"""
    slip = (S.UB_LOC_D - 3.0) / 2
    lo, hi = SLOTS[-50]
    dist = LOCATOR_X + 50.0
    k = SLEEVE_K_RES if S.SLEEVE_SHRINK else SLEEVE_K_MAX
    close = slip + hi + S.SLOT_SHANK + dist * k + (dist * CHASSIS_K_RES if S.CHASSIS_SHRINK else 0.0)   # over-compensated PETG closes it
    open_ = slip - lo + S.SLOT_SHANK + SEAM_GAP_MAX + (dist * SLEEVE_K_RES if S.SLEEVE_SHRINK else 0.0) + chassis_k() * dist
    return round(close, 2), round(open_, 2)


def end_wall_rows(sl, hw):
    """v6p3.end_wall_rows() on this bar's right end: drawn in panel B's frame, where the S3's port is the single's"""
    return S.end_wall_rows(sl.translate([-PANEL_CX, 0, 0]), hw - PANEL_CX, SLEEVE_WALL)


def end_coupon_rows(P, hw, v, out=None):
    """the right-end coupon: what it has to try, and that the right piece with the S3 on it goes in past the encoder hung in
    it, onto its seat, as in the sleeve"""
    cp, cr, s3, enc = right_end(P['sleeve_b'], hw), P['chassis_r'], P['s3'], P['encoder']
    bb = cp.bounding_box()
    rows = [(f'right-end coupon: one body, {bb[3] - bb[0]:.1f} x {bb[5] - bb[2]:.1f} on the bed, {bb[4] - bb[1]:.1f} tall, {cp.volume() / 1000:.1f} cm3',
             0.0 if len(cp.decompose()) == 1 and abs(bb[3] - bb[0] - END_COUPON_X) < 0.01 and abs(bb[5] - bb[2] - (END_COUPON_H + 2 * THICK)) < 0.01 and abs(bb[4] - D) < 0.01 else 1.0)]
    if out:                                                    # the file itself, not only the cut above
        t = trimesh.load(f'{out}/coupons/coupon-p3x2-v6-right-end-B-walnut.stl'); t.merge_vertices()
        rows.append(('right-end coupon as written: watertight, the same solid', 0.0 if t.is_watertight and abs(t.volume - cp.volume()) < 1.0 else 1.0))
    kx, top = S.KX + PANEL_CX, H + THICK
    flange = cyl_z(kx, S.KY, top - 0.3, top - 0.05, 35.0, 64) - cyl_z(kx, S.KY, top - 1, top + 1, 34.6, 64)
    py, pz, x0 = DR.PORT_Y, DR.PORT_Z, PANEL_CX + DR.S3_EDGE
    plug = box(x0 + 0.5, hw + 20, py - 3.5, py + 3.5, pz - 6.425, pz + 6.425)
    head = P['under'] ^ box(LOCATOR_X + 40, 400, -50, 200, -50, 200)
    dif_b = P['diffuser_ab'][1]
    has = {'the knob hole, the collar\'s flange all on it': (flange - cp).volume() < 0.01 and v(cyl_z(kx, S.KY, top - 3, top - 1, 20.0, 48), cp) == 0,
           'the USB-C opening': v(plug, cp) == 0 and v(plug.translate([0, 0, 1.5]), cp) > 0.1,
           'the x +142 counterbore': v(head, cp) == 0 and v(head.translate([0, 0, 0.1]), cp) > 0.1,
           'the seat': v(cr.translate([0, -0.1, 0]), cp) > 0.1,
           'the rim': v(cp.translate([0, S.RIM_GAP + 0.1, 0]), dif_b) > 0.01}
    rows.append(('right-end coupon has ' + ', '.join(has) + (': missing ' + ', '.join(n for n, q in has.items() if not q) if not all(has.values()) else ''),
                 0.0 if all(has.values()) else 1.0))
    rows.append(('right-end coupon / the encoder in from the back 18 lower (0-60 out), then up into the knob hole',
                 round(max([v(enc.translate([0, q, -18.0]), cp) for q in (0, 5, 10, 20, 30, 40, 50, 60)] + [v(enc.translate([0, 0, -q]), cp) for q in range(0, 19, 2)]), 2)))
    rows.append(('right-end coupon / the right piece (S3) sliding in past the encoder in its collar, then seated (0-70 out)',
                 round(max(v((cr + s3).translate([0, q, 0]), cp + P['collar'] + enc) for q in (0, 0.3, 0.5, 1, 2, 3, 4, 6, 8, 12, 16, 24, 32, 40, 50, 60, 70)), 2)))
    return rows


def check(P, sk, out=None):
    v = lambda a, b: round((a ^ b).volume(), 2)
    cs, cr, sa, sb = P['chassis_s'], P['chassis_r'], P['sleeve_a'], P['sleeve_b']
    ch, sl = cs + cr, sa + sb
    pan, dif, so, enc = P['panel'], P['diffuser'], P['standoffs'], P['encoder']
    s3 = P['s3']
    inside = pan + dif + so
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
    for n, m, want in (('chassis spine', cs, DR.Y1), ('chassis right piece', cr, DR.Y1), ('sleeve A', sa, D), ('sleeve B', sb, D)):
        bb = m.bounding_box()
        rows.append((f'{n} on the bed (its back at {bb[4]:.3f}) and on the X2D ({bb[3] - bb[0]:.1f} x {bb[5] - bb[2]:.1f})',
                     round(abs(bb[4] - want) * 100, 2) + (0 if max(bb[3] - bb[0], bb[5] - bb[2]) <= 250 else 1)))
    rows.append((f'the chassis halves at the panel seam: one body ({P["whole_bodies"]}), the same section where they meet ({P["seam_mismatch"]} mm3 apart in 1 mm)',
                 0.0 if P['whole_bodies'] == 1 and P['seam_mismatch'] < 0.05 else 1.0))
    rows.append(('sleeve / chassis, seated (the lips on the seat)', v(sl, ch)))
    for n, s_ in (('A', sa), ('B', sb)):
        rows.append((f'chassis 0.1 further forward / sleeve {n} (the lip meets the seat: > 0)', 0.0 if v(ch.translate([0, -0.1, 0]), s_) > 0.2 else 1.0))
    rows.append(('walnut halves, butted at the seam', v(sa, sb)))
    u = sk['underside']
    rows.append((f'bumper recesses at x +/-{abs(u["feet"][0][0]):g}: {u["foot_label"]} from a label recess (1.0 or more), {u["foot_csk"]} from a counterbore or its slot (2.0 or more)',
                 0.0 if u['foot_label'] >= 1.0 and u['foot_csk'] >= 2.0 else 1.0))
    rows.append((f'label recesses, one per half: {u["label_seam"]} from the seam (5 or more: clear of its groove and land), {u["label_front"]} behind the bottom face\'s front edge (1.5 or more), {u["label_csk"]} from a counterbore (2.0 or more)',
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
    rows += S.under_rows(sl, ch, v, face=-THICK, holes=HOLES)       # V6.1: the counterbores, the slots, the flange's cover, the thread
    locs = [x for x, y, xr, d in HOLES if xr == (0.0, 0.0)]
    rows.append((f'one locator along x underneath, on the right piece ({", ".join(f"x {x:+g}" for x in locs)}): a second, on the spine, would close a loop '
                 f'through panel B (review, Dec 20)', 0.0 if len(locs) == 1 and locs[0] > SPLIT_X else 1.0))
    k_rel = SLEEVE_K_RES + 0.0005                              # the diffusers' ends: the walnut compensated (V6_SLEEVE_SHRINK) and
    rows += S.end_rows(sl, {'diffusers': dif, 'three-part diffusers': P['diffuser3']}, v, PANEL_CX + BORE_HX, k_rel=k_rel, k_print=0.0)   # theirs (DIFF_SCALE)
    if not S.SLEEVE_SHRINK:
        bb = sl.bounding_box(); hc = bb[5] - bb[2]             # the coupon is the sleeve's full height
        print(f'NOTE: the walnut is written true size (V6_SLEEVE_SHRINK unset). Uncompensated, a sleeve {SLEEVE_K_MAX * 100:g}% small is '
              f'{2 * (PANEL_CX + BORE_HX) * SLEEVE_K_MAX:.2f} shorter in the bore, more than the diffusers\' room along x (the rows: {k_rel * 100:g}%): '
              f'set it from the right-end coupon before printing a sleeve: 1 - measured / drawn. The committed one is {END_COUPON_H} high as drawn, for either wall'
              + ('' if abs(hc - END_COUPON_H) < 0.05 else f' (this {SLEEVE_WALL:g} mm build wrote its own, {hc:.1f} high: don\'t mix them up)'))
    keys = P['keys']
    rows.append(('seam keys / chassis', v(keys, ch)))
    rows.append(('seam keys / walnut (in their rebates)', v(keys, sl)))
    rows.append((f'seam keys: each half holds them ({v(keys, sa.translate([0, 0, 0.3])) > 0} / {v(keys, sb.translate([0, 0, 0.3])) > 0}: a 0.3 step at the seam hits)', 0.0 if v(keys, sa.translate([0, 0, 0.3])) > 0 and v(keys, sb.translate([0, 0, 0.3])) > 0 else 1.0))
    # V6.1: the split (SPLIT_X) between the spine and the right piece
    close, open_ = split_shift()
    g0 = cs.min_gap(cr, 3.0)
    gc = cs.min_gap(cr.translate([-close, 0, 0]), 3.0)
    rows.append((f'chassis split at x {SPLIT_X:+g}: {g0:.2f} wide as drawn; the pieces {close:.2f} closer (split_shift): {gc:.2f} (0.3 or more)', 0.0 if gc >= 0.3 else round(0.35 - gc, 2)))
    cut = box(SPLIT_X - SPLIT_GAP / 2 - 1.0, SPLIT_X + SPLIT_GAP / 2 + 1.0, -50, 200, -50, 200)
    near = min(m.min_gap(cut, 10.0) for m in (s3, enc, so, P['back'], P['under'], P['posts']))
    rows.append((f'nothing mounted crosses the split: S3, encoder, standoffs, posts, screws {near:.1f} clear of it (2 or more)', 0.0 if near >= 2.0 else round(2.05 - near, 2)))
    cc_ = cleats()[0].translate([PANEL_CX, 0, 0])
    gcl = cc_.bounding_box()[0] - (SPLIT_X + SPLIT_GAP / 2)
    rows.append((f'case cleat B on the right piece: its inner end {gcl:.1f} past the split (2 or more)', 0.0 if gcl >= 2.0 else round(2.05 - gcl, 2)))
    faces = []
    for n, m, x0, x1 in (('spine', cs, SPLIT_X - SPLIT_GAP / 2 - 0.3, SPLIT_X), ('right piece', cr, SPLIT_X, SPLIT_X + SPLIT_GAP / 2 + 0.3)):
        faces.append(len((m ^ box(x0, x1, -50, 200, -50, 200)).decompose()))
    rows.append((f'the split\'s faces solid (the louvers blind {SPLIT_TIE:g} either side): the last 0.3 of each piece is one body (spine {faces[0]}, right {faces[1]})',
                 0.0 if faces == [1, 1] else 1.0))
    # the posts: no washers; the seam posts' slots
    ch_open = ch - box(-400, 400, S.BOSS_Y + P3.SO_FLOOR - 0.01, S.BOSS_Y + P3.SO_FLOOR + 0.03, -5, H + 5)
    rows += S.post_rows(ch_open, ch, P['back_round'], P['standoff_list'], v)
    rows.append((f'seam slots {SEAM_HOLE[1]:g} across, {SEAM_HOLE[0]:g} along (3.3 or more across: an M3 through a printed hole; no wider than '
                 f'the {S.POST_HOLE:g} holes, so they hold the rows)', 0.0 if 3.3 <= SEAM_HOLE[1] < S.POST_HOLE and SEAM_HOLE[0] >= S.POST_HOLE else 1.0))
    hx, hz = (SEAM_HOLE[0] - 3.0) / 2 - 0.02, (SEAM_HOLE[1] - 3.0) / 2 - 0.02
    d_ = (SEAM_HOLE[0] - SEAM_HOLE[1]) / 2                     # the slot's straight run, either way: across, the full hz only there
    offs = [(-hx, 0.0), (hx, 0.0)] + [(dx, dz) for dx in (-d_, 0.0, d_) for dz in (-hz, hz)]
    rows.append((f'seam posts\' back screws anywhere in their {SEAM_HOLE[0]:g} x {SEAM_HOLE[1]:g} slots (+/-{hx:.2f} along, +/-{hz:.2f} across) / chassis',
                 max(v(P['back_seam'].translate([dx, 0, dz]), ch_open) for dx, dz in offs)))
    rows.append(('seam posts\' back screws 0.3 across the rows / chassis: the slots hold the rows level (> 0)', 0.0 if v(P['back_seam'].translate([0, 0, 0.3]), ch_open) > 0.01 else 1.0))
    hexa = CrossSection.circle(S.STANDOFF_AF / math.sqrt(3), 6)
    stad = CrossSection.batch_hull([CrossSection.circle(SEAM_HOLE[1] / 2 + 0.02, 64).translate([q, 0]) for q in (-d_, d_)])
    bear = min((hexa.translate([dx, dz]) - stad).area() for dx, dz in offs)
    rows.append((f'a seam post\'s standoff hex on its foot, anywhere in its slot: {bear:.1f} mm2 (12 or more)', 0.0 if bear >= 12.0 else round(12.0 - bear, 1)))
    rows += [('chassis / panels', v(ch, pan)), ('chassis / diffusers', v(ch, dif)), ('sleeve / diffusers', v(sl, dif)),
             (f'sleeve {S.RIM_GAP - 0.1:g} further back / diffusers: free (a stack that much long still clears the rim)', v(sl.translate([0, S.RIM_GAP - 0.1, 0]), dif)),
             (f'sleeve {S.RIM_GAP + 0.1:g} further back / diffusers: the rim meets both flanges (> 0 on each: the gap is RIM_GAP)',
              0.0 if min(v(sl.translate([0, S.RIM_GAP + 0.1, 0]), d_) for d_ in P['diffuser_ab']) > 0.01 else 1.0),
             S.rim_gap_row(),
             ('diffusers 0.25 further back / chassis', v(dif.translate([0, 0.25, 0]), ch)),
             ('chassis / standoffs', v(ch, so)),
             *S.no_sensor_rows(sl, ch, H + THICK, PANEL_CX),
             *end_wall_rows(sl, sk['hw']),
             ('chassis / encoder and its plug, seated', v(ch, enc)),
             ('collar, less its crush ribs / sleeve, chassis, encoder', v(P['plain_collar'], sl + ch + enc)),
             ('encoder / panels, S3', v(enc, pan + s3)),
             ('screws from below / sleeve and chassis, as drawn', v(P['under'], ch + sl)),
             ('back screws / chassis (holes open)', v(P['back'], ch_open)),
             ('back screws / panels, S3, encoder', v(P['back'], pan + s3 + enc))]
    # the ways in: the two panels into both halves, then the spine, then the right piece past the hung encoder
    steps = (0.3, 0.5, 1, 1.5, 2, 3, 4, 6, 8, 12, 16, 24, 32, 40, 50, 60, 70)
    rows.append(('panels, standoffs, diffusers into the walnut first (0.3-70 out)', round(max(v(inside.translate([0, q, 0]), sl) for q in steps), 2)))
    rows.append(('the spine, then the right piece (S3), sliding in past the encoder and the seated panels (0.3-70 out)',
                 round(max(max(v(cs.translate([0, q, 0]), sl + P['collar'] + enc + inside), v((cr + s3).translate([0, q, 0]), sl + P['collar'] + enc + inside + cs)) for q in steps), 2)))
    rows.append((f'encoder {S.LEDGE_GAP + 0.1:.1f} lower (a knob press) / chassis: the ledges take it (> 0)', 0.0 if v(enc.translate([0, 0, -S.LEDGE_GAP - 0.1]), ch) > 0.05 else 1.0))
    rows += S.brace_rows(cr, PANEL_CX)
    rows += end_coupon_rows(P, sk['hw'], v, out)
    for n, s_, c_, sx in (('A', sa, cs, -1), ('B', sb, cr, 1)):
        xr = PANEL_CX + BORE_HX - BORE_R + 0.5               # the relieved outer end (end_relief)
        reg = box(xr, 400, -5, D + 5, -5, H + 5) if sx > 0 else box(-400, -xr, -5, D + 5, -5, H + 5)
        eg = (c_ ^ reg).min_gap(s_, 1.0)
        rows.append((f'half {n}: lip round the outer end {eg:.2f} off the seat (0.1 or more: placed by its screws)', 0.0 if eg >= 0.1 else round(0.15 - eg, 2)))
    for n, m in (('A', cs ^ box(-400, 0, -50, 200, -50, 200)), ('B', (cs ^ box(0, 400, -50, 200, -50, 200)) + cr)):
        va = S.vent_area(m.translate([PANEL_CX if n == 'A' else -PANEL_CX, 0, 0]))
        rows.append((f'louvers, panel {n}\'s half: {va:.0f} mm2 (the single P3 V6: 2425; at least {S.VENT_MIN:.0f})',
                     0.0 if va >= S.VENT_MIN else round(S.VENT_MIN - va, 1)))
    w = sk['seam_walls']
    rows.append((f'diffuser seam: a full grid wall on each half (solid A {w["A"]}, B {w["B"]})', 0.0 if min(w.values()) >= 0.98 and sk['split'] else 1.0))
    # the three-part diffuser halves (p3x2-v6-diffuser3-*): the same fit rows as the two-colour halves above
    d3 = P['diffuser3']
    gaps = {'two-colour': S.RIM_GAP, **{n: round(S.RIM_GAP - q, 2) for n, q in sk['stacks'].items()}}
    rows += [('chassis / three-part diffusers', v(ch, d3)), ('sleeve / three-part diffusers', v(sl, d3)),
             ('the diffusers\' faces behind the rim, each stack on its panel (' + ', '.join(f'{n} {q:.2f}' for n, q in gaps.items()) +
              f'; the three-part drawn {d3.min_gap(sl, 1.0):.2f} from it): 0.2 to 0.6',
              0.0 if all(0.2 <= q <= 0.6 for q in gaps.values()) else 1.0),
             ('three-part diffusers 0.25 further back / chassis', v(d3.translate([0, 0.25, 0]), ch)),
             ('panels, standoffs, three-part diffusers into the walnut first (0.3-70 out)',
              round(max(v((pan + d3 + so).translate([0, q, 0]), sl) for q in steps), 2))]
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

    def save(m, name, frame=None, shrink=0.0):
        """back-down on the bed; shrink: written 1 / (1 - shrink) larger across the bed (x and z), as v6p3.save"""
        if shrink:
            k = 1.0 / (1.0 - shrink)
            m, frame = m.scale([k, 1.0, k]), (frame.scale([k, 1.0, k]) if frame is not None else None)
        mm = m.rotate([-90, 0, 0]); ref = (frame if frame is not None else m).rotate([-90, 0, 0])
        me = mm.to_mesh()
        t = trimesh.Trimesh(np.asarray(me.vert_properties)[:, :3], np.asarray(me.tri_verts)); t.merge_vertices()
        b = ref.bounding_box()
        t.apply_translation([-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]]); t.export(f'{out}/{name}.stl')
        print(f'{name}: {np.round(t.extents, 1).tolist()}, {m.volume() / 1000:.1f} cm3, {len(t.split(only_watertight=False))} body')
    ks = S.CHASSIS_SHRINK                                        # V6_CHASSIS_SHRINK: the PETG parts written larger across the bed
    save(P['chassis_s'], 'p3x2-v6-chassis-spine-black', shrink=ks)
    save(P['chassis_r'], 'p3x2-v6-chassis-right-black', shrink=ks)
    save(DR.status_window().translate([PANEL_CX, 0, 0]), 'p3x2-v6-chassis-right-window-translucent', frame=P['chassis_r'], shrink=ks)
    os.makedirs(f'{out}/coupons', exist_ok=True)                 # V6.1: the seam posts (review, Dec 20): the spine's middle 28 mm,
    sp = max((P['chassis_s'] ^ box(-14.0, 14.0, -50, 200, -50, 200)).decompose(), key=lambda q: q.volume())   # both panels'
    save(sp, 'coupons/coupon-p3x2-v6-seam-posts-black', shrink=ks)   # inner corners: screw both panels to it and check the rows level
    t = CO.export(CO.collar(), f'{out}/p3x2-v6-encoder-collar-pla.stl'); print('collar', np.round(t.extents, 1).tolist())
    import shutil
    cc, wc, CLT = cleats()
    # case cleat standing on end (cleats(): why; print it with a brim); wall cleat front face down
    for m, n, rot in ((cc, 'cleat-case-black-x2', [0, 90, 0]), (wc, 'cleat-wall-black', [90, 0, 0])):
        me = m.rotate(rot).to_mesh(); t = trimesh.Trimesh(np.asarray(me.vert_properties)[:, :3], np.asarray(me.tri_verts)); t.merge_vertices()
        if n.startswith('cleat-wall'):                             # 300 long: turned 45 deg on the plate, as it has to print
            t.apply_transform(trimesh.transformations.rotation_matrix(math.pi / 4, [0, 0, 1]))
        t.apply_translation(-t.bounds[0]); t.export(f'{out}/p3x2-v6-{n}.stl'); print(n, np.round(t.extents, 1).tolist())
    for a, b in (('bar-knob', 'knob-pla'), ('bar-boot-key', 'boot-key')):
        shutil.copyfile(os.path.join(HERE, '..', 'stl', a + '.stl'), os.path.join(out, f'p3x2-v6-{b}.stl'))
    # hung on the wall: both case cleats on the one wall cleat
    cca, ccb = cc.translate([-PANEL_CX, 0, 0]), cc.translate([PANEL_CX, 0, 0])
    ccs = cca + ccb
    hung_s = [P['chassis_s'], cca]                                # V6.1: the spine and its cleat move with the panels, in the spine's slots
    hung = [P['back'], P['chassis_r'], P['sleeve_a'], P['sleeve_b'], ccb] + hung_s
    seated = lambda dz=0.0, dx=0.0, da=0.0: round(sum((m.translate([dx + (da if any(m is q for q in hung_s) else 0.0), 0, dz]) ^ wc).volume() for m in hung), 2)
    rows = check(P, sk, out)
    rows.append(S.cleat_seat_row(cc, CLT))
    rows.append(('case cleats / chassis, back screws', round((ccs ^ (P['chassis_s'] + P['chassis_r'] + P['back'])).volume(), 2)))
    worst = max(round((cable(x) ^ (wc + ccs + P['chassis_s'] + P['chassis_r'] + P['sleeve_a'] + P['sleeve_b'] + P['back'])).volume(), 2) for x in CABLE_EXITS)
    rows.append((f'a {CABLE_D} mm cable from the right end, behind the bar, along the wall cleat\'s channel and down each slot / cleats, chassis, walnut', worst))
    close, open_ = split_shift()                                   # the spine (and cleat A) closer to or further from the right piece
    das = (close, -open_)
    rows.append((f'hung, 0.5 either way along the wall cleat, the spine {close:.2f} closer or {open_:.2f} further off: free',
                 max(seated(dx=dx, da=da) for dx in (-0.5, 0.5) for da in das)))
    to_a, to_b = CLEAT_STOP[0] + open_, CLEAT_STOP[1]              # the most the bar slides each way before a case cleat meets the stop
    on = [(round(to_a + 0.3, 2), da) for da in das] + [(-round(to_b + 0.3, 2), da) for da in das]
    rows.append((f'hung, on the stop {to_a + 0.3:.2f} toward +x (cleat A, the spine either way off) and {to_b + 0.3:.2f} toward -x (cleat B) (> 0 each)',
                 0.0 if min(seated(dx=dx, da=da) for dx, da in on) > 0.5 else 1.0))
    rows.append((f'side play on the wall: at most {to_a:.2f} toward +x, {to_b:.2f} toward -x (3.0 and 1.0 or less; V6.0: 0.8 each)',
                 0.0 if to_a <= 3.0 and to_b <= 1.0 else 1.0))
    wb = wc.bounding_box()
    rows.append((f'wall cleat {wb[3] - wb[0]:.0f} long, on the back between the louver bands (z {wb[2]:.1f} to {wb[5]:.1f}; {DR.CLEAT_ZBOT:.1f} to {DR.CLEAT_ZTOP:.1f} free)', 0.0 if wb[2] >= DR.CLEAT_ZBOT and wb[5] <= DR.CLEAT_ZTOP else 1.0))
    diag = ((wb[3] - wb[0]) + (wb[5] - wb[2])) / math.sqrt(2)
    rows.append((f'wall cleat on the bed\'s diagonal: needs a {diag:.0f} mm square (250 or less)', 0.0 if diag <= 250 else round(diag - 250, 1)))
    bh = P['back'].bounding_box()[4]
    rows.append((f'back screw heads at or under the back plate\'s face ({bh - DR.Y1:+.2f})', 0.0 if bh <= DR.Y1 + 0.001 else round(bh - DR.Y1, 2)))
    rows.append(('wall cleat / everything hung', seated()))
    rows.append((f'lifted straight off the wall cleat (0.5 to {CLT.hook() + 6:.0f})', max(seated(q) for q in np.arange(0.5, CLT.hook() + 6.01, 0.5))))
    print(dict(case=[round(2 * sk['hw'], 1), round(sk['h'], 1), sk['d']], knob_x=sk['kx'], split=(SPLIT_X, SPLIT_GAP), split_shift=split_shift()))
    hits = 0
    for name, val in rows:
        print(f'  {"ok  " if val < 0.05 else "HIT "} {name}: {val}')
        hits += val >= 0.05
    print('PASS' if not hits else f'FAIL ({hits})')
    sys.exit(1 if hits else 0)
