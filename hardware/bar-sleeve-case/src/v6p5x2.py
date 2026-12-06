"""V6 for the 128 x 32 P5 bar (two Waveshare P5 64x32 side by side, 640 x 160), draft 1 (Dec 5, 2026). Units mm.
NOT PRINTED, and the panels are NOT IN HAND: every panel number is panel.py's 'p5' profile (Waveshare's photos and
drawing, +/-1 mm). A one-off for the owner, like the 128 P4 V6.

    python3 v6p5x2.py ../stl/p5x2-v6                  # the print set (p5x2-v6-*.stl), the coupons and the checks
    V6P5X2_KNOB=0 python3 v6p5x2.py ../stl/p5x2-v6    # the no-knob version: adds the two parts that differ (-noknob)

What it is: the 128 P4 V6 (v6p4x2.py) moved to panel.py's 'p5x2' profile (one 640 x 160 "panel": A's centre at x -160,
B's at +160) with a 5 mm skin wall. The case is 668 x 188 x 77. What is new:
- **Skin** (walnut), four pieces, no glue: a top and a bottom plank (|x| < SEAM) and two U-shaped end caps. A half of
  this bar is 668 long and a quarter's L does not fit the bed; a cap (193 x 188) and a plank (312 x 15, across the bed's
  diagonal) do. V6 had planks and caps once (Nov 15-16) and dropped them for their screws (17 more, 8 on show) and the
  seams through the hood. Here the planks have no screw on top: each plank end carries a TONGUE_T tongue in the inner
  part of its wall (TONGUES: in front of the screen rim and behind it), and it lies in a pocket under the cap's return. A cap slides on along
  the bar (over the knob's tower on the right), its end wall takes two flat heads into the chassis's end wall, and its
  returns hold the planks' ends down. The top plank is placed along the bar by a rib on the chassis in a groove under it
  (PEG); the bottom plank by its two flat heads underneath. The lines (SKIN_GAP) are at x = +/-SEAM.
- **Knob** on the right end wall, its axis KNOB_DROP under the top, as the single P5 (the owner: "I want the knob to be
  on the side for this"). It is the V6 top knob turned onto the end wall: the tower, rails, M2.5 bosses, pocket, trim
  ring and knob are v6's and p4's, built at the top and turned (to_end()). The right cap's two flat heads sit under
  the trim ring (z 94 and 44) and the knob's two M2.5 hold the corner above. V6P5X2_KNOB=0: no knob, the left cap's screws.
  The encoder goes in before panel B (it sits behind the panel's right edge): servicing it means taking that panel out.
- **Chassis** (black PETG): one tray cut at JOINTS into three, as the P4 pair. S3 inboard on the right piece (S3_XU),
  the USB-C jack on a shelf over a pocket in the middle piece's back plate (the P4 pair's jack(), ASSUMED size).
- **Lines**: the planks print last. Build the chassis and caps, measure the caps' ends W apart (top and bottom), and set
  V6P5X2_PLANK_DX = (W - 2 (SEAM + G)) / 2 for 0.7 mm lines: walnut and PETG shrink differently over 333 mm, and the
  joints may sit open. TIP_CL leaves 1.5 past each tongue's tip so a cap always seats. The peg centres the plank, so the
  two lines differ by as much as the two joints do.
- **Diffuser** in three, seams at SEAMS on grid lines (5 mm pitch); the 3.0 mm grid the P5 profile asks for.
- **Cleats**: a case cleat across both joints, a 300 mm wall cleat with slotted outer holes.
The FM6127 driver chip on Waveshare's P5 is not in the matrix library's list: try one panel before building.
"""
import math, os, sys
os.environ['P4_PANEL'] = os.environ['PANEL'] = 'p5x2'
os.environ.setdefault('CASE_WALL', '5.0')
os.environ.setdefault('P4_PANEL_T', '14.8')          # the P5's drawing (p5.py's settings)
os.environ.setdefault('P4_HOUSE_H', '160.0')
os.environ.setdefault('P4_GRID_H', '3.0')            # the P5 profile's grid depth (p4.py's default, 2.4, is the P4's)
os.environ.setdefault('GRID_H', '1.5')               # ... and case.py's left at the P4's: p4 adds the grid's extra depth itself
                                                     # (panel_extra), so the profile's 3.0 here counted it twice (review, Dec 5)
KNOB = os.environ.get('V6P5X2_KNOB', '1') not in ('0', '', 'no', 'false')
if not KNOB:
    os.environ['TOP_SCREWS'] = '0'                   # p4: no M2.5 beside a knob that is not there (the ring's holes go with them)
import numpy as np
from manifold3d import Manifold, CrossSection, JoinType
import p4, v6                                  # p4 picks the panel profile: before panel
import panel
from p4 import box, cyl_y, cyl_z, ADD, DR, DF, V, H, D, HW, ZC, WALL
import case as C
import p4v55 as T
from v6 import KY, XE, ZIN0, ZIN1, ZO0, ZO1, along_x, cyl_x

V.KNOB_TOP = False
# the joints' wall tongues: their screws behind the P5's back (40), 6.5 further back than the P4's (the panel is thicker and
# the grid deeper); the tongues reach as far short of the back plate as on the P4 V6
v6.LEG_SCREW_Y, v6.LEG_Y1 = (45.0, 54.0), DR.Y1 - 5.5

# ---------------------------------------------------------------- settings
SEAM = 141.0                     # the skin's lines: a plank 282 between them (312 with its tongues: across the bed's diagonal)
G = v6.SKIN_GAP / 2
LAP_L = 16.0                     # a tongue's length under the cap, past the line
TONGUE_T, TONGUE_CL, TIP_CL = 2.4, 0.15, 1.5    # tongue thickness (of the 5 mm wall; 2.45 of the cap's return over it), its
                                 # clearance in the pocket, and past its tip: room for the lines to differ from drawn (shrink, joints)
LAP_END = 2.0                    # the tongues stop this short of the wall's front and back edges (v6's lap: no step in the line end-on)
# the tongues under each line, (front at the wall's inner face, back), y: in front of the screen rim's ridge (top only: the
# bottom wall starts at y 15, the front slants) and behind it. The cap keeps its whole section across the ridge (y 17-21.5):
# a pocket there would cut the ridge off its return. Each tongue's front is 45 deg back from the inner face (the pocket's roof,
# printed back-down), its back end 45 deg in plan (it hangs off the plank's end, printed back-down)
TONGUES = {1: ((LAP_END, 17.0), (21.6, None)), -1: ((21.6, None),)}
PLANK_DX = float(os.environ.get('V6P5X2_PLANK_DX', '0'))   # each plank end this much longer: print the planks last, to the caps
                                 # as built (README: the caps' ends measured W apart, PLANK_DX = (W - 2 (SEAM + G)) / 2)
