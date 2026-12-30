"""V6.1 for the single P3 (Waveshare P3 64x32, 192 x 96) (Dec 20, 2026; V6 draft 3 was Nov 27). Units mm. Not printed.

    python3 v6p3.py ../stl/p3-v6        # the print set (p3-v6-*.stl, the reused parts included) and the checks
    V6_FASTEN=tap python3 v6p3.py ...   # no heat-set inserts: every screw that would meet one cuts a printed pilot

V6.1 (Dec 20; the owner: "nothing should have to be just right"; reviewed independently at each stage). V6.0 set the
depth four ways at once (the seat, draw-bore countersinks, standoffs and washers, the diffuser on the rim), each closing
at 0.05 to 0.2. V6.1 keeps one depth datum, the seat, and gives every other fit room:
- **Depth: the seat.** The chassis's lip on the sleeve's 45 deg seat sets the depth, as on V6.0; the diffuser rides on the
  panel RIM_GAP (0.4; V6.0 0.15) behind the rim, so a stack (standoffs, panel, diffuser) up to 0.4 long still clears the
  rim (+/-0.3 summed square, +/-0.65 worst summed; review, Dec 20). The rim reaches 1.9 in from the bore (V6.0 1.2), so it
  still hides the diffuser's edge with the wider gap. A first draft of V6.1 made the rim the datum, with the chassis
  floating 0.7 in depth: that left the depth held only by the screws' grip, and was dropped (DESIGN-HISTORY, V6.1).
- **No washers.** Each standoff's hex bears on its post's foot round a 4.0 hole (13.4 mm2 at 0.45 off centre; V6.0's
  bare hex on 4.5: 10.3). Skipped washers had left the panel 0.5 back with its flange prying on the chassis.
- **Underneath: M3 x 8 flanged button heads** (ISO 7380-2, flange ~6.9; a plain button head does not cover the slot) in
  flat counterbores 0.2 deep. The right one locates along x (3.3 round); the left is a slot +/-0.35 along x. Neither
  draws the sleeve: face down, the chassis rests on the seat by its weight while they go in. V6.0's flat heads in two
  cones 92 apart pinned the sleeve in x and drew it onto the seat, so they fought any stack a touch long.
- The back screws' seat 3.4 from the back (V6.0: 3.45).
- Shrink settings: V6_SLEEVE_SHRINK / V6_CHASSIS_SHRINK write the sleeve or chassis that much larger across the bed
  (0 until a print is calipered).
- **No light sensor** (owner, Dec 21): its pinhole in the sleeve, its sled, the sled's hooks and the two holes in the
  chassis's top wall are gone. Auto brightness follows sunrise and sunset, as it does on any board without the sensor.
- **Braces** (Dec 28): a 45 deg web under each encoder ledge and a cone round the foot of each S3 post (LEDGE_WEB,
  POST_CONE), so a hard knob press or plug push does not split the chassis between its layers.
What stays: the sleeve, the chassis's shape, the diffuser (V6.0's, its ends 0.3 off the bore), the collar, knob, encoder
rails, cleats, labels.

What it is (V6, Nov 27): the P4's V6 (v6.py) brought to the P3, with one structural difference kept on purpose. The P3's walnut
prints in one piece, so it stays the V5 one-piece sleeve and slides on from the front over the chassis, which goes in
from its back (the owner, Nov 26: keep sliding, but "reduce structural differences between the two"). Everything
inside is the P4 V6's:
- **Chassis** (black PETG, one piece: the P3's fits the bed whole): the V5 drawer tray (drawer.tray()) with V6's
  changes. Hidden louver ties (blind stretches, p4v55.py), no crush ribs, contact pads, the panel on six M3 x 30
  standoffs (V6.1: no washers), the USB-C port framed in the right wall with V6's port stop, the S3's posts
  necked and flatted (v6.s3_post_relief), heat-set inserts (M3 x D5 x L4) wherever a screw threads in from outside, the
  front edge FRONT_CL behind the diffuser's flange.
- **The sleeve** (walnut, 4 mm wall as the P4's skin; V5's was 3.5): the V5 sleeve, with
  - a **rebate** inside its back edge (REB_T deep, from the back face to the plate, a 45 deg seat at its front end).
    A **lip** round the edge of the chassis's back plate sits on the seat: the back edge of all four walls, the stretch
    furthest from the hood and free on V5, rests on PETG 4 mm from its end, and the seat is the depth stop. The lip is
    the plate's edge grown outward, so it prints on the bed with the plate; nothing of the chassis stands behind the
    plate (its 4 mm inside the rim, the cleat's bosses and everything inside are V5's);
  - two screws from below into inserts in V5's bottom bosses (V6.1: flanged button heads in counterbores, above; V6.0's
    were flat heads in draw-bore countersinks). A land round each screw (V6's lands()) so the walnut is clamped onto PETG;
  - V5's knob hole (24, teardrop), for V5's collar.
- **Knob** toward the right end (KX, 45 mm from it, as on the V5 double-wide; V6P3_KNOB_X moves it). The S3's QT cable
  goes straight to the encoder's left socket (V6.1: no light sensor between them).
- **Knob, collar, encoder: V5's** (Nov 26: the P3's knob is meant to be smaller than the P4's). V5's 30 mm knob
  (stl/bar-knob.stl) on V5's 35 mm collar (collar.py, built for the 4 mm wall), the encoder clamped up into the collar
  by its nut before the chassis goes in, and V5's open slot and rails in the chassis's top wall, which slide past it.
  Draft 1's PETG knob seat (the encoder dropped in from above, P4-style, through a 37.5 mm hole) needed the P4's
  39 mm knob to hide its screws; it is in git history (PR #557, commits up to df03719). What V6 adds here: two
  **ledges** under the board's side edges behind its QT sockets, LEDGE_GAP under it, ramped at the front: a knob press
  that moves the encoder down that far lands in the chassis, not only in the walnut.
- **Diffuser** built here (diffuser.py), riding on the panel RIM_GAP behind the rim; **Boot key**: V5's
  (stl/), reused.
- **Underneath**: marks.py's two label recesses, as on the V5 shell and the P4 (label_cuts()).
- **Cleats** (Nov 27): the P4 V6's design: a 60 deg bevel, a stop outside each end of the case cleat, pockets, three
  wall screws; and a channel for the USB-C cable in the wall cleat's wall face (cleats()). V5's cleats do not fit these.
  The case cleat prints standing on end, with a brim, and its screw seats are 5.5 thick (Dec 29): see cleats().

Assembly in V5's order (the panel's top edge passes where the encoder's board hangs, so the panel goes in first):
1. On the bench: standoffs into the panel's inserts, the diffuser snapped on, the ribbon and power leads on the panel.
2. Sleeve on its hood: panel in from the back, standoffs up, forward onto the rim. No washers.
3. Sleeve top down: the collar in its hole, the encoder up into it from inside, nut on (V5: README "Encoder"); its QT
   cable plugged in and routed down.
4. Turn the sleeve face down again (the diffuser on the rim). Chassis (S3 on it; the cables to the S3
   plugged in) slides in from the back, its lip onto the seat, its posts over the standoffs. Then, face down throughout
   (the chassis rests on the seat by its weight):
   a. start the two from below loose, the right one (the locator) first: they hold the chassis where the sleeve puts it;
   b. the six M3 x 8 from the back, tight (each draws its standoff, and the panel, back onto its post's foot, off the rim:
      the posts' 4.0 holes take wherever the panel lies);
   c. the two from below snug, the locator first.
   Tightening the back screws first would fix the chassis to the panel wherever it lay, and the locator would then have to
   pull both. Turn the bar over once so the diffuser settles on the LEDs. Then the knob.
Service: the reverse; the chassis comes out with the encoder left in the sleeve. Print the
sleeve with a brim: back-down, its footprint is now the 2.5 mm ring behind the rebate.

The V6 constants and functions below are copies of v6.py's (named where they come from). v6.py imports p4.py, which
sets up the P4 panel profile at import, so the P3 cannot import it. Merging the two into one module that takes a
panel is a later cleanup, once both are printed.
"""
import math, os, sys
os.environ.setdefault('PANEL', 'p3')
if os.environ['PANEL'] not in ('p3', 'p3x2'):          # p3x2: v6p3x2.py borrows the sleeve for the 128 (its walnut stage)
    raise SystemExit('v6p3.py is the P3 build (PANEL=p3)')
os.environ.setdefault('CASE_WALL', '4.0')       # the P4 V6 skin's wall (V5's P3 sleeve: 3.5); the bore is unchanged
import numpy as np
from manifold3d import Manifold, CrossSection, JoinType
import case as C
import case2 as V
# The knob toward the right end (owner, Nov 26: "similar to the V5 double-wide"): 45 mm from the end as on p3x2.py (x +162 on
# its 414 case)
KX = float(os.environ.get('V6P3_KNOB_X', str(C.HW - 45.0)))
V.SENSOR_X = KX - 40.0           # V6.0's light sensor, 40 mm toward the centre. V6.1 has none (owner, Dec 21); this still places
                                 # the V5 tray the rows compare with, and the row that finds the top walls solid there. Set
                                 # before sensor.py loads (it reads it once)
import plate3 as P3
import drawer as DR
import collar as CO
import sensor as SN
import panel
from case import box, cyl_y, cyl_z, prism_y, rr_cs, ADD, ZC, H, D, WALL, HW, KY, BORE_HX, BORE_HZ, BORE_R, Y_FACE, \
    PANEL_BACK, BACKL

DR.configure_shell()
V.BACKDOWN = True
V.SENSOR_PRINTED = V.SENSOR_POCKET = False   # V6.1: no light-sensor pinhole, and no blind pocket for one
V.BTN_RELIEF = False             # V6.1 (Dec 29): no pocket behind the S3's edge buttons in the right end wall, as on the P4 (p4.py). It
                                 # dates from the first case, where the board sat against the shell, and left 26 x 12 mm of a visible
                                 # face 0.8 thick. Here the board's edge is 3.15 inside the wall and the plungers 2.08 (end_wall_rows)
RIM_IN = 1.9                     # V6.1: the rim reaches this far in from the bore (V6.0: 1.2) on its 45 deg seat, so with the
                                 # wider RIM_GAP it still hides the diffuser's face edge by DIFF_COVER (end_rows); its peak stays
                                 # 0.2 behind the bottom lip's front edge (case2.seat_peak), the lit cells 2.75 inside it.
                                 # v6p3x2.py: 2.0 on a 55 deg seat (the 64 can follow if the 128's right-end coupon prints clean)
V.set_seat(45.0, RIM_IN, 0.6)
DIFF_COVER = 0.2                 # rows: the rim hides the diffuser's face edge by this at least, the diffuser as far off centre as
                                 # it goes (0.28; at 1.8 it was 0.18, and V6.0's 1.2 rim would show the edge by 0.42)
DIFF_PRINT_K = 0.0021            # the 64's diffuser is written true size and prints this much small (the P4's black PETG, Nov 12);
                                 # the 128's halves are written that much large (p3x2.DIFF_SCALE), so they print true: k 0 there
DIFF_K_REL = 0.001               # rows: the sleeve this much shorter than the diffuser (both uncompensated: the 64; v6p3x2: once
                                 # V6_SLEEVE_SHRINK is set), which the diffuser's room along x takes
