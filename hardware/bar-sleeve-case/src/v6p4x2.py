"""V6 for the 128 x 32 P4 bar (two Waveshare P4 64x32 side by side, 512 x 128), draft 1 (Dec 4, 2026). Units mm.
NOT PRINTED. A one-off for the owner, wall first; not one of the boards to be sold.

    python3 v6p4x2.py ../stl/p4x2-v6                  # the print set (p4x2-v6-*.stl), the coupons and the checks
    V6P4X2_KNOB=0 python3 v6p4x2.py ../stl/p4x2-v6    # the no-knob version: adds the two parts that differ (-noknob)

What it is: the P4 V6 (v6.py) built round panel.py's 'p4x2' profile (one 512 x 128 "panel": panel A's centre at x -128,
B's at +128) at a 5 mm skin wall, with what a bar this long needs. v6.py, p4.py, p4v55.py and drawer.py do the work; this
file sets them up, moves the knob and the S3, and cuts the parts to fit the X2D's 256 mm bed.
- **Skin** (walnut): v6's top and bottom halves, each cut at x = 0 into two L-shaped quarters. A pair is made one half
  again by a glued seam key, as on the 128 P3 V6 (the owner, Dec 4): butted, V_GROOVE x 45 deg each side on the edges
  that show, the faces hollowed HOLLOW behind the rim except a LAND along the edges that show, and left dry, a PLA key KEY_T thick in a rebate
  across the seam inside the top wall and one inside the bottom, KEY_CL under the bore, slow two-part epoxy. The glued
  halves go on as the single P4 V6's do. No screw at the centre line. 5 mm wall (CASE_WALL): the owner found the 128
  P3's 4 mm halves too flexible off the chassis (Dec 1), and each quarter here has one end wall, not two.
  The right end has no USB-C opening (the port is on the back).
- **Knob** on top at the right end (KNOB_X, the owner: "I really want top-right to work"): v6's tower, trim ring and
  knob moved there. Its two M2.5 screws hold that corner, so the top has one flat head, at the left end. The encoder
  rises with the thicker wall, so the top wall has a pocket ENC_RECESS deep over its board (the pairs' fix).
  V6P4X2_KNOB=0: no knob hole, tower, rails or M2.5 holes, and a flat head at each end of the top. The light sensor
  stays. The firmware starts without an encoder.
- **Chassis** (black PETG): one tray (p4v55.tray: twelve posts for M3 x 30 standoffs) cut at JOINTS into three pieces,
  each joint v6's tongues and p4v55's knuckles. The middle piece spans the panel seam and the skin's centre joint.
- **S3** inboard on the right piece, its USB edge toward the centre (S3_XU), S3_MID above centre height; a panel-mount
  USB-C extension's jack stands on a shelf over a pocket in the back plate of the middle piece (jack()), its mouth
  down: the plug goes up into it from the pocket and the cable leaves down the back, on a wall or a desk. The jack's
  size is ASSUMED (JACK: SparkFun CAB-15455, not in hand): measure it and set V6P4X2_JACK before printing the middle piece.
- **Panels** in their normal orientation (data in on the right seen from the front): S3 -> panel B in -> B out -> A in.
  That is the firmware's natural chain order (S3 -> right panel first): check with the identify screen before
  adding a setting.
- **Diffuser**: p4's three-colour stack in three pieces, seams at SEAMS (on grid lines), each seam p4's two solid
  walls and its bars. The middle piece bridges the panel seam.
- **Cleats**: the P4 V6's case cleat on the middle piece; a wall cleat WALL_CLEAT_HW long, its outer holes slotted for
  levelling.
Not here yet: label recesses (not a board to be sold), print plates, renders in img/.
"""
import math, os, sys
os.environ['P4_PANEL'] = 'p4x2'
os.environ.setdefault('CASE_WALL', '5.0')
KNOB = os.environ.get('V6P4X2_KNOB', '1') not in ('0', '', 'no', 'false')
if not KNOB:
    os.environ['TOP_SCREWS'] = '0'                 # p4: no M2.5 screws beside a knob that is not there
import numpy as np
from manifold3d import Manifold, CrossSection
import p4, v6                                  # p4 picks the panel profile: before panel
import panel
from p4 import box, cyl_y, cyl_z, ADD, DR, DF, V, H, D, HW, ZC, WALL
import case as C
import p4v55 as T
from v6 import KY, XE, ZIN0, ZIN1, ZO0, ZO1, along_x, cyl_x

# ---------------------------------------------------------------- settings
KNOB_X = 228.0                   # the knob: 231 is where the trim ring meets the corner round
JOINTS = (-95.0, 95.0)           # the chassis's two joints (the left piece of each carries the tongues and blocks)
SEAMS = (-80.0, 80.0)            # the diffuser's two seams: on grid lines, 20 cells from the centre
S3_XU = 175.0                    # the S3's USB edge (its left), as far right as panel B's data-in plug allows: 76 mm from the jack, so
                                 # the extension's cable runs up out of the jack and across in one easy bend (at 117.65, 18 mm, it had to loop)