PEG_HW, PEG_H, PEG_Y = 2.0, 1.5, (DR.YF + 6.0, DR.YF + 36.0)    # the top plank's locating rib on the chassis at x = 0
PEG_CL = 0.2
JOINTS = (-115.0, 115.0)         # the chassis's two joints: the middle piece 240 with its tongues and knuckles
SEAMS = (-100.0, 100.0)          # the diffuser's two seams: on grid lines, 20 cells from the centre
KNOB_DROP = 40.0                 # the knob's axis under the case top, as p5.py
KZ = H - KNOB_DROP
S3_XU = 195.0                    # the S3's USB edge (its left): the ribbon hook between its connector (252) and B in (272)
S3_MID = 8.0
ENC_RECESS = 1.2                 # pocket in the end wall over the encoder's board, between the rails (the P4 pair's)
CASE_CLEAT_HW, CASE_CLEAT_XS = 140.0, (-130.0, -50.0, 50.0, 130.0)   # over both joints: a screw each side of each
WALL_CLEAT_HW, WALL_CLEAT_XS, WALL_SLOT = 150.0, (-140.0, 0.0, 140.0), 2.5
JACK = tuple(float(q) for q in os.environ.get('V6P5X2_JACK', '26,11,28,13,7,18').split(','))   # ASSUMED, as the P4 pair's
JACK_X = 85.0                    # between panel B's data out (47) and the right joint's knuckles (from 107)
POCKET_D, POCKET_Z0, POCKET_H = 13.5, 32.0, 48.0
POCKET_WT, SHELF_T, JACK_CL = 1.6, 2.5, 0.5
JACK_Y = DR.Y0 - 0.5 - JACK[1] / 2  # the body ends 0.5 inside the back plate, as on the P4 pair
BOT_SCREWS = [(-60.0, KY), (60.0, KY)]          # the bottom plank's flat heads, underneath (on the middle piece)
CAP_SCREWS_L = list(v6.CAP_SCREWS)              # (y, z): z +/-50 from the centre
CAP_SCREWS_R = list(v6.CAP_SCREWS) if not KNOB else [(KY, ZC), (KY, ZC - 50.0)]   # under the trim ring (z 126-170)
CAP_SCREWS = [(y, z, -1) for y, z in CAP_SCREWS_L] + [(y, z, 1) for y, z in CAP_SCREWS_R]

# ---------------------------------------------------------------- the modules, set up for this bar
DR.HEADERS = [(float(x), float(z)) for x, z in panel.P['headers']]   # not turned: B in 272.3, A out -273, B out 47, A in -47.7
B_IN, A_OUT, B_OUT, A_IN = (h[0] for h in DR.HEADERS)
DR.SLED_SCREW = (V.SENSOR_X - 7.0, DR.SLED_SCREW[1])
DF.BUMP_XS = (-260.0, -160.0, -50.0, 50.0, 160.0, 260.0)   # two on each piece
DR.CLEAT_HW, DR.CLEAT_SCREWS = CASE_CLEAT_HW, [(x, DR.CLEAT_SCREWS[0][1]) for x in CASE_CLEAT_XS]
DR.S3_EDGE = S3_XU + 63.5
DR.S3_Z0 = ZC + S3_MID - 44.45 / 2
DR.s3 = lambda bx, by: (S3_XU + bx, DR.S3_Z0 + 44.45 - by)
DR.S3_HOLES = [DR.s3(bx, by) for bx, by in ((7.62, 15.875), (7.62, 35.56), (48.26, 35.56), (48.26, 15.875))]
DR.S3_NEO, DR.S3_BOOT = DR.s3(12.192, 41.021), DR.s3(14.58, 28.524)
DR.PORT_Z = DR.S3_Z0 + 44.45 - DR.USB_BY
DR.BTN_Z0, DR.BTN_Z1 = DR.PORT_Z + 8.8, DR.PORT_Z + 35.0
v6.s3_dir = lambda deg: (math.cos(math.radians(deg)), -math.sin(math.radians(deg)))
IDC_X = DR.s3(57.15, 0)[0]
p4.HOOK_X, p4.RIB_Z, p4.HOOK2_X, p4.IDC_Z = 0.0, ZC, round((IDC_X + B_IN) / 2, 1), ZC + 4.0
TIE_X = 30.0
v6.TIE_X0 = 2 * TIE_X - (DR.S3_EDGE - 63.8 - 1.0)
_posts = sorted({float(x) for x, _ in panel.P['inserts']})
_solid = [(x - 8.0, x + 8.0) for x in _posts if abs(x) > 20.0] + [(-16.0, 16.0)]
_blind = [(xj - 10.0, xj + 10.0) for xj in JOINTS]
_blind += [(c - 5.0, c + 5.0) for c in np.arange(-300.0, 301.0, 24.0) if all(abs(c - (a + b) / 2) > (b - a) / 2 + 9.0 for a, b in _solid + _blind)]
T.TIES = dict(top=_solid, bottom=_solid)
T.BLIND = dict(top=_blind, bottom=_blind)


def u(l):
    l = list(l)
    return Manifold.batch_boolean(l, ADD) if l else Manifold()


def xs(x0, x1):
    return box(x0, x1, -50, D + 50, -50, H + 50)


def to_end(m):
    """a part drawn on the top wall at x = 0 (v6's knob frame), turned onto the right end wall: the top's (0, KY, H) goes
    to (HW, KY, KZ), the top's up to +x. The top wall and the end wall have the same section (skin 5, gap 0.25, PETG 2.5)"""
    return m.rotate([0, 90, 0]).translate([HW - H, 0, KZ])


class knob_at_origin:
    """v6's and p4's knob parts are drawn on the top wall at DR.ENC_X with p4.top_screw_xy(): build them at x = 0"""
    def __enter__(self):
        self.s = DR.ENC_X
        DR.ENC_X = 0.0
    def __exit__(self, *a):
        DR.ENC_X = self.s


# ---------------------------------------------------------------- skin
def shell():
    """p4's shell round both panels, the bumpers inboard as v6, the right end the left one mirrored (no USB-C opening)"""
    saved = V.FEET, V.SCREW_XS
    V.FEET = [(math.copysign(XE - v6.FOOT_IN, fx), fy) for fx, fy in V.FEET]
    V.SCREW_XS = ()
    try:
        sh = V.shell2()
    finally:
        V.FEET, V.SCREW_XS = saved
    c = HW - 45.0
    return (sh - xs(c, 400)) + (sh ^ xs(-400, -c)).mirror([1, 0, 0])


def prism_x(cs, x0, x1):
    return Manifold.extrude(cs, x1 - x0).rotate([90, 0, 90]).translate([x0, 0, 0])