DR.ENC_X = KX
CO.TIP_BACK = False              # the collar's teardrop to the front, as the back-down sleeve's hole (drawer.py)
DR.SLED_SCREW = (V.SENSOR_X + 8.0, DR.SLED_SCREW[1])     # the V5 tray's, for the rows (as V.SENSOR_X)
PLUG_SIDE = -1                   # the encoder's QT cable in its left socket (V6.0's, from the sensor; the S3's own now): the
                                 # notch, the plug and the way in are drawn on the right and mirrored when this is -1


def at_knob(m):
    """a part drawn with the knob's axis at x 0 and the plug on the right, put in place"""
    return (m.mirror([1, 0, 0]) if PLUG_SIDE < 0 else m).translate([KX, 0, 0])

# ---------------------------------------------------------------- settings
# the same as the P4 V6 (v6.py), named there
assert not C.TINT, 'V6.1 has no tint sheet (Dec 20: printed gray diffusers instead); the TINT_T option builds at c30acae'
RIM_GAP = float(os.environ.get('V6_RIM_GAP', '0.4'))    # the diffuser and panel this far behind the V5 position (V6.0: 0.15).
                                                        # The seat sets the depth; the gap takes the stack's error (standoffs,
                                                        # panel, diffuser, both prints: +/-0.3 summed square, +/-0.65 worst
                                                        # summed; review, Dec 20), so a stack a touch long never holds the lip
                                                        # off the seat
UB_HEAD_D, UB_HEAD_K, UB_L = 6.9, 1.65, 8.0   # V6.1: the screws from below are the back screws' kind, M3 x 8 flanged button
                                 # heads (ISO 7380-2), in flat-floored counterbores (owner, Dec 20: sunk heads underneath are fine)
UB_CL = 0.3                      # round the head in its counterbore, at every place it can sit (its shank against the hole's
                                 # side, 0.2 off in a 3.4 hole: a chassis held a touch off the seat by a long stack)
UB_SINK = 0.2                    # the head this far under the bottom face ...
UB_DEEPER = 0.0                  # ... and this much deeper again: v6p3x2.py's 5 mm wall (the tip keeps its reach into the insert)
UB_LOC_D = 3.3                   # a locating hole's width across its slot (on a 3.0 shank): along x the sleeve sits by it (3.3:
                                 # a hole printed in a wall comes out narrow, and 3.2 would have to be just right; review, Dec 20)
UB_WALL_MIN = 1.4                # walnut left over a counterbore's floor, at least
SLEEVE_SHRINK = float(os.environ.get('V6_SLEEVE_SHRINK', '0'))     # V6.1: how much smaller the sleeve's filament prints across
CHASSIS_SHRINK = float(os.environ.get('V6_CHASSIS_SHRINK', '0'))   # the bed, and the chassis's: their STLs are written that much
                                 # larger (the frames and checks stay as printed, as diffuser's DIFF_SHRINK). 0 until measured: a
                                 # sleeve and a chassis half calipered across the bed (the owner's Dec 20 list)
for _k in (SLEEVE_SHRINK, CHASSIS_SHRINK):   # PLA and PETG print 0.1 to 0.5% small; more is a misread (V6.1's sheet gave the
    assert -0.002 <= _k <= 0.008, f'shrink {_k:.4f}: outside -0.2 to 0.8%, check the reading and the drawn height'   # coupon as 115.3, not 113.3: 1.7%)
FRONT_CL = 0.3                   # the chassis's front edge stays this far behind the diffuser's flange
STANDOFF_L, STANDOFF_AF = 30.0, 5.5          # M3 male-female hex standoff in each panel insert
# V6.1: no washers (owner, Dec 20: they got skipped, a fiddly step, and a skipped set left the panels 0.5 back with the
# flanges prying on the chassis's front edge). Each standoff's hex bears on its post's foot round a POST_HOLE hole:
# 13.4 mm2 of hex on a 4.0 hole at 0.45 off centre (10.3 on V6.0's 4.5), the post's float +/-0.5 (sized against the panel's
# place in the bore and the chassis's shrink; rows in check()). With RIM_GAP 0.4 and no washer the back screws' seat is 3.4
# from the back (V6.0: 3.45) and the feet 6.4
POST_HOLE = 4.0
POST_FLOOR = 3.0
DR.POST_HOLE = P3.SO_HOLE = POST_HOLE
P3.SO_FLOOR = POST_FLOOR
SKIN_CL_D = 3.4                  # M3 clearance through the walnut
INS_D, INS_DEPTH, INS_RELIEF = 4.4, 5.0, 3.2   # heat-set insert M3 x D5 x L4: the hole, its depth, room past it
FASTEN = os.environ.get('V6_FASTEN', 'insert')
assert FASTEN in ('insert', 'tap'), FASTEN
DR.WIN_T = 0.5                   # the status window 0.5 thick (v6.py)
DR.TOP_FALL = True               # the top band's slots slope down going inward (drawer.TOP_FALL): its top row opens fully (Nov 26)
PAD_W, PAD_RUN = 4.0, 8.0
LAND_ID, LAND_OD = 7.0, 12.0     # the land round each screw from below (v6.lands)
PORT_FRAME = (V.PORT_W + 0.6, V.PORT_H + 0.6)
PORT_CH, BTN_CL = 0.5, 0.5
PORT_STOP = (0.6, 3.0, 5.5)
S3_EDGE_PARTS = dict(receptacle=(-4.47, 4.47, 0.0, 0.0, 3.2), down=(8.81, 11.76, 1.07, 1.0, 2.5), up=(18.59, 21.54, 0.94, 1.0, 2.5),
                     reset=(28.37, 31.32, 0.44, 1.0, 2.5))
S3_TIP_D, S3_TIP_L = 4.8, 1.6
S3_FLATS = {0: ((48.0, 2.2, 6.2), (-95.3, 2.7, 3.7))}
S3_NEAR = ((0, 45.0, 2.64, 0.0, 1.0), (0, 50.9, 2.91, 1.0, 5.64), (0, -95.3, 3.16, 0.0, 3.2), (2, -93.0, 2.81, 0.0, 1.1), (3, 86.5, 3.10, 0.0, 1.1))
KNOB_R = 15.0                    # V5's P3 knob (stl/bar-knob.stl, 30), for the renders

# the P3's own
PAD_H = 0.15                     # contact pads, top and bottom walls: 0.10 of air in the 0.25 gap. The P4's are 0.24 (0.01 of
                                 # air), but its halves are lowered straight on; here the sleeve slides ~45 mm over the front
                                 # pads, and a walnut print 0.2% small across 105 mm takes 0.1 of it. None on the end walls
                                 # (Fable review, Nov 26: across 212 mm a sleeve 0.1% small already bound on them, and the lip's
                                 # seat and the corners place the sleeve sideways)
LAND_H = DR.TRAY_CL              # the lands round the screws from below: the full gap, so the screws clamp the walnut onto PETG
                                 # without pulling the chassis down off the seat (at 0.15 they did, by 0.1). The sleeve's 45 deg
                                 # seat leads it onto them over their last ~11 mm
REB_T = 1.5                      # the rebate: this deep into the 4 mm wall (2.5 left, as under the P4's countersinks), from the back
                                 # face to SEAT_Y ...
REB_CL = 0.15                    # ... SEAT_Y this far behind the back plate's outer face, where the seat's 45 deg reaches REB_T
SEAT_Y = DR.Y1 + REB_CL
LIP_R = 0.75                     # the lip: out to this past the bore, on the seat's 45 deg (0.75 of contact), then straight back
                                 # to the plate's outer face for 0.6 (REB_T - REB_CL - LIP_R): the first layers, where elephant foot
                                 # is, stay 0.4-0.6 clear of the seat (review, Nov 26: 0.3 left 0.1 at the second layer)
SEAT_AIR = float(os.environ.get('V6P3_SEAT_AIR', '0.0'))   # the lip's face this far behind the seat's (seated, the sleeve comes
                                 # back by it): a trim for the first print's measured rim gap, +0.1 here takes 0.1 off the gap
END_RELIEF = 0.2                 # on the end walls' flats the lip's face is this much further back (0.14 normal to the seat): the
                                 # seat bears on the top and bottom walls and the corners, so a sleeve printed small across its
                                 # 212 mm width sets the depth by half as much as one small across its 105 mm height
LEDGE_GAP = 0.2                  # the ledges: this far under the encoder board, as hung from its collar ...
LEDGE_W, LEDGE_T = 1.2, 1.2      # ... this far in under its side edges, this thick ...
LEDGE_Y0 = 3.5                   # ... from this far behind the board's centre (its QT sockets and the plug, at +/-3, pass over
                                 # the ledges' line as the chassis slides in: only behind them can a ledge stand) back to the band
# Braces (Dec 28, owner). The chassis prints back-down, so a knob press or a plug pushed in bends the ledges and the S3's
# posts across their layers, worst where they meet the back. A stress check (3D Builds; model only, nothing printed; target 2),
# without them / with them: a hard 50 N press all on the ledges 0.88 / 2.41 (the 64: 0.92 / 2.32); a hard 40 N plug push
# 1.16 / 2.00 (the 64: 1.11 / 2.13). Both narrow as they rise off the bed, so neither needs supports. BRACE_MIN
# below is the shape those figures were run on; brace_rows() holds the build to it.
LEDGE_WEB = 6.5                  # a 45 deg web under each ledge at the louver band, this deep and this long, as wide as the ledge
                                 # and its rail. Where a louver slot opens behind it, the slot is blind there (TIE_BLIND of band
                                 # left, as under the other blind stretches), so the web stands on solid plastic
POST_CONE = (4.8, 52.4)          # a cone round each S3 post: this radius from the back plate up to its pad's face, then narrowing to
                                 # the post at this y (the S3's parts reach back to 52.3; the screws' pilots end at 47.3). Any wider and
                                 # the top right one meets the status light's bore
BRACE_MIN = (6.4, 4.7, 3.8)      # brace_rows(): the web at least this deep, and the cone at least these radii at the pad's face and half way
                                 # up. Written out, not taken from the two settings above, so shrinking those fails the check
PIX = (1.5, -11.0, -8.4, 0.9)    # the encoder's NeoPixel: half width, its front and back edges from the board's centre (y), its
                                 # height. Measured Nov 26 from Adafruit's photo of the 5880 (mounting holes 20.32 apart for scale):
                                 # 3.0 x 2.6, centred on the board, between the front holes. Its height is still assumed
SKIRT_ROWS = ()                  # end-wall pad rows (v6.py's: 14, 34): none, see PAD_H