S3_MID = 8.0                     # the board's middle above the case's: at centre height the USB plug meets panel B's power wires
HOLLOW, LAND = 0.3, 2.0          # the skin's centre joint: faces relieved, except a land along their edges
KEY_HX, KEY_T, KEY_CL = 60.0, 1.2, 0.1     # seam key: half length along the bar (the 128 P3's is 48), thickness, under the bore
KEY_Y = (DR.YF + 6.0, D - 6.0)   # ... front to back: behind the rim's seat, short of the back edge
ENC_RECESS = 1.2                 # pocket in the top wall over the encoder's board (1.3 of the 2.5 left), between the rails
CASE_CLEAT_HW, CASE_CLEAT_XS = 120.0, (-110.0, -50.0, 50.0, 110.0)   # the case cleat: 240 mm, on all three chassis pieces (it lies over each joint's top knuckle screw)
WALL_CLEAT_HW, WALL_CLEAT_XS, WALL_SLOT = 150.0, (-140.0, 0.0, 140.0), 2.5   # 300 mm, three screws; the outer two in slots +/-2.5
# the USB-C jack (ASSUMED until measured): body width across the ears, thickness, length; the nose that goes through the
# shelf (w, t); the ears' M3 holes' pitch. V6P4X2_JACK=w,t,l,nose_w,nose_t,pitch
JACK = tuple(float(q) for q in os.environ.get('V6P4X2_JACK', '26,11,28,13,7,18').split(','))
JACK_X = 71.0                    # the jack's axis: between panel B's data out (46.8) and the right joint's knuckles (from 87)
JACK_Y = 61.0                    # ... front to back: the body ends 0.5 inside the back plate, the plug sits inside the pocket
POCKET_D, POCKET_Z0, POCKET_H = 13.5, 32.0, 48.0    # the pocket: depth from the back face, its floor (over the bottom louvers), height (a 30 mm plug and 8 of travel)
POCKET_WT, SHELF_T, JACK_CL = 1.6, 2.5, 0.5

# ---------------------------------------------------------------- the modules, set up for this bar
DR.HEADERS = [(float(x), float(z)) for x, z in panel.P['headers']]   # not turned: A in -47.2, A out -209.2, B in 208.8, B out 46.8
A_IN, A_OUT, B_IN, B_OUT = (h[0] for h in DR.HEADERS)
DR.ENC_X = KNOB_X
DR.SLED_SCREW = (V.SENSOR_X - 7.0, DR.SLED_SCREW[1])   # the P4 sled's front screw, 7 mm left of the chip as on the single (48 for 55)
DF.BUMP_XS = (-200.0, -120.0, -40.0, 40.0, 120.0, 200.0)   # two on each piece, clear of the bars' bosses (p4.py's rule)
DR.CLEAT_HW, DR.CLEAT_SCREWS = CASE_CLEAT_HW, [(x, DR.CLEAT_SCREWS[0][1]) for x in CASE_CLEAT_XS]
_ts_xy = p4.top_screw_xy
p4.top_screw_xy = lambda: [(KNOB_X - p4.TS_X, KY), (KNOB_X + p4.TS_X, KY)]
# the S3 as Adafruit draws it (not turned): board point (bx from the USB edge, by from the long edge nearest the USB-C,
# now the top one) -> case (x, z). drawer.s3_envelope() draws the board from S3_EDGE - 63.5 to S3_EDGE.
DR.S3_EDGE = S3_XU + 63.5
DR.S3_Z0 = ZC + S3_MID - 44.45 / 2
DR.s3 = lambda bx, by: (S3_XU + bx, DR.S3_Z0 + 44.45 - by)
DR.S3_HOLES = [DR.s3(bx, by) for bx, by in ((7.62, 15.875), (7.62, 35.56), (48.26, 35.56), (48.26, 15.875))]
DR.S3_NEO, DR.S3_BOOT = DR.s3(12.192, 41.021), DR.s3(14.58, 28.524)
DR.PORT_Z = DR.S3_Z0 + 44.45 - DR.USB_BY
DR.BTN_Z0, DR.BTN_Z1 = DR.PORT_Z + 8.8, DR.PORT_Z + 35.0            # only sizes the window drawer.tray() cuts in the right wall (closed again below)
v6.s3_dir = lambda deg: (math.cos(math.radians(deg)), -math.sin(math.radians(deg)))
IDC_X = DR.s3(57.15, 0)[0]
IDC_Z = DR.S3_Z0 + 44.45 - (5.0 + 39.4) / 2
# ribbon hooks: one pair on the B out -> A in run, one between the S3's connector and B in. The tie loop sits left of the jack.
p4.HOOK_X, p4.RIB_Z, p4.HOOK2_X, p4.IDC_Z = 0.0, ZC, round((IDC_X + B_IN) / 2, 1), ZC + 4.0
TIE_X = 30.0
v6.TIE_X0 = 2 * TIE_X - (DR.S3_EDGE - 63.8 - 1.0)
# louver rows: solid round the posts (the two at the panel seam share one tie), blind 10 mm every 24 and 20 across each joint
_solid = [(-136.0, -120.0), (-16.0, 16.0), (120.0, 136.0)]
_blind = [(xj - 10.0, xj + 10.0) for xj in JOINTS]
_blind += [(c - 5.0, c + 5.0) for c in np.arange(-228.0, 229.0, 24.0) if all(abs(c - (a + b) / 2) > (b - a) / 2 + 9.0 for a, b in _solid + _blind)]
T.TIES = dict(top=_solid, bottom=_solid)
T.BLIND = dict(top=_blind, bottom=_blind)

TOP_XS = (-XE,) if KNOB else (-XE, XE)       # flat heads on top: the knob's two M2.5 hold the right end
BOT_XS = (-XE, XE)
SKIN_SCREWS = [(x, KY, 1) for x in TOP_XS] + [(x, KY, -1) for x in BOT_XS]      # (x, y, top / bottom)
# the fallback centre screws: a boss, a land and an insert hole in the chassis at the centre line, top and bottom, and no
# hole in the skin. If a glued half bows at the centre, drill it there (on the line, KY from the back edge, through the
# key), countersink it and fit an M3 x 10 flat head like the others; until then the insert is never seen.
CENTRE_SCREWS = [(0.0, KY, 1), (0.0, KY, -1)]