def tongue_body(sz, sx, yf, yb, grow=0.0, tip=0.0):
    """one tongue (grow 0) or its pocket (grow TONGUE_CL, tip TIP_CL), at the line on side sx, in the top (sz +1) or
    bottom wall: TONGUE_T of the wall's inner face from yf (at that face) to yb, LAP_L past the line"""
    t, zi = TONGUE_T, (H - WALL if sz > 0 else WALL)
    yb = D - LAP_END if yb is None else yb
    cs = v6.ccw([(yf, zi - sz * 0.01), (yb, zi - sz * 0.01), (yb, zi + sz * t), (yf + t, zi + sz * t)])
    if grow:                                              # the floor stays 0.02 under the inner face: the pocket shaves nothing below it
        cs = cs.offset(grow, JoinType.Miter) ^ v6.ccw([(-5, zi - sz * 0.02), (D + 5, zi - sz * 0.02), (D + 5, zi + sz * 10), (-5, zi + sz * 10)])
    dx = 0.0 if grow else PLANK_DX                        # the caps are printed first: their pockets never move with PLANK_DX
    root, end = SEAM - G + dx, SEAM + LAP_L + dx + tip
    lo = (SEAM + G - 1.0) if grow else (root - 1.0)
    m = prism_x(cs, *sorted((sx * lo, sx * end)))
    b = yb + (1.5 * grow + 0.75 if grow else 0.0)          # the back end, 45 deg in plan from the plank's end face; the pocket's
                                                           # 0.75 further: a plank moving out until its line shuts stays clear
    plan = [(sx * (root - 5), -5), (sx * (end + 5), -5), (sx * (end + 5), b - (end + 5 - root)), (sx * (root - 5), b + 5)]
    m = m ^ v6.along_z(plan, -5, H + 5)
    if not grow:                                          # a 0.5 lead-in on the tip's outer edge
        zo = zi + sz * t
        m = m - v6.along_y([(sx * (end - 0.5), zo + sz * 0.01), (sx * (end + 0.01), zo + sz * 0.01), (sx * (end + 0.01), zo - sz * 0.5)], -1, D + 1)
    return m


def tongues(sh, sz):
    """the plank's tongues, at both ends"""
    return u(sh ^ tongue_body(sz, sx, yf, yb) for sx in (-1, 1) for yf, yb in TONGUES[sz])


def pockets(sz):
    """the pockets in the caps' returns: the tongues TONGUE_CL larger, TIP_CL past their tips, open only at the line"""
    return u(tongue_body(sz, sx, yf, yb, TONGUE_CL, TIP_CL) for sx in (-1, 1) for yf, yb in TONGUES[sz])


def peg_groove():
    return box(-PEG_HW - PEG_CL, PEG_HW + PEG_CL, PEG_Y[0] - 0.3, PEG_Y[1] + 0.3, H - WALL - 0.01, ZO1 + PEG_H + 0.3)


def knob_skin_cuts():
    with knob_at_origin():
        return to_end(v6.knob_hole_tool() + p4.shell_top_screw_cuts())


def skin():
    """{name: manifold}: plank_top, plank_bottom, cap_left, cap_right"""
    sh = shell()
    mid = xs(-SEAM + G - PLANK_DX, SEAM - G + PLANK_DX)
    top_half, bot_half = box(-400, 400, -5, D + 5, ZC, H + 5), box(-400, 400, -5, D + 5, -5, ZC)
    out = dict(plank_top=(sh ^ mid ^ top_half) + tongues(sh, 1) - peg_groove(),
               plank_bottom=((sh ^ mid ^ bot_half) + tongues(sh, -1)) - u(v6.csk(x, y, 0.0, 'z', -1) for x, y in BOT_SCREWS))
    pk = pockets(1) + pockets(-1)
    for sx, name, screws in ((-1, 'cap_left', CAP_SCREWS_L), (1, 'cap_right', CAP_SCREWS_R)):
        cap = (sh ^ xs(*sorted((sx * (SEAM + G), sx * 400)))) - pk - u(v6.csk(y, z, sx * HW, 'x', sx) for y, z in screws)
        if sx > 0 and KNOB:
            cap = cap - knob_skin_cuts()
        out[name] = cap
    return out


# ---------------------------------------------------------------- chassis
def lands():
    """v6.lands() for this bar's screws: the bottom plank's, and the caps' on the end walls"""
    out = []
    for x, y in BOT_SCREWS:
        out.append(cyl_z(x, y, ZO0 - v6.LAND_H, ZO0 + 0.3, v6.LAND_OD, 64) - cyl_z(x, y, ZO0 - 1, ZO0 + 1, v6.LAND_ID, 48))
    xo = v6.XIN + DR.TRAY_WT
    for y, z, sx in CAP_SCREWS:
        a, b = sorted((sx * (xo - 0.3), sx * (xo + v6.LAND_H_END)))
        c, e = sorted((sx * (xo - 1), sx * (xo + 1)))
        out.append(cyl_x(y, z, a, b, v6.LAND_OD, 64) - cyl_x(y, z, c, e, v6.LAND_ID, 48))
    return u(out)


def pads(t):
    """v6.pads(): strips front to back under the planks only (none under the caps, which slide on: v6's rule), its rows
    on the end walls; none on the bottom screws' or the tongue screws' mouths, nor on the peg"""
    saved = v6.PLANK_SCREWS
    v6.PLANK_SCREWS = tuple(BOT_SCREWS)
    try:
        out = v6.pads(t)
    finally:
        v6.PLANK_SCREWS = saved
    for s in (-22.0, 22.0):                                 # two more strips, at +/-132, under the planks' ends
        out = out + (v6.pads(t.translate([-s, 0, 0])) ^ xs(*sorted((s * 4.5, s * 5.2)))).translate([s, 0, 0])
    keep = [box(xj + v6.TONGUE / 2 - 4.5, xj + v6.TONGUE / 2 + 4.5, y - 4.5, y + 4.5, -5, H + 5) for xj in JOINTS for y in v6.LEG_SCREW_Y]
    keep.append(box(-PEG_HW - 1.0, PEG_HW + 1.0, 0, D, ZC, H + 5))
    return out - u(keep)