# chassis numbers taken from the tray
XIN = BORE_HX - DR.TRAY_CL - DR.TRAY_WT
HZ = BORE_HZ - DR.TRAY_CL - DR.TRAY_WT
ZIN0, ZIN1 = ZC - HZ, ZC + HZ
ZO0, ZO1 = ZIN0 - DR.TRAY_WT, ZIN1 + DR.TRAY_WT
PB = PANEL_BACK + RIM_GAP                                   # the panel's back in V6
BOSS_Y = PB + STANDOFF_L                                    # the posts' feet: a standoff behind the panel (no washer, V6.1)
FOOT_DY = BOSS_Y - P3.FOOT_Y                                # how far V5's post feet move back
CENTRE_POSTS = [q for q in DR.INSERTS if q not in DR.CORNERS]
UNDER_XY = [(sx * x, DR.BOT_Y) for sx in (-1, 1) for x in C.SCREW_XS]      # the two screws from below (V5's x +/-46)
# louver ties (p4v55.py's scheme): stretches of the rows left solid from the wall to the back plate, so the walls are not
# flaps hinged at the louvers. TIES: solid round the two centre posts. BLIND: the slot still cut from the back face (the row
# looks unbroken) but stopped drawer.TIE_BLIND short of the inside, which closes it to air. The P4 has one every ~24 mm over
# its 227 mm rows; at that rate the P3 passed 60% of V5's air (vent_area()). Nov 26 (the owner: heat is not a strong
# concern, but decent airflow for the worst case): one blind stretch in the middle of each free span of the top rows
# (+/-50, 12 mm: the falling slots below would otherwise nick the cleat's bosses), none added to the bottom rows, whose
# blind stretches over the two screw bosses (x +/-46, 13 mm) already sit there. Tied: 40 mm of the top band, 42 of the
# bottom (V5: 6 and 26; the P4's spacing: 66 and 71); the longest free stretch ~38 mm (V5 P3's ~77 never pressed in), and
# the lip now holds the sleeve's back edge. With the top band's slots turned to slope down going inward (drawer.TOP_FALL:
# its top row, cut short by the top wall before, opens fully, and no slot ends in the rails):
# 2367 mm2 through, 95% of V5's 2489 (the ties alone: 84%).
TIES = dict(top=[(-20.0, -4.0)], bottom=[(4.7, 20.7)])
BLIND = dict(top=[(-56.0, -44.0), (44.0, 56.0)], bottom=[])   # 12 mm: the falling slots (below) would nick the cleat's bosses
VENT_MIN = 2250.0                # mm2: vent_area(), the louvers' through area, at least (V5's tray: 2489)


def ccw(pts):
    a = sum(pts[i][0] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][0] * pts[i][1] for i in range(len(pts)))
    return CrossSection([pts if a > 0 else pts[::-1]])


def cyl_x(y, z, x0, x1, d, seg=48):
    return Manifold.cylinder(x1 - x0, d / 2, d / 2, seg).rotate([0, 90, 0]).translate([x0, y, z])


def along_y(pts, y0, y1):
    return Manifold.extrude(ccw(pts), y1 - y0).rotate([90, 0, 0]).translate([0, y1, 0])


def along_x(pts, x0, x1):
    return Manifold.extrude(ccw(pts), x1 - x0).rotate([90, 0, 90]).translate([x0, 0, 0])


def along_z(pts, z0, z1):
    return Manifold.extrude(ccw(pts), z1 - z0).translate([0, 0, z0])


def bore_band(r_out, r_in, y0, y1):
    """the ring between two offsets of the bore's outline (r_out, r_in: outward from the bore), y0..y1"""
    return prism_y(rr_cs(BORE_HX + r_out, BORE_HZ + r_out, BORE_R + r_out), y0, y1) - \
        prism_y(rr_cs(BORE_HX + r_in, BORE_HZ + r_in, BORE_R + r_in), y0 - 1, y1 + 1)


# ---------------------------------------------------------------- the sleeve
def rr_odd(r):
    """the bore's outline offset by r, its corners on a segment count of their own: a hull between two of these crosses the
    chassis's walls (rr_cs, C.SEG) away from their vertices, where a shared vertex line left near-duplicate points in the STL"""
    rr = max(BORE_R + r, 0.3)
    return CrossSection.square([2 * (BORE_HX + r - rr), 2 * (BORE_HZ + r - rr)], center=True).offset(rr, JoinType.Round, circular_segments=C.SEG + 13).translate([0, ZC])


def ub_places(x, y, xr=(0.0, 0.0), slip=0.0):
    """where the screw at (x, y) can sit in its hole: xr along x (a slot's range) and, for the rows, slip off that line"""
    return [(x + dx + sx * slip, y + sy * slip) for dx in sorted(set(xr)) for sx, sy in ((0, 0), (-1, 0), (1, 0), (0, -1), (0, 1))
            if slip or (sx, sy) == (0, 0)]


def ub_depth():
    """the counterbore's depth from the bottom face (its floor, where the head's flange bears)"""
    return UB_SINK + UB_DEEPER + UB_HEAD_K


def cbore_under(x, y, xr=(0.0, 0.0), hole_d=None):
    """V6.1: the hole up through the bottom wall for the screw from below at (x, y), a flanged button head: a flat-floored
    counterbore and a clearance hole, each the hull of its circle over every place the screw can sit (ub_places). hole_d:
    the hole's width (UB_LOC_D for a locator, which then has no range along x)"""
    pts = ub_places(x, y, xr)
    d, hd = ub_depth(), hole_d or SKIN_CL_D
    # each outline is a 2D hull, extruded: a 3D hull of the cylinders (coplanar rings of points) triangulated differently on
    # another machine, and CI's STL then differed from the committed one (Dec 20)
    stad = lambda dia, n: CrossSection.batch_hull([CrossSection.circle(dia / 2, n).translate([px, py]) for px, py in pts])
    bore = Manifold.extrude(stad(UB_HEAD_D + 2 * UB_CL, 64), d + 1).translate([0, 0, -1])
    hole = Manifold.extrude(stad(hd, 48), WALL + 2).translate([0, 0, -1])
    return bore + hole


def ub_cover(x, y, xr=(0.0, 0.0), hole_d=None):
    """how far the head's flange reaches past the clearance hole's far edge, at the worst place the screw can sit (its slot's
    ends, its shank against the hole's side): > 0, the flange covers the whole hole and bears all round it"""
    r = (hole_d or SKIN_CL_D) / 2
    ends, heads = ub_places(x, y, xr), ub_places(x, y, xr, r - 1.5)
    return min(UB_HEAD_D / 2 - max(math.hypot(qx - px, qy - py) for qx, qy in ends) - r for px, py in heads)


UNDER_SLOT = 0.35                # the second hole's range along x, either way: a sleeve 0.3% off the chassis over the 92 mm
UNDER_HOLES = [(max(C.SCREW_XS), DR.BOT_Y, (0.0, 0.0), UB_LOC_D), (-max(C.SCREW_XS), DR.BOT_Y, (-UNDER_SLOT, UNDER_SLOT), None)]
# (x, y, x range, hole width): the 64's two. The right one (the knob's and the USB-C's end) locates the sleeve along x, the
# left one is a slot (V6.0: two round countersinks, so sleeve and chassis had to agree over 92 mm). v6p3x2.py sets the 128's


def rebate():
    """the cut inside the sleeve's back edge: REB_T deep from the back face to SEAT_Y, then the 45 deg seat in to the bore (and
    0.1 on past it, so the cut has no face on the bore's). Its outlines are the lip's (rr_odd), so the two cones lie on one
    polyhedral surface and touch exactly"""
    # one hull (the rebate and its seat together are convex): V6.0 joined the seat's hull to the rebate's prism over a
    # 0.01 band of shared side faces, and the union left 1e-8 mm2 slivers, which another machine merged differently, so
    # CI's sleeve could differ from the committed one (Dec 20)
    return Manifold.batch_hull([prism_y(rr_odd(REB_T), SEAT_Y, D + 1), prism_y(rr_odd(-0.1), SEAT_Y - REB_T - 0.1, SEAT_Y - REB_T - 0.09)])


def sleeve():
    saved = V.SCREW_XS, V.KNOB_X
    V.SCREW_XS, V.KNOB_X = (), KX                       # V5's slotted holes underneath: replaced below; its knob hole at KX
    try:
        sh = V.shell2()
    finally:
        V.SCREW_XS, V.KNOB_X = saved
    cuts = [rebate()]
    cuts += [cbore_under(x, y, xr, d) for x, y, xr, d in UNDER_HOLES]
    if LABELS:
        cuts.append(label_cuts())
    return sh - Manifold.batch_boolean(cuts, ADD)


LABELS = True                      # v6p3x2.py turns this off: the 128 puts its own under half B, off the seam


def label_cuts():
    """the two label recesses underneath (marks.py: the regulatory label 1 x 2 5/8 in and the setup sticker 1/2 x 1 3/4 in,
    0.5 deep), as on the V5 shell and the P4: centred, in front of the screws from below"""
    import marks as MK
    bad = MK.check(MK.layout()[0])
    assert not bad, bad
    return MK.cuts()


# The cleats (Nov 27): the P4 V6's design (p4.py, Nov 17) with what the 128's independent review of its wall hanging found
# (v6p3x2.py). A 60 deg bevel (about 17 mm of lift to unhook; V5's 45 deg: 10), a stop on the wall cleat outside each end
# of the case cleat (pushing the USB-C plug in at the right end pushes the bar along the cleat; pulling it, the other
# way), pockets in its wall face, a flat counterbore wide enough for a flanged head. The wall cleat is 171 long (the
# stops end 0.4 short of the Boot hole), past the knob (x 65), so a knob press cannot rock the bar on its end. Three wall
# screws, +/-65 and the centre (a stud), 20 mm above its bottom edge (the middle of the wall face gave the anchors poor
# leverage). Drywall: self-drilling or molly anchors, not small plastic cones.
# The case cleat prints standing on end, 150 tall on a 12 x 33 foot, with a brim, and its screws' seat is 5.5 thick
# (Dec 29; V6.0 and the first V6.1: wall face down, 40% infill, a 4.0 seat). Hung, the bevel pulls the cleat's lower edge
# toward the wall and it pivots on its top edge, 7 mm above the screws: a hard knob press puts about 280 N on the right
# screw. Wall face down, that pull is across the layers at the counterbore. The figures are in README ("V6.1"); infill is open (40% or solid).
# 5.5 keeps the same M3 x 10, with 4.5 past the cleat: the whole of its 4 mm insert, and 0.5 to spare. The 128's two case
# cleats (v6p3x2.py) use the same seat and check.
CLEAT_SEAT = 5.5                   # the case cleat's thickness under its screw heads (cleat.py's default: 4.0)
CLEAT_SCREW_L = 10.0               # M3 x 10 button heads
CLEAT_BEVEL = 60.0
CLEAT_STOPS = (0.8, 9.7, 5.0)      # clearance each side, length, lead-in
CLEAT_POCKETS = (8.0, 4.0)         # depth (of 12), rib
WALL_CLEAT_XS = (-65.0, 0.0, 65.0)
WALL_SCREW_Z = 50.0
# The USB-C cable: from a right-angle plug at the right end (the port's long side is vertical: the usual kind turns the
# cable back toward the wall) it runs behind the bar (12 mm between the back plate and the wall, 8 behind the walnut's
# rim) and into a channel in the wall cleat's wall face, under the screws and through the pockets' ribs, the cleat's full
# length, with slots down through its floor where the cable can drop (or it runs on out of the left end). Laid in before
# the cleat is screwed to the wall; the wall closes it.
CABLE_CH = (5.0, 6.5, 6.5)         # the channel: its floor this far above the cleat's bottom edge, its height, its depth from the wall
CABLE_D = 5.5                      # the thickest cable it is checked for
CABLE_EXITS = (-45.0, -20.0, 20.0, 45.0)     # x of the slots down through the floor (7 wide)


def cleat_seat_row(cc, CLT):
    """the check that a case cleat, as built, is CLEAT_SEAT thick under each screw head and its screws still fill their inserts"""
    ring = lambda x, z, y0, y1: cyl_y(x, z, y0, y1, 5.7, 48) - cyl_y(x, z, y0 - 1, y1 + 1, 3.6, 48)
    seat = [(cc ^ ring(x, z, DR.Y1, CLT.YW)).volume() / ring(x, z, 0, 1).volume() for x, z in DR.CLEAT_SCREWS]
    reach = CLEAT_SCREW_L - max(seat)                                # past the cleat, into the insert flush with the chassis's back
    return (f'case cleat\'s M3 x {CLEAT_SCREW_L:.0f}: {min(seat):.2f} of cleat under each head (5.5 wanted: README, V6.1), {reach:.2f} into the chassis (4.0 or more: the whole insert)',
            0.0 if min(seat) >= 5.45 and reach >= 4.0 else 1.0)