def u(l):
    l = list(l)
    return Manifold.batch_boolean(l, ADD) if l else Manifold()


def xs(x0, x1):
    return box(x0, x1, -50, D + 50, -50, H + 50)


def section(m, a=0.0):
    """the cross-section of m at x = a, in (z, y)"""
    return m.rotate([0, 90, 0]).slice(-a)


def prism(cs, x0, x1):
    """section()'s cross-section from x0 to x1"""
    return Manifold.extrude(cs, x1 - x0).rotate([0, -90, 0]).translate([x1, 0, 0])


class knob_at_origin:
    """v6's knob parts are drawn at x = 0: build them there, then move them to KNOB_X"""
    def __enter__(self):
        self.s = p4.top_screw_xy, DR.ENC_X
        p4.top_screw_xy, DR.ENC_X = _ts_xy, 0.0
    def __exit__(self, *a):
        p4.top_screw_xy, DR.ENC_X = self.s


def at_knob(m):
    return m.translate([KNOB_X, 0, 0])


# ---------------------------------------------------------------- skin
def shell():
    """p4's shell round both panels, the bumpers inboard of the screws as v6, the right end the left one mirrored (no
    USB-C opening), the knob's holes at KNOB_X"""
    saved = V.FEET, V.KNOB_TOP, V.SCREW_XS
    V.FEET = [(math.copysign(XE - v6.FOOT_IN, fx), fy) for fx, fy in V.FEET]
    V.KNOB_TOP, V.SCREW_XS = False, ()                          # no V5 knob hole, no screw holes underneath (V6 leaves those screws out)
    try:
        sh = V.shell2()
    finally:
        V.FEET, V.KNOB_TOP, V.SCREW_XS = saved
    c = HW - 45.0
    sh = (sh - xs(c, 400)) + (sh ^ xs(-400, -c)).mirror([1, 0, 0])
    if KNOB:
        sh = sh - p4.shell_top_screw_cuts() - at_knob(v6.knob_hole_tool())
    return sh


def key_rebate(sz):
    """the seam key's rebate in the top (sz +1) or bottom wall's inner face; its front end at 45 deg: printed back-down
    that end is the rebate's ceiling"""
    d = KEY_T + KEY_CL
    zi = H - WALL if sz > 0 else WALL
    y0, y1 = KEY_Y[0] - 0.2, KEY_Y[1] + 0.2
    return along_x([(y0 - d, zi - sz * 0.01), (y1, zi - sz * 0.01), (y1, zi + sz * d), (y0, zi + sz * d)], -KEY_HX - 0.2, KEY_HX + 0.2)


def seam_keys():
    return {sz: box(-KEY_HX, KEY_HX, KEY_Y[0], KEY_Y[1], *sorted(((H - WALL if sz > 0 else WALL) + sz * KEY_CL, (H - WALL if sz > 0 else WALL) + sz * (KEY_CL + KEY_T))))
            for sz in (1, -1)}


def skin():
    """{name: manifold}: top_left, top_right, bottom_left, bottom_right"""
    saved = v6.PLANK_SCREWS, v6.SEAM
    v6.PLANK_SCREWS = ((-XE, KY),)
    try:
        hv = v6.skin_two(shell())                               # the lap, the line, the ends' countersinks and the left end's flat heads
        hv['half_bottom'] = hv['half_bottom'] - v6.csk(XE, KY, 0.0, 'z', -1)
        if not KNOB:
            hv['half_top'] = hv['half_top'] - v6.csk(XE, KY, H, 'z', 1)
        v6.SEAM = 0.0
        out = {}
        for name, half, sz in (('top', hv['half_top'], 1), ('bottom', hv['half_bottom'], -1)):
            v_left, v_right = v6.seam_cut(1, sz)
            # the hollow: behind the screen rim, from the bore out to LAND under the outer face and LAND short of the
            # back edge. In front of the rim the hood's whole section is land: every edge there shows.
            zi, zo = (H - WALL, H) if sz > 0 else (WALL, 0.0)
            hollow = box(-HOLLOW, HOLLOW, DR.YF + 1.0, D - LAND, *sorted((zi - sz * 0.01, zo - sz * LAND)))
            cut = hollow + key_rebate(sz)
            out[f'{name}_left'] = (half ^ xs(-400, 0)) - v_left - cut
            out[f'{name}_right'] = (half ^ xs(0, 400)) - v_right - cut
    finally:
        v6.PLANK_SCREWS, v6.SEAM = saved
    return out


# ---------------------------------------------------------------- chassis
def lands():
    """v6.lands() for this bar's screws"""
    out = []
    for x, y, sz in SKIN_SCREWS + CENTRE_SCREWS:
        zo = ZO1 if sz > 0 else ZO0
        out.append(cyl_z(x, y, *sorted((zo - sz * 0.3, zo + sz * v6.LAND_H)), v6.LAND_OD, 64) - cyl_z(x, y, zo - 1, zo + 1, v6.LAND_ID, 48))
    xo = v6.XIN + DR.TRAY_WT
    for sx in (-1, 1):
        for y, z in v6.CAP_SCREWS:
            a, b = sorted((sx * (xo - 0.3), sx * (xo + v6.LAND_H_END)))
            c, e = sorted((sx * (xo - 1), sx * (xo + 1)))
            out.append(cyl_x(y, z, a, b, v6.LAND_OD, 64) - cyl_x(y, z, c, e, v6.LAND_ID, 48))
    return u(out)