def jack():
    """the P4 pair's: (adds, cuts, the jack's envelope, a plug's)"""
    w, t, l, nw, nt, pitch = JACK
    x0, x1 = JACK_X - w / 2 - JACK_CL, JACK_X + w / 2 + JACK_CL
    y_in = DR.Y1 - POCKET_D
    z1 = POCKET_Z0 + POCKET_H
    wt = POCKET_WT
    adds = box(x0 - wt, x1 + wt, y_in - wt, DR.Y0 + 0.01, POCKET_Z0 - wt, z1 + SHELF_T)
    cuts = [box(x0, x1, y_in, DR.Y1 + 1, POCKET_Z0, z1),
            box(JACK_X - nw / 2 - 0.3, JACK_X + nw / 2 + 0.3, JACK_Y - nt / 2 - 0.3, JACK_Y + nt / 2 + 0.3, z1 - 1, z1 + SHELF_T + 1)]
    cuts += [cyl_z(JACK_X + sx * pitch / 2, JACK_Y, z1 - 1, z1 + SHELF_T + 1, 3.4, 32) for sx in (-1, 1)]
    body = box(JACK_X - w / 2, JACK_X + w / 2, JACK_Y - t / 2, JACK_Y + t / 2, z1 + SHELF_T, z1 + SHELF_T + l)
    plug = box(JACK_X - 6.425, JACK_X + 6.425, JACK_Y - 3.5, JACK_Y + 3.5, z1 - 30.0, z1 + SHELF_T)
    return adds, u(cuts), body, plug


def knob_chassis():
    """(adds, cuts) of the knob's seat on the right end wall: v6's tower, drawer's rails, p4's M2.5 bosses and the
    pocket over the encoder's board, all built at the top and turned"""
    with knob_at_origin():
        tw_add, tw_cut = v6.tower()
        b_add, b_cut = p4.tray_top_bosses()
        rails = DR.enc_rails()
        hw, (by0, by1), _ = DR.enc_board()
        rec = box(-hw - DR.RAIL_CL, hw + DR.RAIL_CL, by0 - 1.0, by1 + 1.0, ZIN1 - 0.01, ZIN1 + ENC_RECESS)
    return to_end(tw_add + b_add + rails), to_end(tw_cut + b_cut + rec)


def tray():
    """the whole chassis before it is cut in three"""
    saved = DR.FASTEN, DR.INSERT_D, DR.INSERT_L, DR.tray, p4.TOP_SCREWS
    DR.FASTEN, DR.INSERT_D, DR.INSERT_L = v6.FASTEN, v6.INS_D, v6.INS_DEPTH
    p4.TOP_SCREWS = False                                         # the knob's M2.5 bosses are added, turned, below
    saved_sx, C.SCREW_XS = C.SCREW_XS, ()
    DR.tray = lambda **kw: saved[3](encoder=False, **kw)          # no encoder in the top wall: it is on the end wall
    try:
        t = T.tray(extra_dy=v6.BOSS_Y - v6.WASHER_REC[1] - (T.P3.FOOT_Y + T.FOOT_DY))
    finally:
        DR.FASTEN, DR.INSERT_D, DR.INSERT_L, DR.tray, p4.TOP_SCREWS = saved
        C.SCREW_XS = saved_sx
    outer = C.rr_cs(C.BORE_HX - DR.TRAY_CL, C.BORE_HZ - DR.TRAY_CL, C.BORE_R - DR.TRAY_CL)
    inner = C.rr_cs(C.BORE_HX - DR.TRAY_CL - DR.TRAY_WT, C.BORE_HZ - DR.TRAY_CL - DR.TRAY_WT, C.BORE_R - DR.TRAY_CL - DR.TRAY_WT)
    wall = C.prism_y(outer, DR.YF, DR.Y0 + 0.01) - C.prism_y(inner, DR.YF - 1, DR.Y0 + 0.02)
    t = t + (wall ^ box(v6.XIN - 1.5, C.BORE_HX + 1, DR.YF, C.PORT_Y + 5.5, DR.PORT_Z - 8.0, DR.BTN_Z1 + 1.5))   # the right wall: no window
    t = t - v6.s3_post_relief()
    t = t ^ C.prism_y(outer, 0, D)
    t = t - box(-400, 400, 0, DR.YF + v6.RIM_GAP + v6.FRONT_CL, -5, H + 5)
    adds = [v6.boss_wall(x, y, -1) for x, y in BOT_SCREWS] + [v6.boss_end(y, z, sx) for y, z, sx in CAP_SCREWS]
    t = t - u(cyl_y(x, z, v6.BOSS_Y - v6.WASHER_REC[1] - 1, v6.BOSS_Y, v6.WASHER_REC[0], 48) for x, z in v6.insert_xz())
    peg = box(-PEG_HW, PEG_HW, PEG_Y[0], PEG_Y[1], ZO1 - 0.3, ZO1 + PEG_H)
    t = t + u(adds) + pads(t) + lands() + peg
    if KNOB:
        k_add, k_cut = knob_chassis()
        t = (t + k_add) - k_cut
    j_add, j_cut, _, _ = jack()
    t = (t + j_add) - j_cut
    cuts = [v6.thread_z(x, y, -1) for x, y in BOT_SCREWS] + [v6.thread_x(y, z, sx) for y, z, sx in CAP_SCREWS]
    return t - u(cuts)


def chassis():
    """(left, middle, right, info)"""
    t = tray()
    bounds = (-400.0,) + JOINTS + (400.0,)
    pc = [t ^ xs(a, b) for a, b in zip(bounds, bounds[1:])]
    hit = 0.0
    for i, xj in enumerate(JOINTS):
        mv = lambda m: m.translate([xj - v6.JOINT_X, 0, 0])
        tg_add, tg_cut, r_cut = (mv(m) for m in v6.tongue_legs(v6.TONGUE_BOSS, v6.INSERT))
        kl_add, kl_cut, kr_add, kr_cut = (mv(m) for m in T.knuckles(v6.INSERT, v6.KN_GAP))
        hit += ((tg_add + kl_add) ^ (pc[i + 1] - kr_cut)).volume()
        pc[i] = (pc[i] + tg_add + kl_add) - tg_cut - kl_cut
        pc[i + 1] = ((pc[i + 1] - kr_cut) + kr_add) - r_cut - kr_cut
    biggest = lambda m: max(m.decompose(), key=lambda c: c.volume())
    lost = round(sum(m.volume() - biggest(m).volume() for m in pc), 2)
    # simplify(1e-3): the right joint left two zero-area triangles (a 0.01 step at the knuckle's bridge) that the STL shows
    # as a second, empty body; removing them moves nothing by more than 0.001
    return [biggest(m).simplify(1e-3) for m in pc] + [dict(joints_meet_the_next_piece_mm3=round(hit, 2), dropped_islands_mm3=lost)]