def cleats():
    """(case cleat, wall cleat, cleat module)"""
    import cleat as CLT
    CLT.BEVEL_DEG, CLT.WALL_STOPS, CLT.WALL_POCKETS, CLT.CBORE_D = CLEAT_BEVEL, CLEAT_STOPS, CLEAT_POCKETS, 7.4
    CLT.CBORE_LEFT = CLEAT_SEAT
    CLT.wall_screws = lambda xs=None: [(x, WALL_SCREW_Z) for x in (WALL_CLEAT_XS if xs is None else xs)]
    assert WALL_SCREW_Z + CLT.WS_D / 2 + 1.5 <= CLT.ZB - CLT.drop(), 'the wall screws come out through the bevel'
    hw = DR.CLEAT_HW + CLEAT_STOPS[0] + CLEAT_STOPS[1]
    assert hw <= DR.S3_BOOT[0] - 2.4 - 0.3, 'the wall cleat reaches the Boot hole'
    wc = CLT.wall_cleat(hw=hw, xs=list(WALL_CLEAT_XS))
    z0, zh, dp = CABLE_CH
    za = CLT.ZW0 + z0
    assert za + zh + 3.0 <= WALL_SCREW_Z - CLT.WS_D / 2, 'the cable channel reaches the wall screws'
    cut = [box(-hw - 1, hw + 1, CLT.YW - dp, CLT.YW + 1, za, za + zh)]
    cut += [box(x - 3.5, x + 3.5, CLT.YW - dp, CLT.YW + 1, CLT.ZW0 - 1, za + 0.01) for x in CABLE_EXITS]
    return CLT.case_cleat(), wc - Manifold.batch_boolean(cut, ADD), CLT


def cable(exit_x):
    """a CABLE_D cable from the right end behind the bar, along the channel and down the slot at exit_x"""
    import cleat as CLT
    z0, zh, dp = CABLE_CH
    y, z = CLT.YW - CABLE_D / 2 - 0.3, CLT.ZW0 + z0 + zh / 2
    run = Manifold.cylinder(HW + 4.0 - exit_x, CABLE_D / 2, CABLE_D / 2, 24).rotate([0, 90, 0]).translate([exit_x, y, z])
    return run + cyl_z(exit_x, y, -5.0, z, CABLE_D, 24)


# ---------------------------------------------------------------- the chassis
def port_frame():
    """v6.port_frame(): (add, cut) for the right wall, the wall put back round the USB-C port, and the channel in front"""
    py, pz = DR.PORT_Y, DR.PORT_Z
    fy, fz = PORT_FRAME[0] / 2, PORT_FRAME[1] / 2
    back = py + 5.0
    wt, top = DR.TRAY_WT, DR.BTN_Z0 - BTN_CL
    front = box(XIN, XIN + wt, DR.YF - 1, py - fy + 0.01, pz - 7.5, pz + fz)
    frame = box(XIN, XIN + wt, py - fy, back + 0.01, pz - 7.5, top)
    ramp = along_x([(py - fy - 2.0, pz + fz - 0.01), (py - fy + 0.01, pz + fz - 0.01), (py - fy + 0.01, top)], XIN, XIN + wt)
    window = box(XIN - 1, XIN + wt + 1, py - fy, py + fy, pz - fz, pz + fz)
    channel = box(XIN - 1, XIN + PORT_CH, DR.YF - 2, py - fy + 0.01, pz - 5.2, pz + 5.2)
    return (front + frame + ramp) - window, channel


def s3_dir(deg):
    return -math.cos(math.radians(deg)), math.sin(math.radians(deg))


def s3_post_relief():
    """v6.s3_post_relief(): a neck on all four S3 posts' tips, two flats on the first"""
    yc = DR.PCB_Y0 + 1.6
    r = P3.S3_POST_D / 2 + 0.2
    out = []
    for i, (hx, hz) in enumerate(DR.S3_HOLES):
        out.append(cyl_y(hx, hz, yc - 0.01, yc + S3_TIP_L, 2 * r, 48) - cyl_y(hx, hz, yc - 1, yc + S3_TIP_L + 1, S3_TIP_D, 48))
        for deg, f, length in S3_FLATS.get(i, ()):
            ux, uz = s3_dir(deg); vx, vz = -uz, ux
            quad = [(hx + f * ux + 4 * s * vx + e * ux, hz + f * uz + 4 * s * vz + e * uz) for s, e in ((-1, 0), (1, 0), (1, 4), (-1, 4))]
            out.append(along_y(quad, yc - 0.01, yc + length) ^ cyl_y(hx, hz, yc - 1, yc + length + 1, 2 * r, 48))
    return Manifold.batch_boolean(out, ADD)


def port_stop():
    """v6.port_stop(): the block over the USB-C receptacle"""
    gap, depth, half = PORT_STOP
    py, pz = DR.PORT_Y, DR.PORT_Z
    top = DR.PCB_Y0 + 1.6 + S3_EDGE_PARTS['receptacle'][4]
    back = py + PORT_FRAME[0] / 2
    x1 = DR.S3_EDGE
    x0 = x1 - depth
    xw = XIN + 0.01
    # with a tint sheet (case.TINT) the depths are no longer round numbers, and the corbel's base, drawn on the port window's
    # back face, came out a last bit off it: slivers in the STL where it enters the wall. There its end is lifted 0.005 into
    # the wall instead. Without a sheet the outline is unchanged (the committed STLs rebuild byte for byte)
    e = 0.005 if C.TINT or C.GRID_H != 1.5 else 0.0     # (another grid depth, panel.py's GRID_H, does the same)
    return along_z([(x0, top + gap), (x1, top + gap), (x1, back), (xw, back + e), (xw, back + (xw - x0)), (x0, back)], pz - half, pz + half)


def base_tray():
    """drawer.tray() with V6's posts (feet moved back for the standoffs, two more at the centre inserts), hidden louver
    ties and its fastening: p4v55.tray() on the P3"""
    saved = DR.FASTEN, DR.INSERT_D, DR.INSERT_L
    DR.FASTEN, DR.INSERT_D, DR.INSERT_L = FASTEN, INS_D, INS_DEPTH            # the cleat's and the bottom screws' bosses
    try:
        t = DR.tray(post_dy={c: FOOT_DY for c in DR.CORNERS}, ties=TIES, blind=BLIND, boss_blind=True, sensor=False)   # V5's slot and rails at ENC_X
    finally:
        DR.FASTEN, DR.INSERT_D, DR.INSERT_L = saved
    with DR._foot(FOOT_DY):
        adds = [P3.standoff(x, z, DR.Y0) for x, z in CENTRE_POSTS]
        cuts = [cyl_y(x, ZC + z, P3.FOOT_Y + P3.SO_FLOOR + 0.02, DR.Y1 + 1, P3.SO_BORE + 0.04, 64) for x, z in CENTRE_POSTS]
        for x, z in list(DR.CORNERS) + CENTRE_POSTS:                          # every post's hole again, with its bridge layers
            cuts.append(cyl_y(x, ZC + z, P3.FOOT_Y - 1.01, P3.FOOT_Y + P3.SO_FLOOR + 0.1, P3.SO_HOLE + 0.04, 32))
            ys, h, lh, zc = P3.FOOT_Y + P3.SO_FLOOR, P3.SO_HOLE / 2 + 0.02, DR.BRIDGE_LH, ZC + z
            cuts.append(box(x - h, x + h, ys - lh, ys + 0.01, zc - P3.SO_BORE, zc + P3.SO_BORE) ^ cyl_y(x, zc, ys - 2 * lh, ys + 0.02, P3.SO_BORE - 0.06, 48))
            cuts.append(box(x - h, x + h, ys - 2 * lh, ys - lh + 0.01, zc - h, zc + h))
    return (t + Manifold.batch_boolean(adds, ADD)) - Manifold.batch_boolean(cuts, ADD)


def ledges():
    """the two ledges (knob at x 0, the plug on the right: at_knob() puts them in place): under each side edge of the encoder
    board, LEDGE_GAP below it, joined up to drawer.enc_rails' rail beside it, from LEDGE_Y0 behind the board's centre back into
    the louver band. Their front ends ramp 45 deg down toward the front, so a board hanging low rides up onto them"""
    hw, (by0, by1), (bz0, bz1) = DR.enc_board()
    top = bz0 - LEDGE_GAP
    rail_lo = bz1 - DR.RAIL_LAP
    ya, yb = KY + LEDGE_Y0, DR.Y1 - DR.LV_DEPTH + 0.5
    out = []
    for sx in (-1, 1):
        xi, xo = sx * (hw + DR.RAIL_CL), sx * (hw + DR.RAIL_CL + DR.RAIL_W)
        e = sx * 0.3                                               # the web 0.3 inside the rail's faces: no face shared with it
        prof = [(xi - sx * LEDGE_W, top - LEDGE_T), (xo - e, top - LEDGE_T), (xo - e, rail_lo + 0.5), (xi + e, rail_lo + 0.5), (xi + e, top), (xi - sx * LEDGE_W, top)]
        m = along_y(prof, ya, yb)
        a, b = sorted((xi - sx * (LEDGE_W + 1), xo + sx))
        ramp = along_x([(ya - 0.01, top - LEDGE_T - 0.01), (ya + LEDGE_T + 0.01, top + 0.01), (ya - 0.01, top + 0.01)], a, b)
        out.append((m - ramp) + ledge_web(top - LEDGE_T, *sorted((xi - sx * LEDGE_W, xo - e))))
    return Manifold.batch_boolean(out, ADD)


def ledge_web(zt, x0, x1):
    """the web under one ledge (its underside at zt), from x0 to x1: 45 deg down to the louver band's inner face, and TIE_BLIND
    into the band as far down as the middle of the louver blade below it, which closes the slot behind it to that depth. Its
    bottom slopes with the blade, so nothing of it hangs in the slot below"""
    y_in = DR.Y1 - DR.LV_DEPTH
    zf = web_blade(zt)
    e = 0.4                                                    # into the ledge and the band, and 0.1 inside the ledge's sides: no face shared
    return along_x([(y_in - LEDGE_WEB - e, zt + e), (y_in + e, zt - LEDGE_WEB - e), (y_in + e, zf + e), (y_in + DR.TIE_BLIND, zf + DR.TIE_BLIND), (y_in + DR.TIE_BLIND, zt + e)],
                   x0 + 0.1, x1 - 0.1)


def web_blade(zt):
    """the middle of the louver blade a web stands on, at the band's inner face (TOP_FALL: it rises 45 deg toward the back)"""
    assert DR.TOP_FALL
    return max(z for z in (ZIN1 - 2.5 - DR.LV_H / 2 - DR.LV_DEPTH - (i + 0.5) * DR.LV_PITCH for i in range(DR.LV_ROWS)) if z <= zt - LEDGE_WEB)