def pads(t):
    """v6.pads() along the whole bar: it lays strips from x -110 to 110, so it is run on the tray moved a window at a time"""
    out = v6.pads(t)
    for s in (-220.0, 220.0):
        out = out + (v6.pads(t.translate([-s, 0, 0])) ^ xs(-112.0, 112.0)).translate([s, 0, 0])
    keep = [box(x - 4.5, x + 4.5, KY - 4.5, KY + 4.5, -5, H + 5) for x in BOT_XS + (0.0,)]
    keep += [box(xj + v6.TONGUE / 2 - 4.5, xj + v6.TONGUE / 2 + 4.5, y - 4.5, y + 4.5, -5, H + 5) for xj in JOINTS for y in v6.LEG_SCREW_Y]   # the tongue screws' countersinks
    return out - u(keep)


def jack():
    """(adds, cuts, the jack's envelope, a plug's): a pocket in the back plate, open to the back, with the jack on a
    shelf over it, mouth down. The jack's ears take two M3 from below through the shelf (its own screws). Printed
    back-down the pocket's front wall is a bridge JACK[0] + 1 wide; the shelf and the walls are vertical."""
    w, t, l, nw, nt, pitch = JACK
    x0, x1 = JACK_X - w / 2 - JACK_CL, JACK_X + w / 2 + JACK_CL
    y_in = DR.Y1 - POCKET_D
    z1 = POCKET_Z0 + POCKET_H                                   # the shelf's underside
    wt = POCKET_WT
    adds = box(x0 - wt, x1 + wt, y_in - wt, DR.Y0 + 0.01, POCKET_Z0 - wt, z1 + SHELF_T)
    cuts = [box(x0, x1, y_in, DR.Y1 + 1, POCKET_Z0, z1),
            box(JACK_X - nw / 2 - 0.3, JACK_X + nw / 2 + 0.3, JACK_Y - nt / 2 - 0.3, JACK_Y + nt / 2 + 0.3, z1 - 1, z1 + SHELF_T + 1)]
    cuts += [cyl_z(JACK_X + sx * pitch / 2, JACK_Y, z1 - 1, z1 + SHELF_T + 1, 3.4, 32) for sx in (-1, 1)]
    body = box(JACK_X - w / 2, JACK_X + w / 2, JACK_Y - t / 2, JACK_Y + t / 2, z1 + SHELF_T, z1 + SHELF_T + l)
    plug = box(JACK_X - 6.425, JACK_X + 6.425, JACK_Y - 3.5, JACK_Y + 3.5, z1 - 30.0, z1 + SHELF_T)   # the largest plug housing the spec allows, 30 long
    return adds, u(cuts), body, plug


def tray():
    """the whole chassis before it is cut in three: v6.chassis() for this bar"""
    saved = DR.FASTEN, DR.INSERT_D, DR.INSERT_L, DR.tray, p4.TOP_SCREWS
    DR.FASTEN, DR.INSERT_D, DR.INSERT_L = v6.FASTEN, v6.INS_D, v6.INS_DEPTH
    p4.TOP_SCREWS = False                                       # the knob's M2.5 bosses are added below
    saved_sx, C.SCREW_XS = C.SCREW_XS, ()                       # no V5 screws from below: no bosses for them
    if not KNOB:
        DR.tray = lambda **kw: saved[3](encoder=False, **kw)
    try:
        t = T.tray(extra_dy=v6.BOSS_Y - v6.WASHER_REC[1] - (T.P3.FOOT_Y + T.FOOT_DY))
    finally:
        DR.FASTEN, DR.INSERT_D, DR.INSERT_L, DR.tray, p4.TOP_SCREWS = saved
        C.SCREW_XS = saved_sx
    if KNOB:                                                    # p4.tray_top_bosses() tells left from right by the sign of x:
        with knob_at_origin():                                  # built at the origin, then moved
            b_add, b_cut = p4.tray_top_bosses()
        t = (t + at_knob(b_add)) - at_knob(b_cut)
    outer = C.rr_cs(C.BORE_HX - DR.TRAY_CL, C.BORE_HZ - DR.TRAY_CL, C.BORE_R - DR.TRAY_CL)
    inner = C.rr_cs(C.BORE_HX - DR.TRAY_CL - DR.TRAY_WT, C.BORE_HZ - DR.TRAY_CL - DR.TRAY_WT, C.BORE_R - DR.TRAY_CL - DR.TRAY_WT)
    wall = C.prism_y(outer, DR.YF, DR.Y0 + 0.01) - C.prism_y(inner, DR.YF - 1, DR.Y0 + 0.02)
    t = t + (wall ^ box(v6.XIN - 1.5, C.BORE_HX + 1, DR.YF, C.PORT_Y + 5.5, DR.PORT_Z - 8.0, DR.BTN_Z1 + 1.5))   # the right wall: no window
    t = t - v6.s3_post_relief()
    t = t ^ C.prism_y(outer, 0, D)                                                   # no crush ribs
    t = t - box(-400, 400, 0, DR.YF + v6.RIM_GAP + v6.FRONT_CL, -5, H + 5)
    adds = [v6.boss_wall(x, y, sz) for x, y, sz in SKIN_SCREWS + CENTRE_SCREWS] + [v6.boss_end(y, z, sx) for sx in (-1, 1) for y, z in v6.CAP_SCREWS]
    t = t - u(cyl_y(x, z, v6.BOSS_Y - v6.WASHER_REC[1] - 1, v6.BOSS_Y, v6.WASHER_REC[0], 48) for x, z in v6.insert_xz())
    t = t + u(adds) + pads(t) + lands()
    if KNOB:
        with knob_at_origin():
            tw_add, tw_cut = v6.tower()
        hw, (by0, by1), _ = DR.enc_board()
        rec = box(KNOB_X - hw - DR.RAIL_CL, KNOB_X + hw + DR.RAIL_CL,     # between the rails' inner faces: rails and M2.5 bosses keep the wall
                   by0 - 1.0, by1 + 1.0, ZIN1 - 0.01, ZIN1 + ENC_RECESS)
        t = (t + at_knob(tw_add)) - at_knob(tw_cut) - rec
    j_add, j_cut, _, _ = jack()
    t = (t + j_add) - j_cut
    cuts = [v6.thread_z(x, y, sz) for x, y, sz in SKIN_SCREWS + CENTRE_SCREWS] + [v6.thread_x(y, z, sx) for sx in (-1, 1) for y, z in v6.CAP_SCREWS]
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
    return [biggest(m) for m in pc] + [dict(joints_meet_the_next_piece_mm3=round(hit, 2), dropped_islands_mm3=lost)]