# ---------------------------------------------------------------- diffuser, in three
def diffuser(printed=False):
    """p4.diffuser_halves() for three pieces (the P4 pair's): {(piece, part): manifold} in DF's frame"""
    tint = p4.CASE_DIFFUSER == 'tint'
    sk = p4.TINT_GRAY + p4.TINT_WHITE if tint else DF.SKIN
    grid_h = DF.GRID_H
    DF.GRID_H = p4.tint_grid() if tint else grid_h
    wl, wr = p4.JOINT_WALLS
    sb = p4.JOINT_SETBACK
    try:
        d = DF.diffuser(skin=sk)
        hy = DF.PH / 2
        d = d + u(box(s - sb - wl, s + sb + wr, -hy + 0.29, hy - 0.29, sk - 0.01, sk + DF.GRID_H) for s in SEAMS)
    finally:
        DF.GRID_H = grid_h
    z1 = p4.TINT_GRAY if tint else DF.SKIN
    first, second = box(-400, 400, -400, 400, -1, z1), box(-400, 400, -400, 400, z1, sk)
    k = 1.0 / (1.0 - p4.DIFF_SHRINK) if printed else 1.0
    back = u(box(s - sb, s + sb, -400, 400, -5, 50) for s in SEAMS)
    boss_add, boss_cut = p4.bar_bosses() if p4.JOINT_BARS else ({}, {})
    bounds = (-400.0,) + SEAMS + (400.0,)
    out = {}
    for i, name in enumerate('amb'):
        piece = d ^ box(bounds[i], bounds[i + 1], -200, 200, -5, 20)
        black = (piece - first - second if tint else piece - first) - back
        for side, j in (('right', i - 1), ('left', i)):
            if p4.JOINT_BARS and 0 <= j < len(SEAMS):
                black = (black + u(boss_add[side]).translate([SEAMS[j], 0, 0])) - u(boss_cut[side]).translate([SEAMS[j], 0, 0])
        if tint:
            out[(name, 'gray')] = (piece ^ first).scale([k, k, 1.0])
            out[(name, 'white')] = (piece ^ second).scale([k, k, 1.0])
        else:
            out[(name, 'white')] = (piece ^ first).scale([k, k, 1.0])
        out[(name, 'black')] = black.scale([k, k, 1.0])
    return out


def diffuser_v6():
    return {k: p4.diffuser_in_case(m).translate([0, v6.RIM_GAP, 0]) for k, m in diffuser().items()}


# ---------------------------------------------------------------- what goes inside (checks, renders)
def panels():
    """both panels, not turned: a housing with ribs, insert bosses, shrouds, the VH4 power header (Waveshare's photo:
    (-32, +13) from a panel's centre, normal orientation); a ribbon plug on B in, B out and A in"""
    yf, yb = C.Y_FACE + p4.diffuser_stack(), C.PANEL_BACK - p4.PANEL_THIN + p4.panel_extra()
    ph = p4.HOUSE_H_MEASURED or 160.0
    parts = []
    for cx in (-160.0, 160.0):
        parts.append(box(cx - 160, cx + 160, yf, yf + 2.5, ZC - ph / 2, ZC + ph / 2))
        hous = box(cx - 160, cx + 160, yf + 2.5 - 0.01, yb, ZC - ph / 2, ZC + ph / 2) - box(cx - 154, cx + 154, yf, yb + 1, ZC - ph / 2 + 6, ZC + ph / 2 - 6)
        hous = hous + u(box(cx + x - 4.5, cx + x + 4.5, yf + 2.5, yb, ZC - ph / 2, ZC + ph / 2) for x in (-80.0, 0.0, 80.0))
        parts.append(hous)
        parts.append(box(cx - 32 - 9, cx - 32 + 9, yf + 2.5, yf + 10.0, ZC + 13 - 3.5, ZC + 13 + 3.5))    # VH4
    parts += [cyl_y(x, ZC + z, yf + 2.5, yb, 8.5, 32) for x, z in DR.INSERTS]
    parts += [box(x - 4.45, x + 4.45, yf + 2.5, yb - 1.0, ZC + z - 10.15, ZC + z + 10.15) for x, z in DR.HEADERS]
    parts += [box(x - 6.5, x + 6.5, yb - 1.0, yb + 8.0, ZC - 17.0, ZC + 17.0) for x in (B_IN, B_OUT, A_IN)]
    return u(parts).translate([0, v6.RIM_GAP, 0])


def screws():
    """seated, one manifold per group: skin (flat heads), back (the panel screws, the knuckles'), under (the tongues'), knob (M2.5)"""
    sk = [v6.flat_screw(x, y, 0.0, 'z', -1) for x, y in BOT_SCREWS]
    sk += [v6.flat_screw(y, z, sx * HW, 'x', sx) for y, z, sx in CAP_SCREWS]
    seat = v6.BOSS_Y - v6.WASHER_REC[1] + T.P3.SO_FLOOR
    back = [cyl_y(x, z, seat - 8.0, seat, 3.0, 24) + cyl_y(x, z, seat, seat + v6.HEAD_K, v6.HEAD_D, 32) for x, z in v6.insert_xz()]
    hid = []
    for xj in JOINTS:
        back += [cyl_y(xj - v6.JOINT_X + T.KN_SCREW_X, ZC + dz, v6.YB1 - 10.0, v6.YB1, 3.0, 24) for dz, _, _ in T.KNUCKLES]
        xm = xj + v6.TONGUE / 2
        hid += [cyl_z(xm, y, ZO1 - 10.0, ZO1, 3.0, 24) + cyl_z(xm, y, ZO0, ZO0 + 10.0, 3.0, 24) for y in v6.LEG_SCREW_Y]
    kn = Manifold()
    if KNOB:
        with knob_at_origin():
            kn = to_end(u(p4.top_screws_env()))
    return dict(skin=u(sk), back=u(back), under=u(hid), knob=kn)


def cleats():
    """(case cleat, wall cleat): the P4 V6's, the case cleat CASE_CLEAT_HW, the wall cleat with its outer holes slotted"""
    CLT = p4.cleat_setup()
    CLT.CLEAT_HW, CLT.CLEAT_SCREWS = DR.CLEAT_HW, DR.CLEAT_SCREWS
    wc = CLT.wall_cleat(hw=WALL_CLEAT_HW, xs=WALL_CLEAT_XS)
    cs = (CLT.WS_HEAD - CLT.WS_D) / 2
    for x, z in CLT.wall_screws(WALL_CLEAT_XS):
        if abs(x) > 1.0:
            ends = (z - WALL_SLOT, z + WALL_SLOT)
            wc = wc - Manifold.batch_hull([cyl_y(x, q, DR.Y1 - 1, DR.Y1 + CLT.T + 1, CLT.WS_D, 32) for q in ends]) \
                - Manifold.batch_hull([Manifold.cylinder(cs + 0.01, CLT.WS_HEAD / 2, CLT.WS_D / 2, 48).rotate([-90, 0, 0]).translate([x, DR.Y1 - 0.01, q]) for q in ends])
    # the case cleat lies over the two panel screws at x +/-7.5 (their heads stand 0.2 proud of the back): a hole round each
    seat = v6.BOSS_Y - v6.WASHER_REC[1] + T.P3.SO_FLOOR
    heads = u(cyl_y(x, z, seat - 1.0, DR.Y1 + CLT.T + 1, v6.HEAD_D + 1.0, 32) for x, z in v6.insert_xz() if abs(x) < CASE_CLEAT_HW)
    return CLT.case_cleat() - heads, wc