def post_cones():
    """POST_CONE round each S3 post, from 0.5 inside the back plate"""
    r0, y_tip = POST_CONE
    r1, y_pad = P3.S3_POST_D / 2 - 0.05, DR.Y0 - 3.0            # to just inside the post: no edge shared with it
    out = []
    for hx, hz in DR.S3_HOLES:
        out.append(cyl_y(hx, hz, y_pad - 0.01, DR.Y0 + 0.5, 2 * r0, 64)
                   + Manifold.cylinder(y_pad - y_tip, r0, r1, 64).rotate([90, 0, 0]).translate([hx, y_pad, hz]))
    return Manifold.batch_boolean(out, ADD)


def brace_rows(ch, dx=0.0):
    """the braces are there at their tested size (BRACE_MIN), stand on solid plastic (nothing of them starts in mid-air over the
    bed) and leave the light tube and the Boot key's bore open; the rails the ledges hang from are joined to the top wall. dx: the panel's centre in the case (v6p3x2.py)"""
    ch = ch.translate([-dx, 0, 0])
    rows, y_in = [], DR.Y1 - DR.LV_DEPTH
    hw, _, (bz0, _) = DR.enc_board()
    zt = bz0 - LEDGE_GAP - LEDGE_T
    ya, yb, zf = 0.4, DR.TIE_BLIND - 0.05, web_blade(zt)        # behind each web, down to the 45 deg line of the blade it stands on
    webs = [along_x([(y_in + ya, zt), (y_in + ya, zf + ya), (y_in + yb, zf + yb), (y_in + yb, zt)],
                    *sorted((sx * (hw + DR.RAIL_CL - LEDGE_W + 0.15) + KX, sx * (hw + DR.RAIL_CL + DR.RAIL_W - 0.45) + KX))) for sx in (-1, 1)]
    rows.append(('ledge webs: open louver behind them (they would start in mid-air)', round(sum((w - ch).volume() for w in webs), 2)))
    zu = zf - (DR.LV_PITCH - DR.LV_H) / 2                       # that blade's underside; below it is the next slot
    slot = along_x([(y_in, zu - 0.05), (y_in + DR.LV_DEPTH, zu + DR.LV_DEPTH - 0.05), (y_in + DR.LV_DEPTH, zu - 6), (y_in, zu - 6)], -400, 400)
    rows.append(('ledge webs: plastic hanging in the louver slot below', round((at_knob(ledges()) ^ slot).volume(), 2)))
    feet = [cyl_y(hx, hz, DR.Y0 - 3.0 + 0.05, DR.Y0 - 0.05, 2 * POST_CONE[0] - 0.1, 64) for hx, hz in DR.S3_HOLES]
    rows.append(('S3 post cones: room under their feet, down to the back plate', round(sum((f - ch).volume() for f in feet), 2)))
    bores = [cyl_y(*DR._xz(DR.S3_NEO), DR.PCB_Y0 + 3.2, DR.Y1 - DR.WIN_T - 0.05, 4.4, 48), cyl_y(*DR._xz(DR.S3_BOOT), DR.PCB_Y0 + 4.1, DR.Y1 - 2.0, 2.5, 24)]
    rows.append(('status-light tube and Boot bore / chassis (open past the cones)', round(sum((b ^ ch).volume() for b in bores), 2)))
    d, r_foot, r_mid = BRACE_MIN
    xs = [sorted((sx * (hw + DR.RAIL_CL - LEDGE_W + 0.15) + KX, sx * (hw + DR.RAIL_CL + DR.RAIL_W - 0.45) + KX)) for sx in (-1, 1)]
    miss = [(along_x([(y_in - d, zt), (y_in, zt - d), (y_in, zt)], a, b) - ch).volume() for a, b in xs]
    rows.append((f'ledge webs: short of {d:g} deep, the worse side (the shape that was strength-checked)', round(max(miss), 2)))
    y_pad, y_mid = DR.Y0 - 3.0, (DR.Y0 - 3.0 + 52.4) / 2
    miss = [(Manifold.cylinder(y_pad - y_mid, r_foot, r_mid, 64).rotate([90, 0, 0]).translate([hx, y_pad, hz]) - ch).volume() for hx, hz in DR.S3_HOLES]
    rows.append((f'S3 post cones: short of radius {r_foot:g} at the foot and {r_mid:g} half way up, the worst post', round(max(miss), 2)))
    _, (by0, _), (_, bz1) = DR.enc_board()
    zw = DR._zw() + DR.ENC_RECESS
    miss = []
    for sx in (-1, 1):                                          # each rail, past its lead-in, from its foot up into the wall over it
        a, b = sorted((sx * (hw + DR.RAIL_CL + 0.1) + KX, sx * (hw + DR.RAIL_CL + DR.RAIL_W - 0.1) + KX))
        miss.append((box(a, b, by0 + 2.3, y_in, bz1 - DR.RAIL_LAP + 0.1, zw + 0.5) - ch).volume())
    rows.append(('encoder rails: gap between a rail and the top wall it hangs from, the worse side', round(max(miss), 2)))
    return rows


def pads(t):
    """contact pads, PAD_H proud in the 0.25 gap (v6.pads, every wall the end walls' height): strips front to back on the top
    and bottom every 22 mm, rows on the end walls wherever the wall is solid. None under the knob seat or on a land."""
    gap = DR.TRAY_CL - PAD_H
    y0, y1 = DR.YF + RIM_GAP + FRONT_CL + 3.0, DR.Y0 - 4.0
    band = bore_band(-gap, -DR.TRAY_CL - 0.3, y0, y1)
    xo = BORE_HX - DR.TRAY_CL
    strips = []
    for x in np.arange(-88.0, 89.0, 22.0):
        for z0, z1, half in ((ZO1 - 1.2, ZO1 - 0.2, box(-400, 400, 0, D, ZC, H + 5)), (ZO0 + 0.2, ZO0 + 1.2, box(-400, 400, 0, D, -5, ZC))):
            edges = list(np.arange(y0, y1, 2.0)) + [y1]
            solid = [(box(x - PAD_W / 2, x + PAD_W / 2, c, e, z0, z1) ^ t).volume() > 0.995 * PAD_W * (e - c) * (z1 - z0) for c, e in zip(edges, edges[1:])]
            i = 0
            while i < len(solid):
                j = i
                while j < len(solid) and solid[j]:
                    j += 1
                if j > i and edges[j] - edges[i] >= PAD_RUN:
                    strips.append(box(x - PAD_W / 2, x + PAD_W / 2, edges[i], edges[j], -5, H + 5) ^ half)
                i = max(j, i + 1)
    for sx in (-1, 1):
        for z in [ZC + s * r for r in SKIRT_ROWS for s in (-1, 1)]:
            a, b = sorted((sx * (xo - 1.2), sx * (xo - 0.2)))
            edges = list(np.arange(y0, y1, 2.0)) + [y1]
            solid = [(box(a, b, c, e, z - PAD_W / 2, z + PAD_W / 2) ^ t).volume() > 0.995 * (b - a) * (e - c) * PAD_W for c, e in zip(edges, edges[1:])]
            a, b = sorted((sx * (xo - 3), sx * 400))
            i = 0
            while i < len(solid):
                j = i
                while j < len(solid) and solid[j]:
                    j += 1
                if j > i and edges[j] - edges[i] >= PAD_RUN:
                    strips.append(box(a, b, edges[i], edges[j], z - PAD_W / 2, z + PAD_W / 2))
                i = max(j, i + 1)
    keep_off = [cyl_z(KX, KY, -5, H + 5, 2 * CO.FL_R + 2.0, 64)] + [cyl_z(x, y, -5, H + 5, LAND_OD + 1.0, 48) for x, y in UNDER_XY]
    return (band ^ Manifold.batch_boolean(strips, ADD)) - Manifold.batch_boolean(keep_off, ADD)


def lands():
    """v6.lands(): a ring round each screw from below, LAND_H proud (the pads' height: the sleeve's bottom wall slides
    ~11 mm over it as it comes home): the screw clamps the walnut onto it"""
    out = []
    for x, y in UNDER_XY:
        ring = cyl_z(x, y, ZO0 - LAND_H, ZO0 + 0.3, LAND_OD, 64) - cyl_z(x, y, ZO0 - 1, ZO0 + 1, LAND_ID, 48)
        out.append(ring ^ box(-400, 400, 0, SEAT_Y - REB_T - 0.5, -5, H + 5))   # short of the seat: whole, at y 59.2 a ring reached
                                                                                # 0.2 past the back face and lifted the print off the bed
    return Manifold.batch_boolean(out, ADD)


def back_lip():
    """the lip round the back plate's edge: on the rebate's 45 deg seat (radius r out from the bore at y = SEAT_Y - REB_T + r)
    from inside the 0.25 gap out to LIP_R, then straight to the back face for LIP_FOOT. On the bed in the print, narrowing
    as it rises"""
    def lip(air):
        on_seat = lambda r: SEAT_Y - REB_T + r + air
        r_in, y_top = -DR.TRAY_CL - 0.3, SEAT_Y - REB_T + LIP_R + air
        assert DR.Y1 - y_top > 0.3, y_top
        m = Manifold.batch_hull([prism_y(rr_odd(r_in), on_seat(r_in), on_seat(r_in) + 0.01), prism_y(rr_odd(LIP_R), y_top, DR.Y1)])
        ri = -DR.TRAY_CL - DR.TRAY_WT + 1.0                   # its inside 1 mm into the walls (no face shared with them)
        return m - prism_y(rr_odd(ri), on_seat(r_in) - 1, DR.Y1 + 1)
    return (lip(SEAT_AIR) - end_flats()) + (lip(SEAT_AIR + END_RELIEF) ^ end_flats(0.01))


def end_flats(grow=0.0):
    """the end walls' flats (between the corners' arcs), where the lip is relieved; grown by grow inward and in z"""
    hz = BORE_HZ - BORE_R + grow
    return Manifold.batch_boolean([box(BORE_HX - 3.0 - grow, BORE_HX + 3.0, 0, D + 1, ZC - hz, ZC + hz),
                                   box(-BORE_HX - 3.0, -BORE_HX + 3.0 + grow, 0, D + 1, ZC - hz, ZC + hz)], ADD)


def chassis():
    t = base_tray()
    pf_add, pf_cut = port_frame()
    t = (t + pf_add + port_stop()) - pf_cut - s3_post_relief()
    # no crush ribs; the front edge clear of the diffuser's flange, which sits RIM_GAP further back
    t = t ^ prism_y(rr_cs(BORE_HX - DR.TRAY_CL, BORE_HZ - DR.TRAY_CL, BORE_R - DR.TRAY_CL), 0, D)
    t = t - box(-400, 400, 0, DR.YF + RIM_GAP + FRONT_CL, -5, H + 5)
    t = t + at_knob(ledges()) + post_cones()                    # under the encoder board (V5's slot and rails are the tray's); round the S3's posts
    t = t + back_lip()
    t = t + pads(t) + lands()
    return max(t.decompose(), key=lambda m: m.volume())


# ---------------------------------------------------------------- the collar
ENC_UP = 0.0                     # v6p3x2.py's thicker sleeve (V6P3X2_WALL): its top face, the collar on it and the encoder hung
                                 # from that, this much higher in the 4 mm case's frame (it also moves sensor.EB_TOP / EB_BOT)


def collar():
    """V5's encoder collar (collar.py, for this wall), in place"""
    return at_knob(CO.collar().translate([0, KY, H + ENC_UP]))


def plain_collar():
    """the collar without its crush ribs, for the checks"""
    saved, CO.RIB_R = CO.RIB_R, None
    try:
        return collar()
    finally:
        CO.RIB_R = saved