# ---------------------------------------------------------------- diffuser, in three
def diffuser(printed=False):
    """p4.diffuser_halves() for three pieces: {(piece, part): manifold} in DF's frame; piece 'a' (left), 'm', 'b'.
    Each seam is p4's: two solid walls, the black set back from the joint plane, and the bars' bosses either side."""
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
        for side, j in (('right', i - 1), ('left', i)):          # the seam on this piece's left edge, and on its right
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
    """both panels as p4.panel_p4() draws one, not turned: housing, ribs, insert bosses, shrouds, the VH4 power header;
    a ribbon plug on B in, B out and A in"""
    yf, yb = C.Y_FACE + p4.diffuser_stack(), C.PANEL_BACK - p4.PANEL_THIN + p4.panel_extra()
    ph = p4.HOUSE_H_MEASURED or 128.0
    parts = []
    for cx in (-128.0, 128.0):
        parts.append(box(cx - 128, cx + 128, yf, yf + 2.5, ZC - ph / 2, ZC + ph / 2))
        hous = box(cx - 128, cx + 128, yf + 2.5 - 0.01, yb, ZC - ph / 2, ZC + ph / 2) - box(cx - 122, cx + 122, yf, yb + 1, ZC - ph / 2 + 6, ZC + ph / 2 - 6)
        hous = hous + u(box(cx + x - 4.5, cx + x + 4.5, yf + 2.5, yb, ZC - ph / 2, ZC + ph / 2) for x in (-64.0, 0.0, 64.0))
        parts.append(hous)
        parts.append(box(cx - 21.7 - 9, cx - 21.7 + 9, yf + 2.5, yf + 10.0, ZC + 7.3 - 3.5, ZC + 7.3 + 3.5))    # VH4
    parts += [cyl_y(x, ZC + z, yf + 2.5, yb, 8.5, 32) for x, z in DR.INSERTS]
    parts += [box(x - 4.45, x + 4.45, yf + 2.5, yb - 1.0, ZC + z - 10.15, ZC + z + 10.15) for x, z in DR.HEADERS]
    parts += [box(x - 6.5, x + 6.5, yb - 1.0, yb + 8.0, ZC - 17.0, ZC + 17.0) for x in (B_IN, B_OUT, A_IN)]
    return u(parts).translate([0, v6.RIM_GAP, 0])


def screws():
    """seated, one manifold per group: skin (flat heads), back (twelve panel screws, the knuckles'), under (the tongues')"""
    sk = [v6.flat_screw(x, y, H if sz > 0 else 0.0, 'z', sz) for x, y, sz in SKIN_SCREWS]
    sk += [v6.flat_screw(y, z, sx * HW, 'x', sx) for sx in (-1, 1) for y, z in v6.CAP_SCREWS]
    seat = v6.BOSS_Y - v6.WASHER_REC[1] + T.P3.SO_FLOOR
    back = [cyl_y(x, z, seat - 8.0, seat, 3.0, 24) + cyl_y(x, z, seat, seat + v6.HEAD_K, v6.HEAD_D, 32) for x, z in v6.insert_xz()]
    hid = []
    for xj in JOINTS:
        back += [cyl_y(xj - v6.JOINT_X + T.KN_SCREW_X, ZC + dz, v6.YB1 - 10.0, v6.YB1, 3.0, 24) for dz, _, _ in T.KNUCKLES]
        xm = xj + v6.TONGUE / 2
        hid += [cyl_z(xm, y, ZO1 - 10.0, ZO1, 3.0, 24) + cyl_z(xm, y, ZO0, ZO0 + 10.0, 3.0, 24) for y in v6.LEG_SCREW_Y]
    return dict(skin=u(sk), back=u(back), under=u(hid), knob=u(p4.top_screws_env()) if KNOB else Manifold())


def cleats():
    """(case cleat, wall cleat): the P4 V6's, the wall cleat 2 x WALL_CLEAT_HW long with its outer screws in slots"""
    CLT = p4.cleat_setup()
    CLT.CLEAT_HW, CLT.CLEAT_SCREWS = DR.CLEAT_HW, DR.CLEAT_SCREWS
    wc = CLT.wall_cleat(hw=WALL_CLEAT_HW, xs=WALL_CLEAT_XS)
    cs = (CLT.WS_HEAD - CLT.WS_D) / 2
    for x, z in CLT.wall_screws(WALL_CLEAT_XS):
        if abs(x) > 1.0:                                        # the hole and its countersink, drawn out into a slot
            ends = (z - WALL_SLOT, z + WALL_SLOT)
            wc = wc - Manifold.batch_hull([cyl_y(x, q, DR.Y1 - 1, DR.Y1 + CLT.T + 1, CLT.WS_D, 32) for q in ends]) \
                - Manifold.batch_hull([Manifold.cylinder(cs + 0.01, CLT.WS_HEAD / 2, CLT.WS_D / 2, 48).rotate([-90, 0, 0]).translate([x, DR.Y1 - 0.01, q]) for q in ends])
    return CLT.case_cleat(), wc