def build():
    left, mid, right, info = chassis()
    P = dict(skin=skin(), chassis_left=left, chassis_middle=mid, chassis_right=right, info=info, panel=panels(),
             diffuser=diffuser_v6(), standoffs=v6.standoffs(), screws=screws(), s3=DR.s3_envelope(), sensor=DR.sensor_envelope())
    P['jack'], P['plug'] = jack()[2:]
    if KNOB:
        with knob_at_origin():
            ring, knob, enc, pix = v6.trim_ring(), v6.knob().translate([0, KY, H]), p4.encoder_envelope(), v6.pixel()
        P.update(ring=to_end(ring), knob=to_end(knob), encoder=to_end(enc), pixel=to_end(pix))
    return P


# ---------------------------------------------------------------- checks
def bed_fit(m, turn=None):
    """(side of the smallest square the part's footprint fits, the angle to turn it by): printed back-down unless turn"""
    q = turn(m) if turn else m.rotate([-90, 0, 0])
    pts = np.vstack([np.asarray(p) for p in q.project().to_polygons()])
    best = (1e9, 0.0)
    for deg in np.arange(0.0, 180.0, 0.5):
        c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
        r = pts @ np.array([[c, s], [-s, c]])
        best = min(best, (max(np.ptp(r[:, 0]), np.ptp(r[:, 1])), deg))
    return best


def usb_plug_s3():
    return box(S3_XU - 28.0, S3_XU - 0.5, C.PORT_Y - 3.5, C.PORT_Y + 3.5, DR.PORT_Z - 6.425, DR.PORT_Z + 6.425)


def power_plug_b():
    """panel B's VH4 plug and the first of its wires, standing 12 mm behind the header"""
    yf = C.Y_FACE + p4.diffuser_stack() + v6.RIM_GAP
    return box(160 - 32 - 10, 160 - 32 + 10, yf + 10.0, yf + 22.0, ZC + 13 - 4.5, ZC + 13 + 4.5)


def holes(m):
    """openings through m seen along z"""
    return sum(1 for q in m.project().to_polygons() if sum(q[i][0] * q[(i + 1) % len(q)][1] - q[(i + 1) % len(q)][0] * q[i][1] for i in range(len(q))) < 0)