# ---------------------------------------------------------------- what goes inside (checks, renders)
def diffuser_in_case():
    import diffuser as DF
    m = DF.diffuser()
    return m.transform([[1, 0, 0, 0], [0, 0, 1, Y_FACE + RIM_GAP], [0, -1, 0, ZC]])


PLUG_H = 8.0                       # the ribbon's IDC plug, how far it stands behind the panel's back (ASSUMED: measure one)


def data_plug():
    """the ribbon's plug on the panel's data-in (turned panel frame: x left of the centre)"""
    pi = min(DR.HEADERS, key=lambda h: h[0])
    return box(pi[0] - 6.5, pi[0] + 6.5, PB - 1.0, PB + PLUG_H, ZC + pi[1] - 17.0, ZC + pi[1] + 17.0)


def panel_p3():
    """the P3 in the case, turned 180 deg: LED board (2.5 incl. LEDs), housing to its back (a 6 mm frame and the insert
    bosses; the inside ribs not modelled), the two shrouds (top 1 mm under the back, ASSUMED), a ribbon plug on data in"""
    yf, yb = Y_FACE + C.STACK + RIM_GAP, PB          # the LED face: behind the diffuser's face and grid (0.2 + 1.5 as built so far)
    pw, ph = panel.P['w'], panel.P['h']
    parts = [box(-pw / 2, pw / 2, yf, yf + 2.5, ZC - ph / 2, ZC + ph / 2)]
    hous = box(-pw / 2, pw / 2, yf + 2.5 - 0.01, yb, ZC - ph / 2, ZC + ph / 2) - box(-pw / 2 + 6, pw / 2 - 6, yf, yb + 1, ZC - ph / 2 + 6, ZC + ph / 2 - 6)
    for x, z in DR.INSERTS:
        hous = hous + cyl_y(x, ZC + z, yf + 2.5, yb, 8.5, 32)
    parts.append(hous)
    for x, z in DR.HEADERS:
        parts.append(box(x - 4.45, x + 4.45, yf + 2.5, yb - 1.0, ZC + z - 10.15, ZC + z + 10.15))
    parts.append(data_plug())
    return Manifold.batch_boolean(parts, ADD)


def standoff_list():
    af = STANDOFF_AF / math.sqrt(3)
    return [Manifold.cylinder(STANDOFF_L, af, af, 6).rotate([-90, 0, 0]).translate([x, PB, ZC + z]) for x, z in DR.INSERTS]


def standoffs():
    return Manifold.batch_boolean(standoff_list(), ADD)


def encoder(dz=0.0):
    """the 5880 as seated (sensor.py's envelopes) with its bushing, a QT plug (PLUG_SIDE) and its NeoPixel, in place"""
    e = SN.envelopes()
    m = e['enc_pcb'] + e['enc_body'] + e['enc_qt'] + e['enc_pins']
    m = m + cyl_z(0, KY, H + ENC_UP + CO.DECK_BOT, H + ENC_UP + 6.0, 7.0, 48)
    m = m + plug()
    return at_knob(m).translate([0, 0, dz]) + pixel().translate([0, 0, dz])


def pixel():
    """the encoder's NeoPixel (PIX): at the board's front edge, between its front mounting holes"""
    hx, y0, y1, h = PIX
    return at_knob(box(-hx, hx, KY + y0, KY + y1, SN.EB_TOP, SN.EB_TOP + h))


def plug():
    """the QT plug in the encoder's socket (drawn in the right one, knob at x 0: at_knob() puts it in place), out 6 past the
    board's edge (p4.encoder_envelope), its cable bending down"""
    eb = SN.EB_BOT
    return box(8.5, 18.7, KY - 3.0, KY + 3.0, eb - 2.96, eb) + box(17.2, 20.2, KY - 1.5, KY + 1.5, eb - 12.0, eb - 1.0)


def screws():
    """seated: the screws from below (M3 x 8 flanged button heads, the flange on its counterbore's floor; under_screws()),
    six M3 x 8 flanged into the standoffs from the back"""
    back = []
    seat = BOSS_Y + P3.SO_FLOOR
    for x, z in DR.INSERTS:
        back.append(cyl_y(x, ZC + z, seat - 8.0, seat, 3.0, 24) + cyl_y(x, ZC + z, seat, seat + 1.65, 6.9, 32))
    u = lambda l: Manifold.batch_boolean(l, ADD)
    return dict(under=under_screws(), back=u(back))


def under_screws(dx=0.0, dy=0.0, face=0.0):
    """the screws from below where the chassis's inserts put them (moved dx, dy with it), the head's flange on its counterbore's
    floor; face: the sleeve's bottom face (z)"""
    z0 = face + UB_SINK + UB_DEEPER
    return Manifold.batch_boolean([cyl_z(x + dx, y + dy, z0, z0 + UB_HEAD_K, UB_HEAD_D - 0.02, 32)
                                   + cyl_z(x + dx, y + dy, z0 + UB_HEAD_K, z0 + UB_HEAD_K + UB_L, 3.0, 24) for x, y in UNDER_XY], ADD)


def build():
    return dict(sleeve=sleeve(), chassis=chassis(), collar=collar(), panel=panel_p3(),
                diffuser=diffuser_in_case(), standoffs=standoffs(), encoder=encoder(), s3=DR.s3_envelope(),
                screws=screws(),
                **(dict(tint=tint_sheet().sheet()) if C.TINT else {}))


def no_sensor_rows(sl, ch, top, dx=0.0):
    """V6.1: both top walls solid where V6.0's light sensor looked through them and its sled's screw came in (top: the
    sleeve's top face; dx: the panel's centre in the case, v6p3x2.py)"""
    at = lambda z0, z1: box(V.SENSOR_X + dx - 6.0, DR.SLED_SCREW[0] + dx + 4.0, SN.SY - 8.0, SN.SY + 6.0, z0, z1)
    s, c = at(H - WALL + 0.05, top - 0.05), at(ZIN1 + 0.05, ZO1 - 0.05)
    return [('light sensor gone: the sleeve\'s top wall solid where its pinhole was', round((s - sl).volume(), 2)),
            ('light sensor gone: the chassis\'s top wall solid where its hole and the sled\'s screw were', round((c - ch).volume(), 2))]


def end_wall_rows(sl, xo, wall):
    """the right end wall whole over its flat, but for the USB-C opening (its 0.5 chamfer included): what is missing, mm3.
    Up to Dec 29 a pocket behind the S3's buttons (case2.BTN_RELIEF) left 0.8 of it. And the plungers' room without it: the
    chassis has a slot at their height, not a wall, so the sleeve is what they face. xo: the wall's outer face (x)"""
    flat = BORE_HZ - BORE_R - 0.5                              # inside the corners' rounds; behind the hood and the rim, short of the rebate
    slab = box(xo - wall + 0.05, xo - 0.05, Y_FACE + 6.0, SEAT_Y - REB_T - 0.2, ZC - flat, ZC + flat)
    usb = box(xo - wall, xo, DR.PORT_Y - V.PORT_W / 2 - 0.55, DR.PORT_Y + V.PORT_W / 2 + 0.55, DR.PORT_Z - V.PORT_H / 2 - 0.55, DR.PORT_Z + V.PORT_H / 2 + 0.55)
    face = DR.PCB_Y0 + 1.6
    btn = Manifold.batch_boolean([box(DR.S3_EDGE - 0.5, DR.S3_EDGE + past, face + y0, face + y1, DR.PORT_Z + z0, DR.PORT_Z + z1)
                                  for n, (z0, z1, past, y0, y1) in S3_EDGE_PARTS.items() if n != 'receptacle'], ADD)
    gap = btn.min_gap(sl, 5.0)
    return [(f'right end wall {wall:g} thick all over, but for the USB-C opening (no pocket behind the S3\'s buttons)', round(((slab - usb) - sl).volume(), 2)),
            (f'the S3\'s button plungers, untouched, {gap:.2f} inside the right end wall (1.0 or more: it takes the pieces\' play along x)', 0.0 if gap >= 1.0 else round(1.05 - gap, 2))]


def tint_sheet():
    import tint_sheet as TS            # the tint sheet in front of the diffuser (case.TINT_T; tint_sheet.py)
    return TS


def vent_area(t, fall=None):
    """the louvers' through area (mm2): for each of the six rows, the part of its slot's cross-section (+/- LV_H / 2 about its
    centre line, within the rows' x span) open at every one of twelve depths from the back face to the band's inside, the
    cross-sections taken square to the back face and shifted onto one another along the slot's 45 deg. A stretch closed at any
    depth (a blind tie) counts for nothing, and nothing outside the slots (post bores, chamfers) counts. Square to the back
    face, not to the 45 deg slot: the true throat is about 0.71 of it, so compare it with V5's, not with a fan's rating"""
    r = DR.LV_H / 2
    fall = DR.TOP_FALL if fall is None else fall
    xl = min(abs(x) for x, z in DR.CORNERS) - DR.SO_D / 2 - 2.0          # the rows' span (drawer.tray's x_lim)
    zs = [ZIN1 - 2.5 - r - i * DR.LV_PITCH for i in range(DR.LV_ROWS)] + [ZIN0 + 2.5 + r + i * DR.LV_PITCH for i in range(DR.LV_ROWS)]
    y_in = DR.Y1 - DR.LV_DEPTH
    m = t.rotate([-90, 0, 0])                                      # (x, y, z) -> (x, z, -y): slice at -y gives the (x, z) section
    ys = np.linspace(DR.Y1 - 0.3, y_in + 0.2, 12)
    secs = [m.slice(-y) for y in ys]
    tot = 0.0
    for zc in zs:
        s = -1 if (zc > ZC and fall) else 1                        # the slot rises (or falls) LV_DEPTH going inward
        through = None
        for y, sec in zip(ys, secs):
            dz = s * (DR.Y1 - y)
            win = CrossSection.square([2 * xl, 2 * r]).translate([-xl, zc + dz - r])
            open_ = (win - sec).translate([0, -dz])
            through = open_ if through is None else through ^ open_
        tot += through.area()
    return tot


SHRINK_MAX = 0.003                 # a sleeve this much smaller or larger than the chassis along x, which the slots take


SLOT_WHY = f'a sleeve {SHRINK_MAX * 100:g}% off the chassis about the locator, either way'
SLOT_NEED = lambda x, dist: (-dist * SHRINK_MAX, dist * SHRINK_MAX, 0.0)   # where a slot's screw can sit about its hole, and how
                                 # far past the slot's end that may go (v6p3x2 sets its own)
SLOT_SHANK = (SKIN_CL_D - 3.0) / 2 - 0.05   # past a slot's end a screw still fits by its shank's clearance (0.05 for the print)