def build():
    left, mid, right, info = chassis()
    with knob_at_origin():
        ring, knob, enc, pix = v6.trim_ring(), v6.knob().translate([0, KY, H]), p4.encoder_envelope(), v6.pixel()
    P = dict(skin=skin(), keys=seam_keys(), chassis_left=left, chassis_middle=mid, chassis_right=right, info=info, panel=panels(),
             diffuser=diffuser_v6(), standoffs=v6.standoffs(), screws=screws(), s3=DR.s3_envelope(), sensor=DR.sensor_envelope())
    P['jack'], P['plug'] = jack()[2:]
    if KNOB:
        P.update(ring=at_knob(ring), knob=at_knob(knob), encoder=at_knob(enc), pixel=at_knob(pix))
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
    """the extension's plug in the S3's port: the largest housing the spec allows, 28 long, pointing toward the centre"""
    return box(S3_XU - 28.0, S3_XU - 0.5, C.PORT_Y - 3.5, C.PORT_Y + 3.5, DR.PORT_Z - 6.425, DR.PORT_Z + 6.425)


def power_plug_b():
    """panel B's VH4 plug and the first of its wires, standing 12 mm behind the header"""
    yf = C.Y_FACE + p4.diffuser_stack() + v6.RIM_GAP
    return box(128 - 21.7 - 10, 128 - 21.7 + 10, yf + 10.0, yf + 22.0, ZC + 7.3 - 4.5, ZC + 7.3 + 4.5)