def check(P):
    """(rows, info): overlap volumes (mm3) that should be zero, and what each part meets as it goes on"""
    v = lambda a, b: round((a ^ b).volume(), 2)
    L, M, R = P['chassis_left'], P['chassis_middle'], P['chassis_right']
    ch = L + M + R
    S = P['skin']
    pt, pb, cl, cr = S['plank_top'], S['plank_bottom'], S['cap_left'], S['cap_right']
    sk = pt + pb + cl + cr
    caps = cl + cr
    dif = u(P['diffuser'].values())
    none = Manifold()
    enc, ring, pix, knob = P.get('encoder', none), P.get('ring', none), P.get('pixel', none), P.get('knob', none)
    inside = P['panel'] + P['standoffs'] + P['s3'] + P['sensor'] + enc + P['jack']
    posts = u(cyl_y(hx, hz, C.PCB_Y0 - 1, DR.Y0, DR.P3.S3_POST_D + 0.5, 32) for hx, hz in DR.S3_HOLES)
    sl = list(S.values())
    rows = [('chassis pieces, each other', round(v(L, M) + v(M, R) + v(L, R), 2)),
            ('skin / chassis', v(sk, ch)),
            ('skin pieces, each other', round(sum(v(a, b) for i, a in enumerate(sl) for b in sl[i + 1:]), 2)),
            ('chassis / panels', v(ch, P['panel'])), ('chassis / diffuser', v(ch, dif)), ('skin / diffuser', v(sk, dif)),
            ('skin 0.1 further back / diffuser (the rim keeps at least that)', v(sk.translate([0, 0.1, 0]), dif)),
            ('diffuser 0.25 further back / chassis (its flange has that behind it)', v(dif.translate([0, 0.25, 0]), ch)),
            ('diffuser pieces, each other', round(sum(v(a, b) for i, a in enumerate(P['diffuser'].values()) for b in list(P['diffuser'].values())[i + 1:]), 2)),
            ('chassis / standoffs', v(ch, P['standoffs'])), ('chassis less the S3\'s posts / S3', v(ch - posts, P['s3'])),
            ('chassis / sensor', v(ch, P['sensor'])), ('chassis / encoder', v(ch, enc)), ('ring / skin', v(ring, sk)), ('ring / chassis', v(ring, ch)),
            ('ring / encoder', v(ring, enc)), ('chassis / pixel', v(ch, pix)), ('knob / skin, ring, chassis', v(knob, sk + ring + ch)),
            ('chassis / jack; a plug in the pocket', round(v(ch, P['jack']) + v(ch, P['plug']), 2)),
            ('jack / panels, standoffs, S3, sensor, encoder', v(P['jack'], inside - P['jack'])),
            ('standoffs / encoder, S3, sensor, jack', v(P['standoffs'], enc + P['s3'] + P['sensor'] + P['jack'])),
            ('panels / S3, sensor, encoder, jack', v(P['panel'], P['s3'] + P['sensor'] + enc + P['jack'])),
            ('the USB plug in the S3 / chassis, panels, standoffs, jack, panel B\'s power plug', v(usb_plug_s3(), ch + P['panel'] + P['standoffs'] + P['jack'] + power_plug_b())),
            ('panel B\'s power plug / chassis, S3, jack', v(power_plug_b(), ch + P['s3'] + P['jack'])),
            ('skin, knob and tongue screws / panels, diffuser, S3, sensor, encoder, ring, jack', v(P['screws']['skin'] + P['screws']['under'] + P['screws']['knob'], P['panel'] + dif + P['s3'] + P['sensor'] + enc + ring + P['jack'])),
            ('skin screws / chassis and skin (every hole open to its screw)', v(P['screws']['skin'], ch + sk)),
            ('knob M2.5 / skin (their holes)', v(P['screws']['knob'], sk)),
            ('back screws / chassis (every hole open to its screw)', v(P['screws']['back'], ch - box(-400, 400, v6.BOSS_Y - v6.WASHER_REC[1] + T.P3.SO_FLOOR - 0.01, v6.BOSS_Y - v6.WASHER_REC[1] + T.P3.SO_FLOOR + 0.03, -5, H + 5))),
            ('back screws / panels, S3, sensor, encoder, jack', v(P['screws']['back'], inside - P['standoffs']))]
    for name, a, b in (('right piece', R, L + M), ('middle and right pieces', M + R, L)):
        rows.append((f'{name} slid on sideways (0.3-12 mm) / the rest', round(max(v(a.translate([q, 0, 0]), b) for q in (0.3, 1, 3, 6, 9, 12)), 2)))
    rows.append(('panels with their standoffs going in from the front (1-40 mm out) / chassis', round(max(v((P['panel'] + P['standoffs']).translate([0, -q, 0]), ch) for q in (1, 2, 4, 8, 16, 24, 32, 40)), 2)))
    # the skin goes on: planks laid on (top) and held up (bottom), then each cap slid on along the bar
    rest = ch + dif + P['panel'] + enc + P['s3'] + P['sensor']
    rows.append(('top plank lowered on (0.3-80 mm above) / chassis, diffuser, panels', round(max(v(pt.translate([0, 0, s]), rest) for s in (0.3, 0.5, 1, 2, 4, 8, 16, 32, 64, 80)), 2)))
    rows.append(('bottom plank raised on (0.3-80 mm below) / the same', round(max(v(pb.translate([0, 0, -s]), rest) for s in (0.3, 0.5, 1, 2, 4, 8, 16, 32, 64, 80)), 2)))
    travel = (0.3, 0.5, 1, 2, 4, 8, 12, 16, 17, 20, 30, 60, 100, 150, 200)
    for name, cap, sx in (('left cap', cl, -1), ('right cap', cr, 1)):
        rows.append((f'{name} slid on along the bar (0.3-200 mm out) / chassis, planks, diffuser, panels, encoder', round(max(v(cap.translate([sx * q, 0, 0]), rest + pt + pb) for q in travel), 2)))
    rows.append(('caps home: the planks held (each lifted / lowered 0.3 meets a cap; 1 = no)', 0.0 if v(pt.translate([0, 0, 0.3]), caps) > 0 and v(pb.translate([0, 0, -0.3]), caps) > 0 else 1.0))
    rows.append(('planks shifted 0.3 along the bar / caps (the lines and the tongues\' tips)', round(max(v((pt + pb).translate([q, 0, 0]), caps) for q in (-0.3, 0.3)), 2)))
    rows.append(('top plank shifted 0.3 along the bar / the peg (it is placed: should be > 0; 1 = not)', 0.0 if min(v(pt.translate([q, 0, 0]), ch) for q in (-0.3, 0.3)) > 0 else 1.0))
    rows.append(('each plank pushed 0.3 forward / caps (the pockets hold the tongues: should be > 0; 1 = not)', 0.0 if min(v(pt.translate([0, -0.3, 0]), caps), v(pb.translate([0, -0.3, 0]), caps)) > 0 else 1.0))
    near = lambda c, sx: c ^ xs(*sorted((sx * SEAM, sx * (SEAM + LAP_L + 2.0))))      # a cap's end at the line
    through = sum(holes(near(c, sx).rotate([90, 0, 0])) for c, sx in ((cl, -1), (cr, 1)))
    rows.append((f'the pockets reach no front edge: openings through the caps\' ends seen from the front: {through} (0)', float(through)))
    # walnut behind each line: sample a 0.1 strip along x = +/-SEAM through each wall, front to back
    def bare(sz):
        out = []
        for sx in (-1, 1):
            for y in np.arange(0.25, D, 0.5):
                z0, z1 = (H - WALL, H) if sz > 0 else (0.0, WALL)
                if (sk ^ box(sx * SEAM - 0.05, sx * SEAM + 0.05, y - 0.05, y + 0.05, z0 - 2.0, z1)).volume() < 1e-4:
                    out.append(round(float(y), 2))
        return out
    ok_bare = {1: lambda y: y < LAP_END + 0.6 or 16.4 < y < 21.9 or y > D - LAP_END - 1.2, -1: lambda y: y < 21.9 or y > D - LAP_END - 1.2}
    for sz, name in ((1, 'top'), (-1, 'bottom')):
        b = bare(sz)
        print(name, 'bare at', b) if os.environ.get('V6P5X2_DEBUG') else None
        rows.append((f'the {name} lines: open through (no walnut behind) at y {min(b) if b else "-"}-{max(b) if b else "-"}, {len(b) // 2} half-mm a line, all where meant (front, rim{"" if sz > 0 else " and the bottom hood"}, back)',
                     float(sum(1 for y in b if not ok_bare[sz](y)))))
    sx_, sy_ = DR.SLED_SCREW
    rows.append((f'the sensor sled\'s screw hole at x {sx_:g}: chassis in it, mm3', v(cyl_z(sx_, sy_, ZIN1 - 0.5, ZO1 + 0.5, 2.4, 24), ch)))
    # openings, seen from above and from the end: the holes meant, and no more
    arms = lambda cap, top: cap ^ box(-HW + WALL + 1, HW - WALL - 1, -5, D + 5, *((ZC, H + 5) if top else (-5, ZC)))
    endw = lambda cap: (cap ^ xs(*sorted((math.copysign(HW - WALL - 0.5, cap.bounding_box()[0] + cap.bounding_box()[3]), math.copysign(400, cap.bounding_box()[3]))))).rotate([0, 90, 0])
    want_r = 2 + (3 if KNOB else 0)
    for name, got, want in (('top plank', holes(pt), 0), ('bottom plank (flat heads)', holes(pb), len(BOT_SCREWS)),
                            ('right cap, top (the sensor\'s pinhole)', holes(arms(cr, True)), 1), ('left cap, top', holes(arms(cl, True)), 0),
                            ('caps, underneath', holes(arms(cl, False)) + holes(arms(cr, False)), 0),
                            ('left cap\'s end (flat heads)', holes(endw(cl)), 2), ('right cap\'s end (flat heads' + (', knob, two M2.5)' if KNOB else ')'), holes(endw(cr)), want_r)):
        rows.append((f'holes through the {name}: {got} ({want})', float(abs(got - want))))
    if KNOB:
        gap = ring.bounding_box()[0] - HW
        rows.append(('ring flange off the end, mm, less 0.3 (should be >= 0)', 0.0 if gap >= 0.3 else round(0.3 - gap, 2)))
    # hanging
    cc, wc = cleats()
    CLT = p4.cleat_setup()
    hung = [ch, sk, cc, P['screws']['back']]
    seated = lambda dx=0.0, dy=0.0, dz=0.0: round(sum(v(m.translate([dx, dy, dz]), wc) for m in hung), 2)
    hk = CLT.hook()
    rows.append(('case cleat / chassis and the screws on its back', v(cc, ch + P['screws']['back'])))
    rows.append(('wall cleat / chassis, skin, case cleat, back screws, hung', seated()))
    rows.append((f'lifted straight off the wall cleat (0.5 to {hk + 6:.0f} mm; hook {hk:.1f})', max(seated(dz=q) for q in np.arange(0.5, hk + 6.01, 0.5))))
    rows.append(('a plug in the pocket / wall cleat, hung', v(P['plug'], wc)))
    rows.append(('hanging: above the hook, pushed to the wall from 10 mm off, then lowered', max([seated(dy=-q, dz=hk + 1.0) for q in (10, 5, 2, 1, 0.5, 0)] + [seated(dz=q) for q in np.arange(hk + 1.0, 0, -0.5)])))
    free = min(q for q in np.arange(0, hk + 8, 0.25) if all(seated(dy=-d, dz=q) == 0 for d in np.arange(1.0, CLT.T + 2.01, 1.0)))
    rows.append((f'it must be lifted {free:.2f} mm before it pulls off the wall (the hook, {hk:.1f}; info)', 0.0 if abs(free - hk) < 1.5 else free))
    slide = max(q for q in np.arange(0, 3.01, 0.1) if seated(dx=q) == 0 and seated(dx=-q) == 0)
    rows.append((f'hung, it slides {slide:.1f} mm each way before a stop (info)', 0.0 if slide <= p4.CLEAT_STOPS[0] + 0.11 else slide))
    fit = {}
    for k, m in list(S.items()) + [('chassis_left', L), ('chassis_middle', M), ('chassis_right', R), ('wall_cleat', wc)]:
        fit[k] = bed_fit(m)
    fit['case_cleat'] = bed_fit(cc)
    for k, m in diffuser(printed=True).items():
        if k[1] == 'black':
            fit['diffuser_' + k[0]] = bed_fit(m, turn=lambda q: q)
    worst = max(fit.values())[0]
    rows.append((f'largest part on the bed: a {worst:.1f} mm square (256 less a 5 mm margin a side: 246)', 0.0 if worst <= 246.0 else round(worst - 246.0, 1)))
    return rows, dict(fit={k: (round(a, 1), b) for k, (a, b) in fit.items()}, chassis=P['info'])