def under_rows(sl, ch, v, face=0.0, holes=None):
    """V6.1: the screws from below. Each one, wherever it can sit (its slot's range, its shank against the hole's side), clear
    of the walnut; its flange covering its hole; the slots' x range against a sleeve SHRINK_MAX off the chassis about the
    locator; the thread's reach into the insert. face: the sleeve's bottom face (z)"""
    holes = UNDER_HOLES if holes is None else holes
    drawn = Manifold.batch_boolean([cyl_z(x, y, face + UB_SINK + UB_DEEPER, face + ub_depth(), UB_HEAD_D - 0.02, 32)
                                    + cyl_z(x, y, face + ub_depth(), face + ub_depth() + UB_L, 3.0, 24) for x, y, xr, d in holes], ADD)
    rows = [('screws from below / chassis, as drawn (a 3.0 shank in the insert\'s hole)', v(drawn, ch))]
    worst, covers = 0.0, []
    for x, y, xr, d in holes:
        one = lambda dx, dy: cyl_z(x + dx, y + dy, face + UB_SINK + UB_DEEPER, face + ub_depth(), UB_HEAD_D - 0.02, 32) + \
            cyl_z(x + dx, y + dy, face + ub_depth(), face + ub_depth() + UB_L, 3.0 - 0.02, 24)
        worst = max([worst] + [v(one(px - x, py - y), sl) for px, py in ub_places(x, y, xr, (d or SKIN_CL_D) / 2 - 1.5 - 0.01)])
        covers.append((x, round(ub_cover(x, y, xr, d), 2)))
    t = UB_WALL_MIN
    col = Manifold.batch_boolean([Manifold.batch_hull([cyl_z(px, py, face + ub_depth() + 0.01, face + ub_depth() + t, UB_HEAD_D + 2 * UB_CL - 0.1, 48) for px, py in ub_places(x, y, xr)])
                                  - Manifold.batch_hull([cyl_z(px, py, face - 1, face + WALL + 2, (d or SKIN_CL_D) + 0.1, 32) for px, py in ub_places(x, y, xr)])
                                  for x, y, xr, d in holes], ADD)
    void = (col - sl).volume()
    rows.append((f'walnut over every counterbore\'s floor, {t:g} thick at least (the back rebate, the bottom key\'s rebate)', 0.0 if void < 0.002 else round(1.0 + void, 2)))
    rows.append(('screws from below at every place they can sit (the slots\' ranges, the shank against the hole\'s side) / walnut', worst))
    cmin = min(c for x, c in covers)
    rows.append((f'flanges cover their holes at the worst place, ' + ', '.join(f'x {x:+g}: {c}' for x, c in covers) + ' (0.05 or more)',
                 0.0 if cmin >= 0.05 else round(0.1 - cmin, 2)))
    loc = [x for x, y, xr, d in holes if xr == (0.0, 0.0)]
    short, txt = 0.0, []
    for x, y, xr, d in holes:
        if xr == (0.0, 0.0):
            continue
        dist = abs(x - min(loc, key=lambda q: abs(q - x)))
        lo, hi, past = SLOT_NEED(x, dist)
        short = max(short, round(xr[0] - past - lo, 2), round(hi - xr[1] - past, 2))
        txt.append(f'x {x:+g}: {xr[0]:+.2f} to {xr[1]:+.2f}' + (f' (+/-{past:g} past)' if past else '') + f' for {lo:+.2f} to {hi:+.2f}')
    rows.append((f'slots along x ({SLOT_WHY}): ' + '; '.join(txt), max(0.0, short)))
    tip = face + ub_depth() + UB_L
    eng = min(tip, ZO0 + 4.0) - ZO0                                 # an M3 x 4 insert pressed flush with the boss's face
    rows.append((f'screws from below: the tip at z {tip:.2f}, {eng:.2f} in the insert flush at the boss (4.0 wanted), {ZO0 + INS_DEPTH - tip:.2f} short of its hole\'s end',
                 0.0 if eng >= 3.95 and tip <= ZO0 + INS_DEPTH + INS_RELIEF else 1.0))
    return rows


POST_OFF = 0.45                  # rows: a post this far off its insert, any way across (of POST_HOLE's 0.5)


def post_rows(ch_open, ch, back, so, v):
    """V6.1, no washers: the back screws POST_OFF off centre every way across / the chassis with the seats' planes cut out
    (ch_open); each standoff's end on its post's foot (the panel's depth datum at the back; so: a list) and the hex's bearing
    there"""
    d = POST_OFF / math.sqrt(2)
    offs = [(POST_OFF, 0), (-POST_OFF, 0), (0, POST_OFF), (0, -POST_OFF), (d, d), (d, -d), (-d, d), (-d, -d)]
    hexa = CrossSection.circle(STANDOFF_AF / math.sqrt(3), 6)
    bear = min((hexa - CrossSection.circle(POST_HOLE / 2 + 0.02, 64).translate([dx, dz])).area() for dx, dz in offs)
    return [(f'back screws {POST_OFF:g} off centre, every way across / chassis (the {POST_HOLE:.1f} holes)', max(v(back.translate([dx, 0, dz]), ch_open) for dx, dz in offs)),
            (f'each of the {len(so)} standoffs 0.05 further back / chassis: its end bears on its post\'s foot (> 0 on every one; the feet '
             f'{min(m.bounding_box()[4] for m in so):.3f} to {max(m.bounding_box()[4] for m in so):.3f})',
             0.0 if all(v(m.translate([0, 0.05, 0]), ch) > 0.01 for m in so) and v(Manifold.batch_boolean(so, ADD), ch) < 0.01 else 1.0),
            (f'a standoff\'s hex on its post\'s foot, {POST_OFF:g} off centre: {bear:.1f} mm2 (12 or more; V6.0\'s bare hex on 4.5: 10.3)', 0.0 if bear >= 12.0 else round(12.0 - bear, 1))]


def rim_gap_row():
    """RIM_GAP within its range: a stack up to +/-0.3 (summed square) long still clears the rim; more lets a diffuser that
    loses its grip fall further off the LEDs"""
    return (f'rim gap {RIM_GAP:g} (0.3 to 0.6)', 0.0 if 0.3 <= RIM_GAP <= 0.6 else 1.0)


def end_rows(sl, difs, v, hx, k_rel=None, k_print=None):
    """the diffuser's room along x. sl: the sleeve; difs: {name: diffuser} in the case frame, riding on the panel RIM_GAP
    behind the rim; hx: the bore's half length. How far each diffuser moves along x either way before it meets the sleeve
    (an end's seat or the bore), against the sleeve that much shorter than it (k_rel), and the rim's cover over its face's
    front edge at the far end with it moved that far; each as printed (k_print small about its centre)"""
    k_rel = DIFF_K_REL if k_rel is None else k_rel
    k_print = DIFF_PRINT_K if k_print is None else k_print
    rows = []

    def free(d, ux, uy=0.0):
        lo, hi = 0.0, 1.5
        for _ in range(14):
            q = (lo + hi) / 2
            lo, hi = (q, hi) if (d.translate([ux * q, uy * q, 0]) ^ sl).volume() < 0.002 else (lo, q)
        return lo
    for name, d in difs.items():
        if k_print:
            d = d.translate([0, 0, -ZC]).scale([1 - k_print, 1, 1 - k_print]).translate([0, 0, ZC])
            name = f'{name} as printed ({k_print * 100:g}% small)'
        bb = d.bounding_box()
        yf = bb[1]                                                                # its face
        ap = (sl ^ box(hx - 6, hx + 1, -1, yf - 0.01, ZC - 0.5, ZC + 0.5)).bounding_box()[0]      # the rim's inner edge in front of it
        play = 2 * hx - (bb[3] - bb[0])
        fp, fm = free(d, 1.0), free(d, -1.0)
        need = 2 * hx * k_rel
        fe = (d ^ box(hx - 6, hx + 1, yf - 0.1, yf + 0.05, ZC - 0.5, ZC + 0.5)).bounding_box()[3]   # the face's front edge
        cover = fe - fm - ap                                                      # moved toward -x as far as it goes
        rows.append((f'{name}: free along x {fm:.2f} / {fp:.2f} before it meets the walnut (V6.0, RIM_GAP 0.15: 0.155 a way); a sleeve '
                     f'{k_rel * 100:g}% shorter takes {need:.2f} of the {fm + fp:.2f} in all (the flange {(play / 2):.2f} off each end)',
                     0.0 if fm + fp >= need and min(fm, fp) >= need / 2 else round(need - (fm + fp), 2)))
        rows.append((f'{name} moved {fm:.2f} toward one end: the rim covers its face\'s front edge at the other by {cover:.2f} ({DIFF_COVER:g} or more)',
                     0.0 if cover >= DIFF_COVER else round(DIFF_COVER - cover + 0.05, 2)))
    return rows