def check(P):
    """(rows, info): overlap volumes (mm3) that should be zero, and what each part meets as it goes on"""
    v = lambda a, b: round((a ^ b).volume(), 2)
    L, M, R = P['chassis_left'], P['chassis_middle'], P['chassis_right']
    ch = L + M + R
    top, bot = P['skin']['top_left'] + P['skin']['top_right'], P['skin']['bottom_left'] + P['skin']['bottom_right']
    sk = top + bot
    dif = u(P['diffuser'].values())
    keys = P['keys'][1] + P['keys'][-1]
    none = Manifold()
    enc, ring, pix = P.get('encoder', none), P.get('ring', none), P.get('pixel', none)
    inside = P['panel'] + P['standoffs'] + P['s3'] + P['sensor'] + enc + P['jack']
    posts = u(cyl_y(hx, hz, C.PCB_Y0 - 1, DR.Y0, DR.P3.S3_POST_D + 0.5, 32) for hx, hz in DR.S3_HOLES)   # they stand in the envelope's holes
    sl = list(P['skin'].values())
    rows = [('chassis pieces, each other', round(v(L, M) + v(M, R) + v(L, R), 2)),
            ('skin / chassis', v(sk, ch)),
            ('skin quarters, each other', round(sum(v(a, b) for i, a in enumerate(sl) for b in sl[i + 1:]), 2)),
            ('seam keys / skin, chassis', round(v(keys, sk) + v(keys, ch), 2)),
            ('seam keys: a 0.3 step at the seam hits both quarters of a pair (1 = no)', 0.0 if all(v(P['keys'][sz].translate([0, 0, 0.3 * sz]), P['skin'][n]) > 0 for sz, pair in ((1, ('top_left', 'top_right')), (-1, ('bottom_left', 'bottom_right'))) for n in pair) else 1.0),
            ('chassis / panels', v(ch, P['panel'])), ('chassis / diffuser', v(ch, dif)), ('skin / diffuser', v(sk, dif)),
            ('skin 0.1 further back / diffuser (the rim keeps at least that)', v(sk.translate([0, 0.1, 0]), dif)),
            ('diffuser 0.25 further back / chassis (its flange has that behind it)', v(dif.translate([0, 0.25, 0]), ch)),
            ('diffuser pieces, each other', round(sum(v(a, b) for i, a in enumerate(P['diffuser'].values()) for b in list(P['diffuser'].values())[i + 1:]), 2)),
            ('chassis / standoffs', v(ch, P['standoffs'])), ('chassis less the S3\'s posts / S3', v(ch - posts, P['s3'])),
            ('chassis / sensor', v(ch, P['sensor'])), ('chassis / encoder', v(ch, enc)), ('ring / skin', v(ring, sk)), ('ring / chassis', v(ring, ch)),
            ('ring / encoder', v(ring, enc)), ('chassis / pixel', v(ch, pix)),
            ('chassis / jack; a plug in the pocket', round(v(ch, P['jack']) + v(ch, P['plug']), 2)),
            ('jack / panels, standoffs, S3, sensor, encoder', v(P['jack'], inside - P['jack'])),
            ('standoffs / encoder, S3, sensor, jack', v(P['standoffs'], enc + P['s3'] + P['sensor'] + P['jack'])),
            ('panels / S3, sensor, encoder, jack', v(P['panel'], P['s3'] + P['sensor'] + enc + P['jack'])),
            ('the USB plug in the S3 / chassis, panels, standoffs, jack, panel B\'s power plug', v(usb_plug_s3(), ch + P['panel'] + P['standoffs'] + P['jack'] + power_plug_b())),
            ('panel B\'s power plug / chassis, S3, jack', v(power_plug_b(), ch + P['s3'] + P['jack'])),
            ('skin, knob and tongue screws / panels, diffuser, S3, sensor, encoder, ring, jack', v(P['screws']['skin'] + P['screws']['under'] + P['screws']['knob'], P['panel'] + dif + P['s3'] + P['sensor'] + enc + ring + P['jack'])),
            ('skin screws / chassis and skin (every hole open to its screw)', v(P['screws']['skin'], ch + sk)),
            ('back screws / chassis (every hole open to its screw)', v(P['screws']['back'], ch - box(-400, 400, v6.BOSS_Y - v6.WASHER_REC[1] + T.P3.SO_FLOOR - 0.01, v6.BOSS_Y - v6.WASHER_REC[1] + T.P3.SO_FLOOR + 0.03, -5, H + 5))),
            ('back screws / panels, S3, sensor, encoder, jack', v(P['screws']['back'], inside - P['standoffs']))]
    # the joints slide together along the bar; the panels go in from the front; each glued half lifts straight off
    for name, a, b in (('right piece', R, L + M), ('middle and right pieces', M + R, L)):
        rows.append((f'{name} slid on sideways (0.3-12 mm) / the rest', round(max(v(a.translate([q, 0, 0]), b) for q in (0.3, 1, 3, 6, 9, 12)), 2)))
    rows.append(('panels with their standoffs going in from the front (1-40 mm out) / chassis', round(max(v((P['panel'] + P['standoffs']).translate([0, -q, 0]), ch) for q in (1, 2, 4, 8, 16, 24, 32, 40)), 2)))
    rest = ch + dif + P['panel'] + enc + P['s3'] + P['sensor']
    for name, half, d, other in (('top half', top + P['keys'][1], 1, bot), ('bottom half', bot + P['keys'][-1], -1, top)):
        rows.append((f'{name} (glued, with its key) lifted straight off (0.3-80 mm) / chassis, diffuser, panels, encoder, S3, sensor, the other half',
                     round(max(v(half.translate([0, 0, d * s]), rest + other) for s in (0.3, 0.5, 1, 2, 4, 8, 16, 32, 64, 80)), 2)))
    rows.append((f'top half lowered {v6.SKIN_GAP - 0.02:.2f} (the line shut) / bottom half', v(top.translate([0, 0, -(v6.SKIN_GAP - 0.02)]), bot)))
    fb = u(v6.flat_screw(x, y, H if sz > 0 else 0.0, 'z', sz) for x, y, sz in CENTRE_SCREWS)
    rows.append(('fallback centre screws, if fitted / panels, diffuser, S3, jack (their bosses / ribbon hooks below)', v(fb, P['panel'] + dif + P['s3'] + P['jack'])))
    rows.append(('fallback centre screws, if fitted / chassis (the hole open to its screw)', v(fb, ch)))
    sx_, sy_ = DR.SLED_SCREW
    rows.append((f'the sensor sled\'s screw hole at x {sx_:g}: chassis in it, mm3', v(cyl_z(sx_, sy_, ZIN1 - 0.5, ZO1 + 0.5, 2.4, 24), ch)))
    rows.append(('top half shifted 0.3 left or right / bottom half', round(max(v(top.translate([q, 0, 0]), bot) for q in (-0.3, 0.3)), 2)))
    # openings: seen from above (below), the holes through each glued half are the ones meant, and no more
    holes = lambda m: sum(1 for q in m.project().to_polygons() if sum(q[i][0] * q[(i + 1) % len(q)][1] - q[(i + 1) % len(q)][0] * q[i][1] for i in range(len(q))) < 0)
    want_top = len(TOP_XS) + 1 + (3 if KNOB else 0)               # flat heads, the sensor's pinhole, the knob's hole and two M2.5
    rows.append((f'holes through the top half: {holes(top)} ({want_top}: flat heads, pinhole' + (', knob, two M2.5)' if KNOB else ')'), float(abs(holes(top) - want_top))))
    rows.append((f'holes through the bottom half: {holes(bot)} ({len(BOT_XS)}: flat heads)', float(abs(holes(bot) - len(BOT_XS)))))
    if KNOB:
        gap = ring.bounding_box()[2] - top.bounding_box()[5]
        rows.append(('ring flange above the top, mm, less 0.3 (should be >= 0)', 0.0 if gap >= 0.3 else round(0.3 - gap, 2)))
    # hanging
    cc, wc = cleats()
    CLT = p4.cleat_setup()
    hung = [ch, sk, cc, P['screws']['back']]
    seated = lambda dx=0.0, dy=0.0, dz=0.0: round(sum(v(m.translate([dx, dy, dz]), wc) for m in hung), 2)
    hk = CLT.hook()
    rows.append(('case cleat / chassis and the screws on its back', v(cc, ch + P['screws']['back'])))
    rows.append(('wall cleat / chassis, skin, case cleat, back screws, hung', seated()))
    rows.append((f'lifted straight off the wall cleat (0.5 to {hk + 6:.0f} mm; hook {hk:.1f})', max(seated(dz=q) for q in np.arange(0.5, hk + 6.01, 0.5))))
    rows.append(('a plug in the pocket / wall cleat, hung (the cable leaves below the cleat)', v(P['plug'], wc)))
    rows.append(('hanging: above the hook, pushed to the wall from 10 mm off, then lowered', max([seated(dy=-q, dz=hk + 1.0) for q in (10, 5, 2, 1, 0.5, 0)] + [seated(dz=q) for q in np.arange(hk + 1.0, 0, -0.5)])))
    free = min(q for q in np.arange(0, hk + 8, 0.25) if all(seated(dy=-d, dz=q) == 0 for d in np.arange(1.0, CLT.T + 2.01, 1.0)))
    rows.append((f'it must be lifted {free:.2f} mm before it pulls off the wall (the hook, {hk:.1f}; info)', 0.0 if abs(free - hk) < 1.5 else free))
    slide = max(q for q in np.arange(0, 3.01, 0.1) if seated(dx=q) == 0 and seated(dx=-q) == 0)
    rows.append((f'hung, it slides {slide:.1f} mm each way before a stop (info)', 0.0 if slide <= p4.CLEAT_STOPS[0] + 0.11 else slide))
    fit = {}
    for k, m in list(P['skin'].items()) + [('chassis_left', L), ('chassis_middle', M), ('chassis_right', R), ('wall_cleat', wc)]:
        fit[k] = bed_fit(m)
    for k, m in diffuser(printed=True).items():
        if k[1] == 'black':
            fit['diffuser_' + k[0]] = bed_fit(m, turn=lambda q: q)
    worst = max(fit.values())[0]
    rows.append((f'largest part on the bed: a {worst:.1f} mm square (256 less a 5 mm margin a side: 246)', 0.0 if worst <= 246.0 else round(worst - 246.0, 1)))
    return rows, dict(fit={k: (round(a, 1), b) for k, (a, b) in fit.items()}, chassis=P['info'])