def coupons(P):
    """the prints that carry what is new: a line (the top plank's end with its tongue, and the cap's corner with the
    pocket), the knob's end (the right cap's and the right chassis piece's end walls round it), the USB-C pocket"""
    x0 = SEAM - 12.0
    out = {'line-plank-walnut': P['skin']['plank_top'] ^ xs(x0, SEAM + LAP_L + 1.0),
           'line-cap-walnut': P['skin']['cap_right'] ^ xs(SEAM, SEAM + LAP_L + 14.0) ^ box(-400, 400, -5, D + 5, ZC, H + 5)}
    if KNOB:
        win = box(HW - 40.0, HW + 1.0, -5, D + 5, KZ - 32.0, H + 5)
        out['knob-end-walnut'] = P['skin']['cap_right'] ^ win
        out['knob-end-black'] = P['chassis_right'] ^ win
    w = JACK[0] / 2 + JACK_CL + POCKET_WT
    out['usb-pocket-black'] = P['chassis_middle'] ^ box(JACK_X - w - 4.0, JACK_X + w + 4.0, DR.Y1 - POCKET_D - POCKET_WT - 14.0, DR.Y1 + 1,
                                                        POCKET_Z0 + 14.0, POCKET_Z0 + POCKET_H + SHELF_T + 6.0)
    return out


if __name__ == '__main__':
    import shutil, trimesh
    out = sys.argv[1] if len(sys.argv) > 1 else '.'
    os.makedirs(os.path.join(out, 'coupons'), exist_ok=True)
    P = build()
    rows, info = check(P)
    bad = [r for r in rows if r[1] != 0]
    for name, val in rows:
        print(('  ok  ' if val == 0 else ' FAIL ') + f'{name}: {val}')
    print('bed fit:', info['fit'])

    def save(m, name, turn='back', deg=0.0, frame=None):
        f = lambda q: (q.rotate([-90, 0, 0]) if turn == 'back' else q).rotate([0, 0, deg])
        m, ref = f(m), f(frame if frame is not None else m)
        me = m.to_mesh()
        t = trimesh.Trimesh(vertices=np.asarray(me.vert_properties)[:, :3], faces=np.asarray(me.tri_verts)); t.merge_vertices()
        b = ref.bounding_box()
        t.apply_translation([-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]])
        t.export(os.path.join(out, name + '.stl'))
        return f'{name}: {np.round(t.extents, 1).tolist()} on the bed, {m.volume() / 1000:.1f} cm3, {len(t.split(only_watertight=False))} body'
    pre = 'p5x2-v6-'
    nk = '' if KNOB else '-noknob'
    fit = info['fit']
    if KNOB:
        for k in ('plank_top', 'plank_bottom', 'cap_left'):
            print(save(P['skin'][k], f'{pre}skin-{k.replace("_", "-")}-walnut', deg=fit[k][1]))
        print(save(P['chassis_left'], f'{pre}chassis-left-black')); print(save(P['chassis_middle'], f'{pre}chassis-middle-black'))
        print(save(DR.status_window(), f'{pre}chassis-right-window-translucent', frame=P['chassis_right']))
        for (piece, part), m in diffuser(printed=True).items():
            print(save(m, f'{pre}diffuser3-{piece}-{part}', 'flat', frame=u(q for (pc, _), q in diffuser(printed=True).items() if pc == piece)))
        cc, wc = cleats()
        print(save(cc, f'{pre}cleat-case-black', deg=fit['case_cleat'][1])); print(save(wc.rotate([180, 0, 0]), f'{pre}cleat-wall-black', deg=bed_fit(wc)[1]))
        for k, m in coupons(P).items():
            print(save(m, f'coupons/coupon-{pre}{k}'))
        src = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'stl')
        for a, b in (('p4-v6/p4-v6-trim-ring-black', 'trim-ring-black'), ('p4-v6/p4-v6-knob-white', 'knob-white'), ('p4/p4-diffuser-bar', 'diffuser-bar-black-x4'),
                     ('p4/p4-sensor-sled', 'sensor-sled-black'), ('p4/p4-boot-key', 'boot-key')):
            shutil.copyfile(os.path.join(src, a + '.stl'), os.path.join(out, pre + b + '.stl'))
    print(save(P['skin']['cap_right'], f'{pre}skin-cap-right{nk}-walnut', deg=fit['cap_right'][1]))
    print(save(P['chassis_right'], f'{pre}chassis-right{nk}-black'))
    print('version:', 'knob on the right end, %g under the top' % KNOB_DROP if KNOB else 'no knob', '; info', info['chassis'])
    if bad:
        print(f'{len(bad)} check(s) failed'); sys.exit(1)