def check(P):
    """overlap volumes (mm3) that should be zero, and the ways in"""
    v = lambda a, b: round((a ^ b).volume(), 2)
    ch, sl, col = P['chassis'], P['sleeve'], P['collar']
    dif, pan, so, enc, s3 = P['diffuser'], P['panel'], P['standoffs'], P['encoder'], P['s3']
    S = P['screws']
    saved, DR.TOP_FALL = DR.TOP_FALL, False
    try:
        v5 = DR.tray()                                             # V5's tray as printed
    finally:
        DR.TOP_FALL = saved
    rows = [(f'chassis on the bed: its back {ch.bounding_box()[4]:.3f}, the plate\'s outer face {DR.Y1:.3f}', round(abs(ch.bounding_box()[4] - DR.Y1) * 100, 2)),
            (f'sleeve on the bed: its back {sl.bounding_box()[4]:.3f}, D {D:.3f}', round(abs(sl.bounding_box()[4] - D) * 100, 2)),
            ('sleeve / chassis, seated (the lip on the seat)', v(sl, ch)),
            ('chassis 0.1 further forward / sleeve (the lip meets the seat: > 0)', 0.0 if v(ch.translate([0, -0.1, 0]), sl) > 0.5 else 1.0),
            ('chassis / panel', v(ch, pan)), ('chassis / diffuser', v(ch, dif)), ('sleeve / diffuser', v(sl, dif)),
            (f'sleeve {RIM_GAP - 0.1:g} further back / diffuser: free (a stack that much long still clears the rim)', v(sl.translate([0, RIM_GAP - 0.1, 0]), dif)),
            (f'sleeve {RIM_GAP + 0.1:g} further back / diffuser: the rim meets the flange (> 0: the gap is RIM_GAP)', 0.0 if v(sl.translate([0, RIM_GAP + 0.1, 0]), dif) > 0.01 else 1.0),
            rim_gap_row(),
            ('diffuser 0.25 further back / chassis (its flange has that behind it)', v(dif.translate([0, 0.25, 0]), ch)),
            ('chassis / standoffs', v(ch, so)),
            ('chassis / S3, beyond the V5 tray less the post relief (its posts stand in the envelope)', round(v(ch, s3) - v(v5 - s3_post_relief(), s3), 2)),
            *no_sensor_rows(sl, ch, H),
            *end_wall_rows(sl, HW, WALL),
            ('chassis / encoder and its QT plug, seated', v(ch, enc)),
            ('collar, less its crush ribs (V5: 0.15 into the walnut, meant) / sleeve, chassis, encoder', v(plain_collar(), sl + ch + enc)),
            ('standoffs / encoder, S3', v(so, enc + s3)),
            ('encoder / panel, S3', v(enc, pan + s3)),
            ('the NeoPixel 1.0 taller than drawn, 0.5 bigger round / chassis, collar',
             v(at_knob(box(-PIX[0] - 0.5, PIX[0] + 0.5, KY + PIX[1] - 0.5, KY + PIX[2] + 0.5, SN.EB_TOP, SN.EB_TOP + PIX[3] + 1.0)), ch + col))]
    # screws
    rows += under_rows(sl, ch, v)
    ch_open = ch - box(-400, 400, BOSS_Y + P3.SO_FLOOR - 0.01, BOSS_Y + P3.SO_FLOOR + 0.03, -5, H + 5)
    rows.append(('back screws / chassis (holes open)', v(S['back'], ch_open)))
    rows += post_rows(ch_open, ch, S['back'], standoff_list(), v)
    rows.append(('back screws / panel, S3, encoder', v(S['back'], pan + s3 + enc)))
    # USB-C (v6.check)
    py, pz = DR.PORT_Y, DR.PORT_Z
    plg = box(DR.S3_EDGE + 0.5, HW + 20, py - 3.5, py + 3.5, pz - 6.425, pz + 6.425)
    rows.append(('largest USB-C plug housing (12.85 x 7.0) in to 0.5 mm from the board / chassis and sleeve', v(plg, ch + sl)))
    face = DR.PCB_Y0 + 1.6
    edge = [box(DR.S3_EDGE - 0.5, DR.S3_EDGE + max(past, 0.5 if name == 'receptacle' else 0.0) + 0.4, DR.YF, face + y1 + 0.4, pz + z0 - 0.4, pz + z1 + 0.4)
            for name, (z0, z1, past, y0, y1) in S3_EDGE_PARTS.items()]
    rows.append(("the S3's receptacle (0.5 proud) and button plungers, 0.4 clear, seated and swept in from the front / chassis", v(Manifold.batch_boolean(edge, ADD), ch)))
    rows.append(("a seated USB-C plug's metal shell / chassis and sleeve", v(box(DR.S3_EDGE - 6.2, HW + 5, py - 1.3, py + 1.3, pz - 4.2, pz + 4.2), ch + sl)))
    gap = 9.0
    for post, deg, dist, y0, y1 in S3_NEAR:
        hx, hz = DR.S3_HOLES[post]; ux, uz = s3_dir(deg)
        gap = min(gap, cyl_y(hx + dist * ux, hz + dist * uz, face + y0 + 0.02, face + y1, 0.02, 8).min_gap(ch, 2.0) - 0.01)
    rows.append((f"the parts beside the S3's posts, nearest {gap:.2f} / chassis (0.3 or more)", 0.0 if gap >= 0.3 else round(0.35 - gap, 2)))
    top = face + S3_EDGE_PARTS['receptacle'][4]
    tip = box(DR.S3_EDGE - 2.5, DR.S3_EDGE - 0.5, top + 0.7, top + 1.5, pz - 4.1, pz + 4.1)
    rows.append(("a plug's tip over the receptacle, not blocked by the port stop, mm3", round(tip.volume() - (tip ^ ch).volume(), 2)))
    va = vent_area(ch)
    rows.append((f'louver open area {va:.0f} mm2 (V5 {vent_area(v5, False):.0f}; at least {VENT_MIN:.0f})', 0.0 if va >= VENT_MIN else round(VENT_MIN - va, 1)))
    if C.TINT:                                                     # the tint sheet: goes in first, before the panel
        rows += tint_sheet().rows(sl, dif, RIM_GAP)
        rows.append(('tint sheet / panel, standoffs, chassis', v(P['tint'], pan + so + ch)))
    # the ways in
    steps = (0.3, 0.5, 1, 1.5, 2, 3, 4, 6, 8, 12, 16, 24, 32, 40, 50, 60, 70)
    front = pan + so + dif                                         # V5's order: the panel first (its top edge passes where the
    rows.append(('panel, standoffs, diffuser into the sleeve first (0.3-70 mm out)',   # encoder's board hangs), ...
                 round(max(v(front.translate([0, q, 0]), sl) for q in steps), 2)))
    cha = ch + s3                                                  # ... then the encoder into its collar, then the chassis
    rows.append(('chassis (S3) sliding in past the encoder in its collar and the seated panel (0.3-70 mm out)',
                 round(max(v(cha.translate([0, q, 0]), sl + col + enc + front) for q in steps), 2)))
    rows.append(('the panel slid in after the encoder would hit its board (> 0: hence the order)', 0.0 if max(v(front.translate([0, q, 0]), enc) for q in (4, 8, 16)) > 1 else 1.0))
    rows.append((f'encoder {LEDGE_GAP + 0.1:.1f} lower (a knob press) / chassis: the ledges take it (> 0)', 0.0 if v(enc.translate([0, 0, -LEDGE_GAP - 0.1]), ch) > 0.05 else 1.0))
    rows += brace_rows(ch)
    eg = (ch ^ end_flats(-0.5)).min_gap(sl, 1.0)
    rows.append((f'lip on the end walls\' flats {eg:.2f} off the seat (0.1 or more: the seat bears top and bottom)', 0.0 if eg >= 0.1 else round(0.1 - eg + 0.05, 2)))
    rows += end_rows(sl, {'diffuser': dif}, v, BORE_HX)
    # the cleats (cleats(): the P4 V6's design, on V5's bosses on the back plate)
    cc, wc, CLT = cleats()
    rows.append(('case cleat / chassis and back screws', v(cc, ch + S['back'])))
    rows.append(cleat_seat_row(cc, CLT))
    hung = [ch, sl, cc, S['back']]
    seated = lambda dx=0.0, dy=0.0, dz=0.0: round(sum(v(m.translate([dx, dy, dz]), wc) for m in hung), 2)
    hk = CLT.hook()
    rows.append(('wall cleat / chassis, sleeve, case cleat, back screws, hung', seated()))
    rows.append((f'lifted straight off the wall cleat (0.5 to {hk + 6:.0f} mm; hook {hk:.1f})', max(seated(dz=q) for q in np.arange(0.5, hk + 6.01, 0.5))))
    rows.append(('hung, 0.5 either way along the wall cleat: free', max(seated(dx=-0.5), seated(dx=0.5))))
    rows.append(('hung, 1.5 either way along the wall cleat: on a stop (> 0 both ways)', 0.0 if min(seated(dx=-1.5), seated(dx=1.5)) > 1.0 else 1.0))
    wb = wc.bounding_box()
    rows.append((f'wall cleat {wb[3] - wb[0]:.0f} long, between the louver bands (z {wb[2]:.1f} to {wb[5]:.1f}; {DR.CLEAT_ZBOT:.1f} to {DR.CLEAT_ZTOP:.1f} free), short of the Boot hole',
                 0.0 if wb[2] >= DR.CLEAT_ZBOT and wb[5] <= DR.CLEAT_ZTOP and wb[3] <= DR.S3_BOOT[0] - 2.4 and wb[3] - wb[0] <= 250 else 1.0))
    bh = S['back'].bounding_box()[4]
    rows.append((f'back screw heads at or under the back plate\'s face ({bh - DR.Y1:+.2f})', 0.0 if bh <= DR.Y1 + 0.001 else round(bh - DR.Y1, 2)))
    worst = max(round((cable(x) ^ (wc + cc + ch + sl + S['back'])).volume(), 2) for x in CABLE_EXITS)
    rows.append((f'a {CABLE_D} mm cable from the right end, behind the bar, along the wall cleat\'s channel and down each slot / cleats, chassis, walnut', worst))
    return rows


if __name__ == '__main__':
    import shutil, trimesh
    out = sys.argv[1] if len(sys.argv) > 1 else '.'
    os.makedirs(out, exist_ok=True)
    P = build()

    def save(m, name, bed='back', frame=None, shrink=0.0):
        """back: the case's back on the bed, as every V5 part; top: turned over, the top face on the bed. shrink: the part is
        written 1 / (1 - shrink) larger across the bed (x and z in the case frame), for a filament that prints that much small"""
        if shrink:
            k = 1.0 / (1.0 - shrink)
            m = m.scale([k, 1.0, k])
            frame = frame.scale([k, 1.0, k]) if frame is not None else None
        turn = (lambda q: q.rotate([-90, 0, 0])) if bed == 'back' else (lambda q: q.mirror([0, 0, 1]))
        m, ref = turn(m), turn(frame if frame is not None else m)
        me = m.to_mesh()
        t = trimesh.Trimesh(vertices=np.asarray(me.vert_properties)[:, :3], faces=np.asarray(me.tri_verts)); t.merge_vertices()
        b = ref.bounding_box()
        t.apply_translation([-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]])
        t.export(f'{out}/{name}.stl')
        return f'{name}: {np.round(t.extents, 1).tolist()} on the bed, {m.volume() / 1000:.1f} cm3, {len(t.split(only_watertight=False))} body'
    pre = 'p3-v6-'
    print(save(P['sleeve'], f'{pre}sleeve-walnut', shrink=SLEEVE_SHRINK))
    print(save(P['chassis'], f'{pre}chassis-black', shrink=CHASSIS_SHRINK))
    print(save(DR.status_window(), f'{pre}chassis-window-translucent', frame=P['chassis'], shrink=CHASSIS_SHRINK))
    t = CO.export(CO.collar(), f'{out}/{pre}encoder-collar-pla.stl')      # V5's collar for the 4 mm wall; PLA Matte from the shell's spool (README, Fixed decisions: Knob and collar)
    print(f'{pre}encoder-collar-pla: {np.round(t.extents, 1).tolist()}, watertight {t.is_watertight}')
    cc, wc, CLT = cleats()
    for m, name, rot in ((cc, 'cleat-case-black', [0, 90, 0]), (wc, 'cleat-wall-black', [90, 0, 0])):   # case cleat standing on end; wall cleat front face down
        me = m.rotate(rot).to_mesh(); t = trimesh.Trimesh(np.asarray(me.vert_properties)[:, :3], np.asarray(me.tri_verts)); t.merge_vertices()
        t.apply_translation(-t.bounds[0]); t.export(f'{out}/{pre}{name}.stl'); print(f'{pre}{name}: {np.round(t.extents, 1).tolist()}')
    # reused unchanged: V5's knob and Boot key. The diffuser is built here (since Dec 4; it was V5's files, copied): the
    # P3 rib is 0.7 now (panel.py), V5's files are 0.6, and GRID_H builds another grid depth
    here = os.path.dirname(os.path.abspath(__file__))
    reused = [('bar-knob', 'knob-pla'), ('bar-boot-key', 'boot-key')]
    if True:
        import diffuser as DF
        for m, name in zip(DF.split(DF.VARIANTS['white']), ('diffuser-face-white', 'diffuser-grid-black')):
            me = m.to_mesh(); t = trimesh.Trimesh(np.asarray(me.vert_properties)[:, :3], np.asarray(me.tri_verts), process=True)
            t.export(f'{out}/{pre}{name}.stl'); print(f'{pre}{name}: grid {DF.GRID_H:g}, {np.round(t.extents, 2).tolist()}, watertight {t.is_watertight}')
    for a, b in reused:
        shutil.copyfile(os.path.join(here, '..', 'stl', a + '.stl'), os.path.join(out, pre + b + '.stl'))
    print('reused:', ', '.join(pre + b for _, b in reused))
    print(dict(case=[round(2 * HW, 1), round(H, 1), D], wall=WALL, rim_gap=RIM_GAP, rebate=(REB_T, round(D - SEAT_Y, 2)), knob_x=KX,
               post_seat_from_back=round(DR.Y1 - (BOSS_Y + P3.SO_FLOOR), 2), under_tip_past_boss=round(ub_depth() + UB_L - ZO0, 2),
               sleeve_shrink=SLEEVE_SHRINK, chassis_shrink=CHASSIS_SHRINK))
    hits = 0
    for name, val in check(P):
        print(f'  {"ok  " if val < 0.05 else "HIT "} {name}: {val}')
        hits += val >= 0.05
    print('PASS' if not hits else f'FAIL ({hits})')
    sys.exit(1 if hits else 0)