def coupons(P):
    """the three prints that carry what is new: the centre joint (two stubs of the top quarters and a short key), and
    the USB-C pocket and shelf cut out of the middle chassis piece (try the real jack and a plug in it)"""
    out = {'centre-joint-left-walnut': P['skin']['top_left'] ^ xs(-30.0, 0.0), 'centre-joint-right-walnut': P['skin']['top_right'] ^ xs(0.0, 30.0),
           'centre-joint-key-pla': P['keys'][1] ^ xs(-28.0, 28.0)}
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

    def save(m, name, turn='back', deg=0.0, frame=None):
        """back: the case's back on the bed, turned deg about the vertical (a quarter is longer than the bed and lies
        across it); flat: as modelled. frame: another part whose place on the bed this one shares (a second colour)."""
        f = lambda q: (q.rotate([-90, 0, 0]) if turn == 'back' else q).rotate([0, 0, deg])
        m, ref = f(m), f(frame if frame is not None else m)
        me = m.to_mesh()
        t = trimesh.Trimesh(vertices=np.asarray(me.vert_properties)[:, :3], faces=np.asarray(me.tri_verts)); t.merge_vertices()
        b = ref.bounding_box()
        t.apply_translation([-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]])
        t.export(os.path.join(out, name + '.stl'))
        return f'{name}: {np.round(t.extents, 1).tolist()} on the bed, {m.volume() / 1000:.1f} cm3, {len(t.split(only_watertight=False))} body'
    pre = 'p4x2-v6-'
    nk = '' if KNOB else '-noknob'
    fit = info['fit']
    if KNOB:
        for k in ('top_left', 'bottom_left', 'bottom_right'):
            print(save(P['skin'][k], f'{pre}skin-{k.replace("_", "-")}-walnut', deg=fit[k][1]))
        print(save(P['keys'][1], f'{pre}seam-key-pla-x2', 'flat'))
        print(save(P['chassis_left'], f'{pre}chassis-left-black')); print(save(P['chassis_middle'], f'{pre}chassis-middle-black'))
        print(save(DR.status_window(), f'{pre}chassis-right-window-translucent', frame=P['chassis_right']))
        for (piece, part), m in diffuser(printed=True).items():
            print(save(m, f'{pre}diffuser3-{piece}-{part}', 'flat', frame=u(q for (pc, _), q in diffuser(printed=True).items() if pc == piece)))
        cc, wc = cleats()
        print(save(cc, f'{pre}cleat-case-black')); print(save(wc.rotate([180, 0, 0]), f'{pre}cleat-wall-black', deg=bed_fit(wc)[1]))
        for k, m in coupons(P).items():
            print(save(m, f'coupons/coupon-{pre}{k}', 'flat' if 'key' in k else 'back'))
        # the parts taken unchanged from the P4 builds, under this set's names (CI holds those folders to their code)
        src = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'stl')
        for a, b in (('p4-v6/p4-v6-trim-ring-black', 'trim-ring-black'), ('p4-v6/p4-v6-knob-white', 'knob-white'), ('p4/p4-diffuser-bar', 'diffuser-bar-black-x4'),
                     ('p4/p4-sensor-sled', 'sensor-sled-black'), ('p4/p4-boot-key', 'boot-key')):
            shutil.copyfile(os.path.join(src, a + '.stl'), os.path.join(out, pre + b + '.stl'))
    # the two parts that differ without a knob
    print(save(P['skin']['top_right'], f'{pre}skin-top-right{nk}-walnut', deg=fit['top_right'][1]))
    print(save(P['chassis_right'], f'{pre}chassis-right{nk}-black'))
    print('version:', 'knob at x %g' % KNOB_X if KNOB else 'no knob', '; info', info['chassis'])
    print('bed fit (square side, mm):', {k: a for k, (a, _) in fit.items()})
    hits = 0
    for name, val in rows:
        print(f'  {"ok  " if abs(val) < 0.05 else "HIT "} {name}: {val}')
        hits += abs(val) >= 0.05
    print('PASS' if not hits else f'FAIL ({hits})')
    sys.exit(1 if hits else 0)
