"""V7 for the 128 x 32 P3 bar (two P3 panels, 384 x 96): the case with no chassis. Units mm. Nothing here is printed.

PARKED (Dec 20): V7 is drawn round the 3.2 acrylic sheet, which is dropped for printed dark gray diffusers, and its base
is V6's 128 as it was at main c30acae. V6.1 (v6p3x2.py since Dec 20) asserts no tint sheet and changed the base, so this
script runs at c30acae only (git checkout c30acae -- hardware/bar-sleeve-case); CI no longer builds it. stl/p3x2-v7 is that
commit's set, kept as it was.

    python3 v7p3x2.py ../stl/p3x2-v7     # the print set (p3x2-v7-*.stl, reused parts and coupons included) and the checks

It builds V6's 128 (5 mm wall, 3.2 sheet) fresh in a temporary folder first (the V6 base; never part of the set), then V7's
parts from it. V7_BASE=<folder> keeps that base there and reuses it while working on this script or the renders.
V7_BORE_L (default 404.0): the bore's length the diffuser halves' flanges are sized from (a printed sleeve's, measured).

What it is (design: the V7 Case Design doc, draft 6): the 5 mm PLA Matte sleeve of the 128 P3 V6 is the structure, and its
own 45 deg rim is the front stop. The stack (acrylic, diffuser halves, the spliced panel pair) floats: it sits PLAY
forward of its V6 place, against the rim. Two PETG doors close the back, hooked into an undercut groove inside the top
wall and screwed from below, and push the stack forward through springs over the standoffs (N_SPRINGS: eight, the design value; twelve fit). The S3 rides on a
carrier on panel B. The sleeve differs from V6's: a plain bore to the back edge with a 0.6 lead-in, the groove (its lip
blunt: LIP_FLAT 0.5 upright at the tip, then 45 deg over HOOK_RUN 0.6, then upright GR_RELIEF behind the doors' outer face;
room round the tongue, so a door up to 0.4 tall for its bore swings shut and bears on the 45 deg faces), six countersinks in one
line, the USB-C opening a slot, no sensor pinhole, a shorter top seam key, and the rim deeper on the two long edges
(rim_fill(): overlap on a centred sheet 2.0 top, 1.5 bottom, V6's 1.1 elsewhere; RIM_TOP, RIM_BOT say why they differ), on a
55 deg seat (SEAT_DEG: 0.70 of the 45 deg seat's outward push on the walls; a back-down overhang of about 980 mm2 a half).
The doors (doors()): a 2.5 plate, outer face at Y_OUT, printed outer face down; the tongue's rear in that plane; a rim; a
land per standoff (land_y); V6's louver bands and slots, cleat bosses, and on door B its status window and Boot funnel;
blocks with inserts for the six screws from below (under()), their underside on the hinge arc. A 45 deg scarf joins
them (B on first, A over it). HOOK_PATH is the checked way on.
The module (carrier(), end_plate(), springs()): the S3 keeps V6's place on a PETG carrier (V6 chassis B's posts, light tube,
Boot guide, USB-C frame and stop on a bridge CAR_BED deep, 2.5 off door B), clamped under panel B's outer standoff pair by
1.6 tabs; end plate A (PETG) is clamped under panel A's. Those four standoffs stand TAB_T further back (TABBED). Bumpers on
both sit BUMP_C off the end walls. Springs over the standoffs (sprung_places()), each located by the standoff inside it, its back end on
a flat land on the door (lands(): a stadium, run up where the top row's springs are met low), the standoff's stop too: all
SP_L long shut. The springs are the ones bought (generic: 8.0 OD, 6.8 ID, 0.6 wire, 40 free, trimmed to 37; SP_RATE 0.30 an
estimate: 4.45 squeeze, about 1.34 N each, 10.7 N over eight, 16.0 over twelve); none has been measured. D21570 is the
catalogue equivalent. The doors tie the walls only while each hook bears on its 45 deg faces (tie review, Dec 12):
hence eight springs, the room round the tongue and the 55 deg seat. The USB-C slot also reaches USB_FRONT forward, for a thinner stack.
The collar (collar_v7()): collar.py's, its plug down to the 5 mm wall's inner face, the pocket square to the encoder's body,
three ribs in its bore gripping the bushing; the pocket is sized to an unmeasured body (ENC_BODY).
Cables (plugged into the S3 before it is screwed to the carrier, as V6's assembly step 2): the ribbon and the power leads
leave past the S3's left end (x under 137 the carrier is open from panel B's back to the bridge); the QT cable leaves over
the S3's top edge (x 143 to 170, between the board and the bridge, 18 deep). Within 12 behind the board the carrier has
only what V6 chassis B had there.
Print orientations: sleeve halves back down; doors outer face down; the carrier back down (its bridge's back on the bed);
end plate A front down (the face on the panel); the collar flange top down (as collar.py's).
The print set: those parts, named p3x2-v7-<part>[-side]-<colour> as V6's; the diffuser halves (PR #619's, v6p3x2.py's
settings, flanges for V7_BORE_L); the splice plates, knob, Boot key and cleats from the V6 base by name (REUSED); in
coupons/ the top-wall coupon (both halves' top wall either side of the seam: groove, key rebate, rim; and a top key cut to
its length), the door slice (door A's left end: tongue, rim, two lands and pedestals, a block with its insert) and the
rim-end pair (half B's outer 70 mm, its front 16: the deeper rim's corners and tapers, and the same with V6's rim).
Checks: one row per fit (ok / FAIL), then PASS or FAIL; the exit code is 1 on FAIL. Not printed, not measured.
"""
import json, math, os, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
BASE_ENV = {'V6P3X2_WALL': '5.0', 'TINT_T': '3.2'}          # the V6 base V7 is drawn from: the 5 mm wall, a 3.2 mm sheet
V7_BORE_L = float(os.environ.get('V7_BORE_L', '404.0'))    # the bore's length the diffuser halves' flanges are sized from: the
                                                            # drawn 404 until a printed sleeve's bore is measured (the flanges,
                                                            # not the sheet, bind first). Each flange's half length (seam to
                                                            # end) is (V7_BORE_L - 0.6) / 2, 0.3 clear at each end


def diffuser_stage(out, bore_l):
    """the diffuser halves (PR #619's: v6p3x2.py's skin stage settings, its V6P3X2_DIFF_* overrides included) with flanges
    for a bore bore_l long, as p3x2-v6-diffuser-{A,B}-{white,black}.stl in out (v6p3x2.py's names and frame). Runs in its
    own process (python3 v7p3x2.py --diffuser <out> <bore_l>): p3x2 needs PANEL=p3x2, the rest of this script p3"""
    os.environ.update(PANEL='p3x2', P3X2_NO_PLATES='1', KNOB_X='161')
    import numpy as np
    import p3x2 as PX
    PX.V.set_seat()
    PX._DF.BEV = 0.6
    sh = float(os.environ.get('V6P3X2_DIFF_SHRINK', os.environ.get('DIFF_SHRINK', '0.0021')))
    PX.DIFF_SHRINK, PX.DIFF_SCALE = sh, 1.0 / (1.0 - sh)
    PX._DF.END_BUMPS = False
    PX._DF.END_CLR = float(os.environ.get('V6P3X2_DIFF_END_CLR', '0.4'))
    tight = float(os.environ.get('V6P3X2_SKIRT_TIGHT', '0.1'))
    if tight:
        PX._DF.HOUSE_H = PX._DF.PH - tight
    PX._DF.FL_HX = (bore_l - 0.6) / 2
    h = PX.diffuser_halves(split=True, wall=PX.JOINT_WALL)
    os.makedirs(out, exist_ok=True)
    for side in ('A', 'B'):
        w, k = PX.tm(h[(side, 'white')], process=True), PX.tm(h[(side, 'black')], process=True)
        lo = np.minimum(w.bounds[0], k.bounds[0])
        for col, t in (('white', w), ('black', k)):
            t.apply_translation(-lo); t.export(f'{out}/p3x2-v6-diffuser-{side}-{col}.stl')
    json.dump(dict(fl_hx=PX._DF.FL_HX, scale=PX.DIFF_SCALE), open(f'{out}/diffuser.json', 'w'))


if __name__ == '__main__' and '--diffuser' in sys.argv:
    _a = [a for a in sys.argv[1:] if not a.startswith('--')]
    diffuser_stage(_a[0], float(_a[1]))
    sys.exit(0)
_ENV0 = dict(os.environ)                                    # before v6p3x2 sets its own (PANEL, CASE_WALL, ...)
os.environ.update(BASE_ENV)
_argv = sys.argv
sys.argv = ['v6p3x2', '--chassis']                         # v6p3x2's chassis stage: builds parts from a base's frames
import numpy as np
import trimesh
from manifold3d import Manifold, CrossSection
import v6p3x2 as W
sys.argv = _argv

S, C = W.S, W.S.C
box, ADD = W.box, W.ADD
U = lambda parts: Manifold.batch_boolean(list(parts), ADD)

# the case frame: x right seen from the front, y back from the front edge, z up (the sleeve's frames sit W.THICK lower
# than its real outside: z -1 to 114.3)
ZC = W.ZC                                   # 56.65
BHX, BHZ, BR = 202.0, C.BORE_HZ, C.BORE_R   # the bore: x +/-202, z 4.0 to 109.3, corner radius 11.5
BXL = V7_BORE_L / 2                         # the bore's half length as measured (V7_BORE_L): what is fitted to its ends (the
                                            # bumpers, the port frame, the diffuser flanges) is placed from it; the sleeve is BHX's
Z0, Z1 = ZC - BHZ, ZC + BHZ                 # the bore's floor and roof
D = 72.3                                    # the sleeve's back edge
Z_TOP = Z1 + 5.0                            # the top wall's outer face (5 mm wall)

PLAY = 0.25                                 # V6's room behind the acrylic: in V7 the stack (diffusers, panels, splice plates,
                                            # standoffs) sits this far forward, pressed against the sheet
# the doors (Task 2)
Y_OUT = 68.1                                # the doors' outer face, in the plane of the tongue's rearmost face, so a door prints
                                            # outer face down (controller ruling, Task 2: was 67.3 with the tongue 1.2 behind it)
HOOK_RUN = float(os.environ.get('V7_HOOK_RUN', '0.6'))   # the hook's 45 deg faces' run along y (and up): see HOOK_ROOM
Y_LIP = Y_OUT - HOOK_RUN                    # the lip's tip: the groove mouth's rear edge, and the doors' hinge line (with Z1)
DOOR_T = 2.5
Y_IN = Y_OUT - DOOR_T                       # 65.6
DOOR_C = 0.3                                # door to bore, all round (its top edge passes under the lip's tip)
XS = 24.0                                   # door A (left) meets door B here, so A spans the sleeve's seam
LAP = DOOR_T                                # A over B, B on first: a 45 deg scarf through the plate. The plan's 6.0 half-lap leaves
                                            # one door a 1.25 thick ledge 6 mm out over air when printed outer face down
LAP_C = 0.3                                 # the scarf's clearance, along x
SPLIT_TOP = 12.0                            # the doors' top this tall is split plain, not scarfed (see region())
RIB_H, RIB_T, RIB_IN = 8.0, 2.5, 1.0        # each door's rim: along the bottom, ends and seam edge, none within 12 of the top
RIB_TOP = 12.0
# the hook
GR_DEPTH, GR_W = 2.0, 3.8                   # the groove: up into the top wall; its mouth front to back (y 63.5 to 67.3)
GR_Y0 = Y_LIP - GR_W                        # the mouth's front edge; the front face leans back 45 deg to the roof (y 65.5)
# The room round the tongue (tie review, Dec 12): a door that is taller than its bore by up to HOOK_ROOM is pushed back that
# much by the springs and still bears on the 45 deg faces only (they draw the top wall down onto the door: the tie). With
# 0.2 or 0.3 of room, as first drawn, a door 0.2 tall bore on the uprights instead and the tie was mostly lost. The room is
# HOOK_ROOM behind the tongue's upright (GR_RELIEF), in front of the lip's upright tip (TG_FLAT_C) and over the door's
# shoulder (SHOULDER_C), and ROOM_OVER over the tongue. Not more than 0.6 behind: the lip's root (4.2 - GR_RELIEF) would go
# under 3.6. The roof stays 3.0 under the top face, so the tongue's height is shared between the lip's upright tip
# (LIP_FLAT), the 45 deg run (HOOK_RUN), the tongue's upright on the bed (TONGUE_UP, its first line) and ROOM_OVER. The lip's
# tip is back at 0.5 (owner, Dec 12: no thin lip layer: back down its last 0.2 layers are 0.6 wide or more), so the run went
# from 0.8 to HOOK_RUN 0.6 and the room over the tongue is 0.5
HOOK_ROOM = 0.6
LIP_FLAT = 0.5                              # the rear face: straight up this far at Y_LIP (the lip's tip, blunt), then 45 deg up and
                                            # back to Y_OUT (HOOK_RUN), then back GR_RELIEF and straight up to the roof
TONGUE_UP = 0.4                             # the tongue's upright in the outer face's plane: its first line on the bed
GR_RELIEF = HOOK_ROOM                       # the groove's upper upright stands this far behind the doors' outer face
GR_X = 189.0                                # along x +/-GR_X
TONGUE = LIP_FLAT + HOOK_RUN + TONGUE_UP    # 1.5: a door's tongue: this far up into the groove; its rear face follows the lip's
ROOM_OVER = GR_DEPTH - TONGUE               # 0.5 over the tongue, under the groove's roof
LIP_TIP, LIP_ROOT, GR_WALL = D - Y_LIP, 3.6, 3.0   # the lip behind the groove at its tip (4.8) and root; the wall over the groove
# the tongue's clearances, a PETG tongue in a PLA groove: it bears on the lip's 45 deg face only (as drawn: the springs
# hold it there); everywhere else it stands clear (GR_RELIEF behind its upright in the outer face's plane)
TG_FLAT_C = HOOK_ROOM                       # forward of the lip's upright tip (so the 45 deg faces bear, not the tip's corner):
                                            # the tongue's 45 deg face runs on down in front of it, below the roof
SHOULDER_C = HOOK_ROOM                      # the doors' top edge (the plate, beside and behind the tongue) under the bore's roof
TG_FRONT_C = 0.5                            # behind the groove's front face (along y), at the tongue's top
TG_END_C = 0.5                              # short of the groove's ends (x)
                                            # and ROOM_OVER under the groove's roof
# the screws from below: M3 x 10 flat heads into inserts in the doors' blocks
UNDER_X = (-170.0, -85.0, -12.0, 12.0, 85.0, 170.0)    # door A takes -170, -85, -12, 12; door B 85, 170
UNDER_Y = 62.5
INSERT_D, INSERT_DEPTH = 4.0, 5.0           # the inserts' pockets (M3 x D5 x L4, as v6.py)
# springs: one over each of the twelve M3 x 30 standoffs (5.5 across flats, V6's, no washers)
SP_PART = 'the bought spring (304 stainless, 0.6 wire, 8.0 OD, 40 free, cut to 37)'   # the springs the owner bought (Dec 12, a
                                            # 50-pack, generic): none measured yet. The catalogue equivalent is SPEC / Associated
                                            # Spring Raymond D21570 (8.63 OD, 7.37 ID, 0.63 wire, 37.0 free, 0.31 N/mm)
SP_WIRE = 0.6
SP_OD, SP_ID = 8.0, 8.0 - 2 * SP_WIRE       # 8.0 OD, 6.8 ID
SP_RATE = 0.30                              # N/mm, an ESTIMATE: the wire formula G d^4 / (8 D^3 n) gives about 2.76 / n N/mm (304,
                                            # 0.6 wire, 7.4 mean), and the listing's picture shows about 9 active coils at 40 free;
                                            # cutting 3 mm off takes about 0.7 of a coil and raises the rate about 8%. Measure one
SP_SOLID = 6.0                              # solid length after trimming: about 10 coils of 0.6 wire (an estimate from the coil count)
CAR_SP_OD = 8.63                            # the carrier keeps clear of a spring this wide (D21570's), so either spring fits
SP_TRAVEL = 1.75                            # spring travel to the stop
# sideways and USB-C
BUMP_C = 0.2                                # the bumpers on the carrier (right) and end plate A (left) to the bore's end wall
FRAME_C = 0.6                               # the carrier's frame round the port to the end wall's inner face
USB_BACK = 1.7                              # the USB-C opening's back edge moves this far back: a slot (the S3 keeps V6's place)
USB_FRONT = 1.3                             # ... and its front edge this far forward (Task 3: a stack 1.3 thinner brings the S3 and
                                            # a seated plug that far forward; V6's opening would meet the plug by 0.5)
LEAD = 0.6                                  # the lead-in round the bore's back edge (the bed face), 45 deg
KEY_Y1 = 61.3                               # the top seam key ends here (V6's ran to 63.3, 0.5 from the groove); V6's bottom
                                            # key ends at 58.3, clear of the countersinks at x +/-12, and is unchanged
SEAM_HOLLOW, SEAM_LAND, SEAM_V = 0.3, 2.0, 0.5   # V6's seam faces: hollowed 0.3 but for a 2 mm land along the edges you see
                                            # (not the bore's), and a 0.5 x 45 deg V-groove (in 0.1 steps) on the outside edges.
                                            # Fills follow it: up to the seam within SEAM_LAND of the back face (V6's land there, run
                                            # on down to the bore) but short of the V-groove, SEAM_HOLLOW short of it elsewhere: the
                                            # back face's seam edge in the filled band is a 0.3 x 0.55 notch, not a V
KEY_CL = 0.15                               # key end to its rebate's end, as V6
SENSOR_XY = (121.0, 45.3)                   # V6's light-sensor pinhole through the top wall: filled
OK_BELOW = 0.05                             # a row's value under this is ok (v6p3x2's rule)


# ---------------------------------------------------------------------------------------------------------- helpers
def along_x(pts, x0, x1):
    """a prism: the (y, z) outline (counter-clockwise) run from x0 to x1"""
    m = CrossSection([pts]).extrude(x1 - x0)
    return m.transform(np.array([[0, 0, 1, x0], [1, 0, 0, 0], [0, 1, 0, 0]], dtype=float))


def cyl_y(x, z, y0, y1, d, n=48):
    return Manifold.cylinder(y1 - y0, d / 2, d / 2, n).rotate([-90, 0, 0]).translate([x, y0, z])


def cyl_z(x, y, z0, z1, d, n=32):
    return Manifold.cylinder(z1 - z0, d / 2, d / 2, n).translate([x, y, z0])


def rr(hx, hz, r, y0, y1):
    """a rounded rectangle (half widths hx, hz, corner r) about the bore's centre, run from y0 to y1"""
    return C.prism_y(C.rr_cs(hx, hz, r), y0, y1)


def swing(m, deg):
    """m turned deg about the doors' hinge line (y Y_LIP, z Z1: the lip's inner corner), positive opening the bottom"""
    return m.translate([0, -Y_LIP, -Z1]).rotate([deg, 0, 0]).translate([0, Y_LIP, Z1])


def tm(m):
    """manifold -> trimesh as the slicer sees it (p3x2.tm's way): welded at float32 (STL) precision, collapsed and duplicate
    faces dropped"""
    me = m.to_mesh()
    t = trimesh.Trimesh(np.asarray(me.vert_properties)[:, :3].astype(np.float32).astype(np.float64), np.asarray(me.tri_verts), process=False)
    t.merge_vertices()
    f = t.faces
    t.update_faces((f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2]))
    t.update_faces(t.unique_faces())
    return t


def print_mesh(m):
    """a sleeve half as printed: back down (case y up, the back face on the bed), at the origin"""
    r = m.rotate([-90, 0, 0])
    return tm(r.translate([-v for v in r.bounding_box()[:3]]))


def stl_health(t):
    """(bodies, closed): the mesh as an STL file reads back (float32), as meshcheck.py and a slicer see it"""
    import io
    r = trimesh.load(io.BytesIO(t.export(file_type='stl')), file_type='stl')
    _, n = np.unique(r.edges_sorted, axis=0, return_counts=True)
    return len(r.split(only_watertight=False)), bool(r.is_watertight and (n == 2).all())


def big(m):
    """m's largest body; stops the build if the rest is more than a sliver (0.01 mm3): a part may not lose a piece quietly"""
    ps = sorted(m.decompose(), key=lambda q: q.volume())
    lost = sum(q.volume() for q in ps[:-1])
    if lost > 0.01:
        sys.exit(f'big(): {len(ps) - 1} stray bodies, {lost:.3f} mm3, would be dropped')
    return ps[-1]


def overlap(a, b):
    return round((a ^ b).volume(), 2)


# ---------------------------------------------------------------------------------------------------------- the rows
rows = []


def add(text, value):
    """one check: value 0 (under OK_BELOW) means ok"""
    rows.append((text, value))


def finish(rows):
    fails = 0
    for text, value in rows:
        ok = value < OK_BELOW
        print(f'  {"ok  " if ok else "FAIL"} {text}: {value}')
        fails += not ok
    print('PASS' if not fails else f'FAIL ({fails})')
    return 1 if fails else 0


# ---------------------------------------------------------------------------------------------------------- the V6 base
def base_env():
    env = dict(_ENV0)
    for k in ('PANEL', 'CASE_WALL', 'KNOB_X', 'V6P3_KNOB_X'):
        env.pop(k, None)
    env.update(BASE_ENV)
    return env


def base_dir():
    """where the V6 base is built: a fresh temporary folder (removed by the caller), or $V7_BASE, a folder kept between runs
    and reused while its stamp matches BASE_ENV (for working on this script and the renders; never for the print set, which
    is always built from a fresh base)"""
    return os.environ.get('V7_BASE') or tempfile.mkdtemp(prefix='v7-v6base-')


def base(vb):
    """V6's 128 P3 parts (v6p3x2.build) from the folder vb, built there first with BASE_ENV unless already built with it;
    plus 'sleeve' and 'chassis' (A + B) and 'sheet' (the acrylic, in V6's place: against the rim's seat)"""
    fr = os.path.join(vb, 'frames')
    stamp = os.path.join(vb, 'v7-base.json')
    have = os.path.exists(stamp) and json.load(open(stamp)) == BASE_ENV and os.path.exists(os.path.join(fr, 'skin.json'))
    if not have:
        os.makedirs(vb, exist_ok=True)
        r = subprocess.run([sys.executable, os.path.join(HERE, 'v6p3x2.py'), vb], env=base_env(), cwd=HERE, capture_output=True, text=True)
        open(os.path.join(vb, 'v6base.log'), 'w').write(r.stdout + r.stderr)
        if r.returncode:
            sys.exit(f'v6p3x2.py failed (exit {r.returncode}):\n' + (r.stdout + r.stderr)[-3000:])
        json.dump(BASE_ENV, open(stamp, 'w'))
    P = W.build(fr)
    P['sleeve'] = P['sleeve_a'] + P['sleeve_b']
    P['chassis'] = P['chassis_a'] + P['chassis_b']
    P['sheet'] = rr(BHX - C.TINT_C, BHZ - C.TINT_C, BR - C.TINT_C, C.Y_SEAT, C.Y_SEAT + C.TINT_T)
    return P


# ---------------------------------------------------------------------------------------------------------- the stack
TAB_T = 1.6                                 # a printed tab clamped under a standoff (the S3 carrier's, end plate A's)
TAB_XZ = [(round(sx * (W.PANEL_CX + max(x for x, z in W.A_CORNERS)), 2), round(ZC + z, 2)) for sx in (-1, 1) for z in (-29.0, 31.0)]
TABBED = set(TAB_XZ)                        # (x, z), case frame, rounded to 0.01: the standoffs with a TAB_T tab under them, so
                                            # TAB_T further back: the outer pair of each panel (x +/-183.25, z ZC-29 and ZC+31), the
                                            # carrier's on B, end plate A's on A; the stack and the lands follow


def standoff_places():
    """the twelve standoffs in their V7 places: [(x, z, y of the end on the panel side)], case frame. V6's, PLAY forward;
    the inner corners' on the splice plates (W.SPLICE_T further back), those in TABBED TAB_T further back again"""
    out = []
    for side, cx in (('A', -W.PANEL_CX), ('B', W.PANEL_CX)):
        for x, z in W.INS:
            dy = W.SPLICE_T if ((x, z) in W.A_CORNERS and W.inner((x, z), side)) else 0.0
            dy += TAB_T if (round(cx + x, 2), round(ZC + z, 2)) in TABBED else 0.0
            out.append((cx + x, ZC + z, S.PB + dy - PLAY))
    return out


N_SPRINGS = int(os.environ.get('V7_SPRINGS', '8'))   # springs fitted: 8 (the design value: every standoff but the two mid-panel
                                            # ones on each panel, W.A_CENTRE's) or 12 (one on each). The doors keep a land and pedestal at
                                            # all twelve, so springs can be added. Eight: the push (about 11 N with D21570) stays near
                                            # the estimated need (about 10 N); the hooked doors tie the walls only while each hook bears
                                            # on its 45 deg faces, and the wall's bulge scales with the push (tie review, Dec 12)
assert N_SPRINGS in (8, 12), 'V7_SPRINGS: 8 or 12'


def is_centre(x, z):
    """a mid-panel standoff (W.A_CENTRE, either panel)"""
    return (round(x - math.copysign(W.PANEL_CX, x), 2), round(z - ZC, 2)) in {(round(a, 2), round(b, 2)) for a, b in W.A_CENTRE}


def sprung_places():
    """the standoffs with a spring on them (N_SPRINGS)"""
    return [p for p in standoff_places() if N_SPRINGS == 12 or not is_centre(p[0], p[1])]


PED_D, PED_H, PED_CH = 4.0, 0.8, 0.4       # a stop pedestal on each land, on the standoff's axis (controller ruling): inside the
                                            # hex's 5.5 across flats, taller than the spring's wire (0.6; D21570's 0.63), so a standoff can never
                                            # come down on a wire lying on the land; its top chamfered 45 deg all round
SP_L = S.STANDOFF_L + SP_TRAVEL + PED_H     # every spring's length shut (32.55): from what its standoff stands on (the panel, a
                                            # splice plate or a tab) to its land, PED_H behind the stop (land_y, stop_y)
SP_FREE = float(os.environ.get('V7_SP_FREE', '37.0'))  # free length: the bought spring trimmed from 40 to 37 (V7_SP_FREE=40:
                                            # untrimmed, which fails the land rows and pushes about 18 N with eight)
SP_SQUEEZE = SP_FREE - SP_L                 # nominal squeeze shut (4.45: about 1.38 N each, 16.6 N over twelve)


def standoffs():
    """the twelve M3 x 30 hex standoffs (5.5 across flats, V6's, no washers) in their V7 places"""
    af = S.STANDOFF_AF / math.sqrt(3)
    return U(Manifold.cylinder(S.STANDOFF_L, af, af, 6).rotate([-90, 0, 0]).translate([x, y0, z]) for x, z, y0 in standoff_places())


def keys(P):
    """the seam keys: V6's, the top one ending at KEY_Y1 (its end, chamfer and all, moved forward)"""
    top, bot = sorted(P['keys'].decompose(), key=lambda m: -m.bounding_box()[2])
    y1 = top.bounding_box()[4]
    cut = 40.0
    top = (top ^ box(-100, 100, -10, cut, 0, 200)) + (top ^ box(-100, 100, cut - 5.0, 100, 0, 200)).translate([0, KEY_Y1 - y1, 0])
    return {'top': top, 'bottom': bot}


def stack(P):
    """the parts inside the sleeve, in their V7 places: the sheet against the rim (V6's place), the diffuser, panels,
    splice plates and standoffs PLAY forward of V6's, onto it; the encoder hung from the top wall and the S3, as V6; the V7
    collar (and plain_collar, less its crush ribs), the S3 carrier and end plate A; the V7 keys"""
    fwd = lambda m: m.translate([0, -PLAY, 0])
    k = keys(P)
    return dict(sheet=P['sheet'], diffuser=fwd(P['diffuser']), panel=fwd(P['panel']), splice=fwd(P['splice']),
                standoffs=standoffs(), encoder=P['encoder'], collar=collar_v7(), plain_collar=collar_v7(False), s3=P['s3'],
                carrier=carrier(P), end_plate=end_plate(P), keys=k['top'] + k['bottom'])


# ---------------------------------------------------------------------------------------------------------- the sleeve
def groove():
    """the undercut groove inside the top wall, leaning back 45 deg (run 0.05 into the bore): its front face at 45 deg; its
    rear face straight up LIP_FLAT from the bore's roof at Y_LIP, then 45 deg up and back to Y_OUT, then GR_RELIEF further
    back and straight up to the roof"""
    e = 0.05
    return along_x([(GR_Y0 - e, Z1 - e), (Y_LIP, Z1 - e), (Y_LIP, Z1 + LIP_FLAT), (Y_OUT, Z1 + LIP_FLAT + Y_OUT - Y_LIP),
                    (Y_OUT + GR_RELIEF, Z1 + LIP_FLAT + Y_OUT - Y_LIP), (Y_OUT + GR_RELIEF, Z1 + GR_DEPTH), (GR_Y0 + GR_DEPTH, Z1 + GR_DEPTH)], -GR_X, GR_X)


def lead_in():
    """the 45 deg lead-in round the bore's back edge: LEAD wide on the back face"""
    return Manifold.batch_hull([rr(BHX, BHZ, BR, D - LEAD, D - LEAD + 1e-3), rr(BHX + LEAD + 1.0, BHZ + LEAD + 1.0, BR + LEAD + 1.0, D + 1.0, D + 1.001)])


def old_screws(P):
    """V6's screws from below, one body each, by x"""
    return sorted(P['under'].decompose(), key=lambda m: m.bounding_box()[0])


def screw_x(m):
    b = m.bounding_box()
    return round((b[0] + b[3]) / 2, 1)


def csk_void(sl, x):
    """the sleeve's void at a screw from below at x: its countersink and hole, through the bottom wall (z -1 to Z0)"""
    v = (box(x - 8, x + 8, UNDER_Y - 8, UNDER_Y + 8, -1.0, Z0) - sl).decompose()
    return [m for m in v if m.bounding_box()[0] < x < m.bounding_box()[3] and m.bounding_box()[1] < UNDER_Y < m.bounding_box()[4]][0]


def slab(v, axis, a, b):
    """v between a and b along axis (0, 1, 2: x, y, z)"""
    lo, hi = [-500.0] * 3, [500.0] * 3
    lo[axis], hi[axis] = a, b
    return v ^ box(lo[0], hi[0], lo[1], hi[1], lo[2], hi[2])


def through(v, lo, hi, axis, e=0.5):
    """a void cut between two faces (axis coordinates lo and hi), run on e past each, its end outline kept, so no skin
    is left on either face"""
    step = np.zeros(3)
    step[axis] = e
    a, b = slab(v, axis, lo, lo + 0.05), slab(v, axis, hi - 0.05, hi)
    return v + Manifold.batch_hull([a, a.translate(list(-step))]) + Manifold.batch_hull([b, b.translate(list(step))])


def usb_void(sl):
    """the USB-C opening through the right end wall (x BHX + 0.01 to the outer face)"""
    v = (box(BHX + 0.01, BHX + 5.0, 30, 60, 30, 51.5) - sl).decompose()
    return max(v, key=lambda m: m.volume())


def slot(v, dy):
    """the opening v drawn dy further back: v swept along y, a convex slab at a time (between the x where its outline
    changes), so a waist or a chamfer keeps its shape"""
    xs = sorted(set(np.round(np.asarray(v.to_mesh().vert_properties)[:, 0], 3)))
    out = [v]
    for x0, x1 in zip(xs, xs[1:]):
        if x1 - x0 > 1e-3:
            s_ = slab(v, 0, x0, x1)
            out.append(Manifold.batch_hull([s_, s_.translate([0, dy, 0])]))
    return U(out)


# the rim (Dec 12, owner-approved after an independent review): V6's rim reaches 1.5 into the bore on every edge, its tip at
# y 10.9, a 45 deg front face from y 9.4 and a 45 deg seat back to the bore at y 12.4; on a centred sheet (0.4 a side to the
# bore) it overlaps the sheet by 1.1, and a sheet sitting 0.4 low keeps only 0.7 at the top. V7 makes the rim the stop, so
# its long edges reach further, and (tie review, Dec 12) their seat is steeper, so the same push wedges the walls apart less.
# The sheet's front edge still meets the seat at y 12.0 (C.Y_SEAT), so nothing behind it moves.
RIM_SEAT_Y = 12.4                           # V6's seat meets the bore here (measured on the V6 sleeve)
SEAT_DEG = 55.0                             # the long edges' seat, from the bore's axis (y), as case2.SEAT_DEG ("from vertical,
                                            # back-down") and the Nov 7 "Diffuser seat" entry: 45 is V6's; at 55 the outward push on
                                            # the wall is tan(35 deg) = 0.70 of the forward push (45: 1.0). Its cost: a 55 deg
                                            # overhang in the back-down print (DOWN_MAX)
SEAT_K = 1.0 / math.tan(math.radians(SEAT_DEG))   # the seat's run in y per mm of reach (0.70)
SEAT_Y0 = C.Y_SEAT + SEAT_K * C.TINT_C       # where that seat meets the bore (12.28): through the sheet's front edge
RIM_STOCK = (9.4, 1.5)                      # V6's rim: its front face's root (y) and its reach (seat 45 deg to RIM_SEAT_Y)
RIM_TOP = (SEAT_Y0 - SEAT_K * 2.4 - 2.4, 2.4)   # the top edge: front root (8.2, a 45 deg front face), reach (tip y 10.6;
                                            # overlap 2.0 on a centred sheet). The hood already shades the top row from about
                                            # 20 deg, so a deeper top rim costs no view
RIM_BOT = (9.4, 1.9)                        # the bottom edge: reach 1.9 (tip y 10.95; overlap 1.5), its front face from V6's root
                                            # at y 9.4, 0.3 or more behind the bottom lip's front edge (y 9.06): the lip, not the
                                            # rim, sets the bottom row's view
RIM_FULL, RIM_STOCK_X = 165.0, BHX - BR     # full depth for |x| up to 165, a straight taper to V6's rim at 190.5 (where the
                                            # corners begin); corners and ends as V6's (45 deg seat): the end walls are short
                                            # spans and the corners would need the profile swept round an arc
RIM_SEAM = 0.5                              # each half's rim stops this far from the seam, as V6's (its 0.5 V at the seam runs
                                            # through the rim as a 0.5 setback a side: measured on the V6 sleeve)


def rim_fill():
    """(new, old): the long edges' rim over |x| <= RIM_STOCK_X (RIM_TOP, RIM_BOT on the SEAT_DEG seat, full depth to
    RIM_FULL, tapering to V6's profile at RIM_STOCK_X, each profile run 0.05 into the wall; RIM_SEAM clear of the seam), and
    the zone of V6's rim it replaces there"""
    e = 0.05

    def prof(front, reach, top, k_seat, y0):
        """two convex pieces, split at the sheet's front edge (C.Y_SEAT, C.TINT_C in): so a taper between two profiles keeps
        that point on its seat"""
        tip = y0 - k_seat * reach
        k = (tip - front) / reach                                    # the front face's run in y per mm of reach
        zs, sg = (Z1, -1) if top else (Z0, 1)
        P, W_ = (C.Y_SEAT, zs + sg * C.TINT_C), (C.Y_SEAT, zs - sg * e)
        return [[(front - e * k, zs - sg * e), (tip, zs + sg * reach), P, W_], [W_, P, (y0 + e * k_seat, zs - sg * e)]]

    def piece(pts, x0, x1):
        a = sum((q[0] - p_[0]) * (q[1] + p_[1]) for p_, q in zip(pts, pts[1:] + pts[:1]))
        return along_x(pts if a < 0 else pts[::-1], x0, x1)                       # counter-clockwise in (y, z)

    def run(full, top):
        f = prof(*full, top, SEAT_K, SEAT_Y0)
        st = prof(*RIM_STOCK, top, 1.0, RIM_SEAT_Y)
        mid = U(piece(q, -RIM_FULL, RIM_FULL) for q in f)
        # the taper in 0.5 mm steps, each the hull of two profiles interpolated vertex by vertex (piece by piece)
        n = int(round((RIM_STOCK_X - RIM_FULL) / 0.5))
        at = lambda t, k_: [((1 - t) * a[0] + t * b[0], (1 - t) * a[1] + t * b[1]) for a, b in zip(f[k_], st[k_])]
        ends = []
        for sx in (-1, 1):
            xs = [RIM_FULL + (RIM_STOCK_X - RIM_FULL) * i / n for i in range(n + 1)]
            sl_ = [Manifold.batch_hull([piece(at(i / n, k_), sx * xs[i] - 0.002, sx * xs[i] + 0.002),
                                        piece(at((i + 1) / n, k_), sx * xs[i + 1] - 0.002, sx * xs[i + 1] + 0.002)])
                   for i in range(n) for k_ in (0, 1)]
            ends.append(U(sl_) + U(piece(q, *sorted((sx * (RIM_STOCK_X - 0.005), sx * (RIM_STOCK_X + 0.05)))) for q in st))
        return mid + ends[0] + ends[1]
    new = (run(RIM_TOP, True) + run(RIM_BOT, False)) - box(-RIM_SEAM, RIM_SEAM, -50, 200, -50, 200)
    old = box(-RIM_STOCK_X, RIM_STOCK_X, 6.0, RIM_SEAT_Y + 0.05, Z1 - 3.0, Z1) + box(-RIM_STOCK_X, RIM_STOCK_X, 6.0, RIM_SEAT_Y + 0.05, Z0, Z0 + 3.0)
    return new, old


def sleeve(P, rim=True):
    """V6's sleeve halves made V7's: the rear rebate and the top key's spare rebate filled, the four countersinks filled and
    six cut (V6's -142 one, a slot along x, moved), the sensor pinhole filled; then the groove, the lead-in and the USB-C
    slot cut. Fills are put on each half up to its seam face as V6 shapes it (SEAM_HOLLOW, SEAM_LAND); the deeper rim
    (rim_fill(), in place of V6's over the long edges; rim=False: V6's rim, for the comparison coupon) up to RIM_SEAM from
    it; returns {'a', 'b', 'keys'}"""
    sa, sb = P['sleeve_a'], P['sleeve_b']
    sl = sa + sb
    band = rr(BHX + 2.6, BHZ + 2.6, BR + 2.6, 66.5, D) - rr(BHX, BHZ, BR, 60, D + 1)        # the rebate (1.5 deep) and more
    kb = keys(P)['top'].bounding_box()
    key_fill = box(kb[0] - 1.0, kb[3] + 1.0, KEY_Y1 + KEY_CL, 66.5, Z1, Z1 + 1.6)          # the top key's rebate behind it
    pin = box(SENSOR_XY[0] - 2.5, SENSOR_XY[0] + 2.5, SENSOR_XY[1] - 2.5, SENSOR_XY[1] + 2.5, Z1, Z_TOP)
    plugs = U(csk_void(sl + band, screw_x(m)) for m in old_screws(P))
    fills = band + key_fill + pin + plugs
    hole = through(csk_void(sl + band, -142.0), -1.0, Z0, 2)
    holes = U(hole.translate([x + 142.0, 0, 0]) for x in UNDER_X)
    usb = through(slot(slot(usb_void(sl), USB_BACK), -USB_FRONT), BHX + 0.01, BHX + 5.0, 0)
    cuts = groove() + lead_in() + holes + usb
    rim_new, rim_old = rim_fill()
    out = {}
    for n, h, sx in (('a', sa, -1), ('b', sb, 1)):                    # each half's fills, kept off its seam face as V6's:
        x0, x1 = sorted((sx * (SEAM_HOLLOW + 0.02), sx * 300))           # hollow (0.02 more, off V6's 0.1 steps), but for the
        lx0, lx1 = sorted((0.0, sx * (SEAM_HOLLOW + 0.03)))              # land along the back edge, which stops short of V6's
        land = box(lx0, lx1, D - SEAM_LAND + 0.03, D - SEAM_V - 0.05, -50, 200)   # V-groove there (0.03 off V6 land's edge)
        f = (fills ^ box(x0, x1, -50, 200, -50, 200)) + (fills ^ land)
        if rim:
            out[n] = big(((h - rim_old) + f + (rim_new ^ box(*sorted((0.0, sx * 300)), -50, 200, -50, 200))) - cuts)
        else:
            out[n] = big((h + f) - cuts)
    k = keys(P)
    out['keys'] = k['top'] + k['bottom']
    return out


# ---------------------------------------------------------------------------------------------------------- the doors
DR = W.DR
BAND_Y = Y_OUT - DR.LV_DEPTH                # the louver bands' inner face (V6's 5 mm bands, on the door's back face)
LAND_R = 6.0                                # a land behind each standoff (controller ruling: no pads; the standoff inside the spring
                                            # locates it): a flat stadium this round, its face at land_y, where the spring's back end
                                            # sits; the standoff's end stops on the pedestal in its middle (stop_y). A free spring's
                                            # end reaches 5.40 from the standoff's axis (SP_OD / 2 and sp_wander()); the door meets the
                                            # top row's a little low (LAND_UP); LAND_EDGE more is kept
LAND_UP = (0.5, 4.0)                        # ... run this far up from the axis (bottom row, top row): the top-row springs are met
                                            # while a door is still low on HOOK_PATH (up to 3.5 above the axis), then slide down
LAND_EDGE = 0.3                             # every point of a spring's end stays this far inside its land's edge
BLK_HX, BLK_REACH, BLK_TOP = 5.5, 5.0, 14.0  # the blocks for the screws from below: half width, reach in front of the screw's
                                            # axis, top
ARC_R = Z1 - Z0                             # the blocks' underside: the arc a door's foot sweeps about the hinge line, so the
                                            # swing clears the floor; shut it is 0.01 off the floor at the plate, ~0.1 at the screw,
                                            # which draws it down that far (controller ruling: a flat foot dips 0.1 to 0.5 into the
                                            # floor through the swing)
RELIEF_D, RELIEF_TOP = 3.4, 11.5            # past the insert, room for the screw's tip
# the way a door goes on: (degrees open, mm back, mm up), checked pose by pose against everything already in
HOOK_PATH = [(16, -2.0, -2.6), (16, -1.5, -1.5), (16, -1.0, -1.0), (13, -0.7, -0.7), (11, -0.4, -0.4), (10, -0.2, -0.2),
             (10, 0, 0), (8, 0, 0), (6, 0, 0), (4, 0, 0), (3, 0, 0), (2, 0, 0), (1, 0, 0), (0, 0, 0)]
LOWERED = (4, 0.4)                          # a hooked door at this angle, lowered this far: it must collide


def stop_y(x, z):
    """the y of the stop (the pedestal's top) behind the standoff at (x, z): the standoff's end + SP_TRAVEL"""
    for x_, z_, y0 in standoff_places():
        if abs(x_ - x) < 0.01 and abs(z_ - z) < 0.01:
            return y0 + S.STANDOFF_L + SP_TRAVEL
    raise KeyError((x, z))


def land_y(x, z):
    """the y of the land's face (the spring's seat) behind the standoff at (x, z): PED_H behind the stop"""
    return stop_y(x, z) + PED_H


def under(P):
    """the six M3 x 10 flat heads from below, seated: V6's (at x -142) moved to UNDER_X"""
    one = old_screws(P)[0]
    return U(one.translate([x + 142.0, 0, 0]) for x in UNDER_X)


def along_z(pts, z0, z1):
    """a prism: the (x, y) outline (counter-clockwise) run from z0 to z1"""
    return CrossSection([pts]).extrude(z1 - z0).translate([0, 0, z0])


def region(n, part='plate'):
    """where door n ('a', 'b') may be. part 'plate' (the plate and its tongue): split at XS by a 45 deg scarf (A behind B: B
    goes on first, A over its edge), LAP_C apart along x, but within SPLIT_TOP of the top by a plain cut at XS, LAP_C wide;
    part 'front' (in front of the plate: bands, rims, bosses, lands): A up to the scarf's inner edge, B from XS + LAP_C / 2.
    A comes in up to 2 mm forward of where it ends near its top edge (HOOK_PATH): nothing of B may stand in its way there"""
    g = LAP_C / 2
    zs = Z1 - SPLIT_TOP
    xi_a = XS - LAP / 2 - g
    if part == 'front':
        return box(-500, xi_a, -50, 200, -50, 200) if n == 'a' else box(XS + g, 500, -50, 200, -50, 200)
    if n == 'a':
        xo = XS + LAP / 2 - g
        scarf = along_z([(-500, -50), (xi_a, -50), (xi_a, Y_IN), (xo, Y_OUT), (xo, 200), (-500, 200)], -50, zs)
        return scarf + box(-500, XS - g, -50, 200, zs - 0.01, 200)
    xi, xo = XS - LAP / 2 + g, XS + LAP / 2 + g
    zs -= LAP_C                                # B's scarf stops LAP_C under A's plain cut: closing, A's edge there dips a little
    scarf = along_z([(xi, -50), (500, -50), (500, 200), (xo, 200), (xo, Y_OUT), (xi, Y_IN)], -50, zs)
    return scarf + box(XS + g, 500, -50, 200, zs - 0.01, 200)


def tongue():
    """the hook along the top edge (y, z): up from inside the plate; its rear face TG_FLAT_C forward of the lip's upright tip,
    then on the lip's 45 deg line up and back to Y_OUT, then straight up in the outer face's plane to TONGUE; its front
    straight up the plate's inner face, then 45 deg, TG_FRONT_C behind the groove's front face at its top"""
    zb = Z1 - SHOULDER_C - 0.3
    yc = Y_LIP - TG_FLAT_C
    yft = GR_Y0 + TG_FRONT_C + TONGUE
    pts = [(Y_IN, zb), (yc, zb), (yc, Z1 + LIP_FLAT - TG_FLAT_C), (Y_OUT, Z1 + LIP_FLAT + Y_OUT - Y_LIP), (Y_OUT, Z1 + TONGUE)]
    if yft > Y_IN:                                   # the front: 45 deg down to the plate's inner face
        pts += [(yft, Z1 + TONGUE), (Y_IN, Z1 + Y_IN - GR_Y0 - TG_FRONT_C)]
    else:                                            # (the tongue's top meets the plate's inner face clear of the front face)
        pts += [(Y_IN, Z1 + TONGUE)]
    xe = GR_X - TG_END_C
    return along_x(pts, -xe, xe)


def louver_rows():
    """V6's rows (drawer.tray): z of each row's centre at the back face, bottom rows then top"""
    r = DR.LV_H / 2
    zb = [S.ZIN0 + 2.5 + r + i * DR.LV_PITCH for i in range(DR.LV_ROWS)]
    zt = [S.ZIN1 - 2.5 - r - i * DR.LV_PITCH for i in range(DR.LV_ROWS)][::-1]
    return zb, zt


def bands():
    """V6's two louver bands, DR.LV_DEPTH deep from the doors' back face: the bottom one from the doors' bottom edge, the top
    one up to their top edge, chamfered on their inner edges as V6's, inside the rim's outline"""
    zb, zt = louver_rows()
    r, ch = DR.LV_H / 2, DR.LV_CH
    y1 = Y_IN + 0.01
    lo_top = zb[-1] + r + DR.LV_DEPTH + 1.5
    hi_bot = zt[0] - r - 1.5 - (DR.LV_DEPTH if DR.TOP_FALL else 0.0)
    bot = along_x([(BAND_Y, Z0), (y1, Z0), (y1, lo_top), (BAND_Y + ch, lo_top), (BAND_Y, lo_top - ch)], -300, 300)
    top = along_x([(BAND_Y + ch, hi_bot), (y1, hi_bot), (y1, Z1), (BAND_Y, Z1), (BAND_Y, hi_bot + ch)], -300, 300)
    o = (BHX - DOOR_C - RIB_IN, BHZ - DOOR_C - RIB_IN, BR - DOOR_C - RIB_IN)
    return (bot + top) ^ rr(*o, BAND_Y - 1, Y_IN + 1)


def slots():
    """V6's louver slots (drawer.tray's, rows, pitch, 45 deg rise or fall, V6P3's ties round the centre posts and the bar
    across the top rows' middle), through the doors' back face and bands; blind (TIE_BLIND of band left) where V6's are
    over the cleats' bosses (top) and, instead of V6's at its old screws, over the six new blocks (bottom)"""
    r = DR.LV_H / 2
    zb, zt = louver_rows()
    xl = min(abs(x) for x, z in W.A_CORNERS) - DR.SO_D / 2 - 2.0

    def minus(pieces, g0, g1):
        out = []
        for c, d in pieces:
            if d <= g0 or c >= g1:
                out.append((c, d))
                continue
            if g0 - c > 2 * r + 4: out.append((c, g0))
            if d - g1 > 2 * r + 4: out.append((g1, d))
        return out

    out = []
    for cx in (-W.PANEL_CX, W.PANEL_CX):
        for zc in zb + zt:
            top = zc > ZC
            segs = [(-xl, xl)]
            if top:
                segs = minus(segs, -DR.LV_SPLIT / 2, DR.LV_SPLIT / 2)
            for g0, g1 in W.A_TIES['top' if top else 'bottom']:
                segs = minus(segs, g0, g1)
            blind = S.BLIND['top'] if top else [(ux - cx - 6.5, ux - cx + 6.5) for ux in UNDER_X]
            fall = -1 if (top and DR.TOP_FALL) else 1
            for xa, xb in segs:
                def slab(y, dz):
                    cs = CrossSection.square([xb - xa - 2 * r, 0.01], center=True).offset(r, C.JT, circular_segments=16).translate([(xa + xb) / 2, zc + dz])
                    return C.prism_y(cs, y, y + 0.01)
                sl = Manifold.batch_hull([slab(Y_OUT + 0.5, -0.5 * fall), slab(BAND_Y - 0.5, (DR.LV_DEPTH + 0.5) * fall)])
                for g0, g1 in blind:
                    sl = sl - box(g0, g1, BAND_Y - 20, BAND_Y + DR.TIE_BLIND, -5, 200)
                out.append(sl.translate([cx, 0, 0]))
    return U(out)


def rims():
    """{'a', 'b'}: the rim round each door's inner face: along the bottom and the ends (RIB_IN in from the door's edge), none
    within RIB_TOP of the top; and up each door's seam edge (A's at the scarf's inner edge, B's at XS + LAP_C / 2)"""
    o = (BHX - DOOR_C - RIB_IN, BHZ - DOOR_C - RIB_IN, BR - DOOR_C - RIB_IN)
    ring = rr(*o, Y_IN - RIB_H, Y_IN + 0.01) - rr(o[0] - RIB_T, o[1] - RIB_T, o[2] - RIB_T, Y_IN - RIB_H - 1, Y_IN + 1)
    ring = ring ^ box(-500, 500, -50, 200, -50, Z1 - RIB_TOP)
    g = LAP_C / 2
    za, zb_ = Z0 + DOOR_C + RIB_IN, Z1 - RIB_TOP
    xa, xb = XS - LAP / 2 - g, XS + g
    return {'a': (ring ^ region('a', 'front')) + box(xa - RIB_T, xa, Y_IN - RIB_H, Y_IN + 0.01, za, zb_),
            'b': (ring ^ region('b', 'front')) + box(xb, xb + RIB_T, Y_IN - RIB_H, Y_IN + 0.01, za, zb_)}


def arc_z(y):
    """the blocks' underside at y: the circle of radius ARC_R about the hinge line, through the floor below it"""
    return Z1 - math.sqrt(ARC_R ** 2 - (y - Y_LIP) ** 2)


def block(x):
    """(block, its cuts) for the screw from below at x: a block on the plate's inner face reaching BLK_REACH in front of the
    screw, its underside on the hinge arc; an insert pocket (INSERT_D, INSERT_DEPTH up from the underside) and room for the
    screw's tip past it, both flat-roofed toward the front (a bridge, printed outer face down)"""
    yf, yb = UNDER_Y - BLK_REACH, Y_IN + 0.01
    ys = list(np.arange(yf, yb, 0.25)) + [yb]
    pts = [(y, arc_z(y)) for y in ys] + [(yb, BLK_TOP), (yf, BLK_TOP)]
    blk = along_x(pts, x - BLK_HX, x + BLK_HX)
    z_ins = arc_z(UNDER_Y) + INSERT_DEPTH
    ri, rr_ = INSERT_D / 2, RELIEF_D / 2
    cut = (cyl_z(x, UNDER_Y, Z0 - 1, z_ins, INSERT_D) + box(x - ri, x + ri, UNDER_Y - ri, UNDER_Y, Z0 - 1, z_ins)
           + cyl_z(x, UNDER_Y, z_ins - 0.01, RELIEF_TOP, RELIEF_D) + box(x - rr_, x + rr_, UNDER_Y - rr_, UNDER_Y, z_ins - 0.01, RELIEF_TOP))
    return blk, cut


def land_up(z):
    return LAND_UP[1] if z > ZC else LAND_UP[0]


def stadium(x, z, r, up, y0, y1):
    """a stadium along y from y0 to y1: radius r round the segment from (x, z) to (x, z + up)"""
    return Manifold.batch_hull([cyl_y(x, z, y0, y1, 2 * r, 64), cyl_y(x, z + up, y0, y1, 2 * r, 64)])


def land_wells():
    """in front of each land, nothing of the door: the bands (and anything else) cut back to its face"""
    return U(stadium(x, z, LAND_R, land_up(z), 30.0, land_y(x, z) + 0.01) for x, z, _ in standoff_places())


def lands():
    """a land behind each standoff: a flat stadium (LAND_R, LAND_UP) from the plate to land_y"""
    return U(stadium(x, z, LAND_R, land_up(z), land_y(x, z), Y_IN + 0.01) for x, z, _ in standoff_places())


def pedestals():
    """a stop pedestal on each land, on the standoff's axis: PED_D across, its top at stop_y, chamfered PED_CH x 45 deg"""
    r = PED_D / 2
    out = []
    for x, z, _ in standoff_places():
        y, y1 = stop_y(x, z), land_y(x, z)
        out.append(cyl_y(x, z, y + PED_CH, y1 + 0.01, PED_D, 48))
        out.append(Manifold.cylinder(PED_CH + 0.01, r - PED_CH, r, 48).rotate([-90, 0, 0]).translate([x, y, z]))
    return U(out)


def cleat_bosses(P):
    """(bosses, holes): V6's cleat insert bosses (x +/-46, +/-146), moved with the back face (V6's at y 68.3, the doors' at
    Y_OUT): drawer.tray's boss, the same depth from the back face, and its holes (insert from the back face, clearance
    past it) cut off the chassis backs"""
    dy = Y_OUT - DR.Y1
    ch = P['chassis']
    adds, cuts = [], []
    for cx in (-W.PANEL_CX, W.PANEL_CX):
        for bx, bz in DR.CLEAT_SCREWS:
            x = cx + bx
            y0 = DR.Y0 - DR.CB_H
            adds.append(cyl_y(x, bz, y0 + dy, Y_IN + 0.01, DR.CB_D, 48))
            v = cyl_y(x, bz, y0 + 0.01, DR.Y1 - 0.01, DR.CB_D - 1.0) - ch
            cuts.append(through(v.translate([0, dy, 0]), y0 + 0.01 + dy, Y_OUT - 0.01, 1, e=1.0))
    return U(adds), U(cuts)


def b_holes(P):
    """{'window', 'boot'}: door B's status window (light hole and window pocket) and Boot funnel, the voids of V6 chassis B's
    back plate round its light tube and Boot guide, moved with the back face and run on through the thicker plate"""
    dy = Y_OUT - DR.Y1
    cb = P['chassis_b']
    out = {}
    for n, p in (('window', DR.S3_NEO), ('boot', DR.S3_BOOT)):
        x, z = DR._xz(p)
        v = cyl_y(W.PANEL_CX + x, z, DR.Y0 + 0.02, DR.Y1 - 0.001, 8.0) - cb
        out[n] = through(v.translate([0, dy, 0]), DR.Y0 + 0.02 + dy, Y_OUT - 0.001, 1, e=1.0)
    return out


def b_window():
    """the translucent window filling door B's pocket (V6's status_window, moved with the back face)"""
    x, z = DR._xz(DR.S3_NEO)
    return cyl_y(W.PANEL_CX + x, z, Y_OUT - DR.WIN_T, Y_OUT, DR.WIN_D, 48)


def doors(P):
    """{'a', 'b'}: the two doors, shut (the lands follow standoff_places())"""
    plate = rr(BHX - DOOR_C, BHZ - DOOR_C, BR - DOOR_C, Y_IN, Y_OUT) ^ box(-300, 300, -50, 200, -50, Z1 - SHOULDER_C)
    back = plate + tongue()
    bosses, boss_holes = cleat_bosses(P)
    blocks = {'a': [], 'b': []}
    cuts = [slots(), boss_holes]
    for x in UNDER_X:
        b, c = block(x)
        blocks['a' if x < XS else 'b'].append(b)
        cuts.append(c)
    rim = rims()
    hb = b_holes(P)
    front_all = bands() + bosses
    out = {}
    for n in 'ab':
        front = ((front_all ^ region(n, 'front')) + rim[n] + U(blocks[n])) - land_wells()
        d = ((back ^ region(n)) + front + ((lands() + pedestals()) ^ region(n, 'front'))) - U(cuts)
        if n == 'b':
            d = d - hb['window'] - hb['boot']
        out[n] = big(d)
    return out


# ---------------------------------------------------------------------------------------------------------- the module
# The panel pair, the S3 on its carrier, end plate A and the twelve springs go in as one module; then the encoder into
# the collar. The carrier (PETG, printed back down: its bridge's back face on the bed) is V6 chassis B's cluster (the S3's
# four posts with their necks and flats, the light tube and the Boot guide, cut out of chassis B; the USB-C frame and stop
# from v6p3.port_frame() and port_stop()) on a bridge behind the S3, clamped to panel B by two tabs under its outer
# standoffs (each tab a bridge between two legs, clear of the spring on it) and resting on a foot near x 140.
CAR_BED = Y_IN - 2.5                        # 63.1: the bridge's back face, 2.5 off door B's inner face
CAR_T = 2.5                                 # the bridge's thickness
CAR_DOOR_C = 2.5                            # the carrier keeps this far off door B: its bands, end rim and cleat bosses, stepped
                                            # round at 45 deg (no face past 45 deg toward the bed, printed back down)
CAR_SP_C = 3.0                              # ... and this far off the side of every spring, behind its seat
TAB_HZ = 5.5                                # a tab's half height (z) round its standoff: a flat seat for the spring
TAB_HOLE = 3.4                              # M3 clearance for the standoff's male end
LEG_W = 5.9                                 # the legs beside each tab, x
FOOT_X, FOOT_Z0 = (137.0, 143.0), 26.0      # the foot on panel B's back: x, its bottom
S3_CL = 1.0                                 # legs and foot stop this far under the S3's lower edge; the top legs start 2.0 over its
                                            # upper edge (the light tube reaches 0.1 past it)
FR_FRONT = 2.5                              # the USB-C frame's front bar, in front of its window (V6's wall ran on to the front edge)
BUMP_Z = ((24.0, 32.0), (83.5, 92.0))       # the bumpers' z (on the carrier at the right, end plate A at the left), on the end
                                            # walls' flats (z 15.5 to 97.8)
BUMP_Y = (34.0, 44.0)                       # the carrier's bumpers' y (their back 45 deg, printed back down)
BOOT_LEAD = 1.0                             # the Boot guide's hole opens 45 deg this deep at the bridge's back: a pin through door
                                            # B's funnel crosses 2.5 of air to it
EP_BUMP_T, EP_X1 = 6.0, -195.0              # end plate A's bumpers: y thickness (printed front down), inner end
USB_PLUG = (12.85, 7.0)                     # V6's USB-C plug housing (v6.py: 12.35 x 6.5, 0.25 a side larger), z x y
STACK_TOL = 1.3                             # a stack this much thinner or thicker than nominal (the spec's worst case)
TIP_T = 2.4                                 # a USB-C plug's tip
SP_SQUARE = 2.0                             # deg: a stock spring's end off square to its axis (ASSUMED; the trimmed end is a cut coil, not ground)
APPROACH = 20.0                             # a door comes straight in along y to HOOK_PATH's first pose from this far behind it
# the collar
ENC_BODY = (12.4, 13.4)                     # the encoder's body, its two sides (at 45 deg on its board), ASSUMED: not measured.
                                            # collar.py's note gives about 12.4 x 13.4 with its frame (corners r 9.13); sensor.py's
                                            # envelope is an 11.8 square. Measure one, and print a PLA Matte fit set
COL_POCKET_C = 0.15                         # the pocket's clearance round ENC_BODY, each side
COL_RELIEF_D = 1.0                          # round reliefs at the pocket's corners (a printed inside corner is round)
BUSH_D = 7.0                                # the encoder's threaded bushing
COL_RIB_IN, COL_RIB_W = 0.1, 0.8            # three ribs in the bore: this far into the bushing, this wide


def keep_bore(c, hx=BHX):
    """the bore (half length hx), c inside it all round"""
    return rr(hx - c, BHZ - c, BR - c, -10.0, 200.0)


def car_keepout(P):
    """what the carrier keeps out of: behind CAR_BED; every spring's side (CAR_SP_C round it, behind its seat); door B's
    bands, end rim and cleat bosses (CAR_DOOR_C off, stepped round at 45 deg)"""
    out = [box(-300, 300, CAR_BED, 200, -50, 200)]
    out += [cyl_y(x, z, y0 + 0.01, 100.0, CAR_SP_OD + 2 * CAR_SP_C + 0.05, 64) for x, z, y0 in standoff_places()]   # (+0.05: the 64-gons' flats)
    bb = sorted((m.bounding_box() for m in bands().decompose()), key=lambda b: b[2])
    zb = bb[0][5] + CAR_DOOR_C * math.sqrt(2)              # below zb, a 45 deg face CAR_DOOR_C off the bottom band's edge
    zt = bb[1][2] - CAR_DOOR_C * math.sqrt(2)              # above zt, the top band's
    out.append(along_x([(CAR_BED - 50.0 - zb, -50.0), (200, -50.0), (200, zb), (CAR_BED, zb)], -300, 300))
    out.append(along_x([(CAR_BED, zt), (200, zt), (200, 200.0), (CAR_BED - (200.0 - zt), 200.0)], -300, 300))
    xr, yr = BHX - DOOR_C - RIB_IN - RIB_T, Y_IN - RIB_H                  # door B's end rim: its inner face and its front
    c = xr + yr - CAR_DOOR_C * math.sqrt(2)
    x0 = xr - CAR_DOOR_C                                            # beside it, and a 45 deg face round its corner on out to the wall
    out.append(along_z([(x0, c - x0), (300, c - 300), (300, 200), (x0, 200)], -50, 200))
    for x, z, _ in standoff_places():                      # door B's lands: CAR_DOOR_C off their faces, flaring at 45 deg
        if x > XS:
            y, r, up = land_y(x, z) - CAR_DOOR_C, LAND_R + CAR_DOOR_C, land_up(z)
            out.append(Manifold.batch_hull([stadium(x, z, r, up, y, y + 0.01), stadium(x, z, r + 5.0, up, y + 5.0, y + 5.01)]))
    bosses, _ = cleat_bosses(P)
    for m in bosses.decompose():
        b = m.bounding_box()
        if b[3] > 0:
            out.append(box(b[0] - CAR_DOOR_C, b[3] + CAR_DOOR_C, b[1] - CAR_DOOR_C, 200, b[2] - CAR_DOOR_C, b[5] + CAR_DOOR_C))
    return U(out)


def s3_xz(p):
    """a point of DR's S3 (panel B's frame) in the case frame"""
    return W.PANEL_CX + p[0], p[1]


def carrier(P):
    """the S3 carrier, in the case frame"""
    yp = S.PB - PLAY                                                     # panel B's back
    yb = CAR_BED - CAR_T
    # V6 chassis B's cluster: posts, light tube, Boot guide (cut out of it, up to the bridge), the USB-C frame and stop
    cyls = [cyl_y(*s3_xz(h), 40.0, yb + 0.05, W.P3.S3_POST_D + 0.02, 64) for h in DR.S3_HOLES]
    (nx, nz), (bx, bz) = s3_xz(DR.S3_NEO), s3_xz(DR.S3_BOOT)
    cyls += [cyl_y(nx, nz, 40.0, CAR_BED, 7.02, 64), cyl_y(bx, bz, 40.0, CAR_BED, 5.02, 48)]
    cluster = P['chassis_b'] ^ U(cyls)
    pf_add, pf_cut = S.port_frame()
    py, pz, fy = DR.PORT_Y, DR.PORT_Z, S.PORT_FRAME[0] / 2
    xi, xo = W.PANEL_CX + S.XIN, BXL - FRAME_C                           # the frame's inner face (V6's) and outer face
    fz0, ftop = pz - 7.5, DR.BTN_Z0 - S.BTN_CL                           # V6's frame: bottom and top
    frame = ((pf_add + S.port_stop()).translate([W.PANEL_CX, 0, 0]) ^ box(xi - 5.0, xo, py - fy - FR_FRONT, 60, -50, 200)) \
        - pf_cut.translate([W.PANEL_CX, 0, 0])
    # the tabs, legs, foot and bridge
    xs = [x for x, z in TAB_XZ if x > 0][0]
    zs0, zs1 = sorted(z for x, z in TAB_XZ if x > 0)
    r_sp = CAR_SP_OD / 2 + CAR_SP_C + 0.05
    x_rim = BHX - DOOR_C - RIB_IN - RIB_T - CAR_DOOR_C - 0.05          # beside door B's end rim
    legs_x = ((xs - r_sp - LEG_W, xs - r_sp), (xs + r_sp, x_rim))
    z_lo = DR.S3_Z0 - S3_CL                                              # under the S3
    z_hi = DR.S3_Z0 + 44.45 + 2.0                                        # over it
    parts = [cluster, frame]
    for zs, (za, zb) in ((zs0, (zs0 - TAB_HZ, z_lo)), (zs1, (z_hi, zs1 + TAB_HZ))):
        parts.append(box(legs_x[0][0], x_rim, yp, yp + TAB_T, zs - TAB_HZ, zs + TAB_HZ))          # the tab
        parts += [box(x0, x1, yp + TAB_T - 0.01, CAR_BED, za, zb) for x0, x1 in legs_x]         # its legs
    parts.append(box(legs_x[1][0], xo, yp + TAB_T - 0.01, CAR_BED, zs0 - TAB_HZ, z_lo))           # under the frame, to the wall
    parts.append(box(xi, xo, py - fy - FR_FRONT, CAR_BED, z_lo - 0.01, fz0 + 0.01))                 # the frame on it
    parts.append(box(xi, xo, py + fy + 0.5, x_rim + 0.05 + Y_IN - RIB_H - CAR_DOOR_C * math.sqrt(2) - xi - 0.6, z_lo, ftop))   # behind the
                                                                       # frame, to the 45 deg, ending 0.6 wide (no knife edge)
    parts.append(box(xi, xo, yp + TAB_T, py - fy - FR_FRONT + 0.01, z_lo - 0.01, ftop))           # a gusset in front of the frame
    parts.append(box(FOOT_X[0], FOOT_X[1], yp, CAR_BED, FOOT_Z0, z_lo))                            # the foot
    parts.append(box(FOOT_X[0], x_rim, yb, CAR_BED, zs0 - TAB_HZ, zs1 + TAB_HZ))                   # the bridge (cut down below)
    xb = BXL - BUMP_C
    for z0, z1 in BUMP_Z:                                                                           # the right bumpers
        parts.append(along_z([(x_rim - 0.05, BUMP_Y[0]), (xb, BUMP_Y[0]), (xb, BUMP_Y[1]),
                              (x_rim - 0.05, BUMP_Y[1] + xb - x_rim + 0.05)], z0, z1))
    holes = [cyl_y(x, z, yp - 1, yp + TAB_T + 1, TAB_HOLE, 32) for x, z in TAB_XZ if x > 0]
    holes += [cyl_y(nx, nz, yb - 1, CAR_BED + 1, 4.5, 48), cyl_y(bx, bz, yb - 1, CAR_BED + 1, 2.6, 24),
              Manifold.cylinder(BOOT_LEAD + 0.01, 1.3, 1.3 + BOOT_LEAD + 0.01, 24).rotate([-90, 0, 0]).translate([bx, CAR_BED - BOOT_LEAD, bz])]
    return big(((U(parts) - car_keepout(P)) - U(holes)) ^ keep_bore(BUMP_C, BXL))


def end_plate(P=None):
    """end plate A, in the case frame: a 1.6 strip under panel A's outer standoff pair (a flat seat for their springs) and a
    bumper at the left, BUMP_C off the end wall (P is not needed)"""
    yp = S.PB - PLAY
    xs = [x for x, z in TAB_XZ if x < 0][0]
    zs0, zs1 = sorted(z for x, z in TAB_XZ if x < 0)
    xb = -(BXL - BUMP_C)
    m = box(EP_X1 - 0.65, xs + TAB_HZ, yp, yp + TAB_T, zs0 - TAB_HZ, zs1 + TAB_HZ)
    m = m + U(box(xb, EP_X1, yp, yp + EP_BUMP_T, z0, z1) for z0, z1 in BUMP_Z)
    m = m - U(cyl_y(x, z, yp - 1, yp + TAB_T + 1, TAB_HOLE, 32) for x, z in TAB_XZ if x < 0)
    return big(m ^ keep_bore(BUMP_C, BXL))


def springs(free=False, dy=0.0):
    """the twelve springs (stand-ins: SP_OD x SP_ID tubes) over the standoffs, from what each standoff stands on (moved dy
    with the stack) to its seat on the door (shut), or SP_FREE long (free)"""
    out = []
    for x, z, y0 in sprung_places():
        a = y0 + dy
        b = a + SP_FREE if free else land_y(x, z)
        out.append(cyl_y(x, z, a, b, SP_OD, 64) - cyl_y(x, z, a - 1, b + 1, SP_ID, 64))
    return U(out)


def usb_plug(dx=0.0, dy=0.0):
    """V6's largest USB-C plug housing, seated: in to 0.5 from the S3's edge, out past the wall"""
    py, pz = DR.PORT_Y, DR.PORT_Z
    hz, hy = USB_PLUG[0] / 2, USB_PLUG[1] / 2
    return box(W.PANEL_CX + DR.S3_EDGE + 0.5, BHX + 25.0, py - hy, py + hy, pz - hz, pz + hz).translate([dx, dy, 0])


def enc_body():
    """the encoder's body as sensor.py draws it (an 11.8 square at 45 deg), in place"""
    return S.at_knob(W.SN.envelopes()['enc_body']).translate([W.PANEL_CX, 0, 0])


def body_rect(grow, z0, z1):
    """ENC_BODY grown by grow each side, at 45 deg, z0 to z1, in collar.py's frame (the knob's axis at 0)"""
    a, b = ENC_BODY[0] + 2 * grow, ENC_BODY[1] + 2 * grow
    return Manifold.cube([a, b, z1 - z0]).translate([-a / 2, -b / 2, z0]).rotate([0, 0, 45])


def enc_body_assumed():
    """the encoder's body at ENC_BODY (ASSUMED), in place: where sensor.py's sits"""
    b = W.SN.envelopes()['enc_body'].bounding_box()
    return S.at_knob(body_rect(0.0, b[2], b[5]).translate([0, S.KY, 0])).translate([W.PANEL_CX, 0, 0])


def collar_local(ribs=True):
    """V7's collar in collar.py's frame (origin on the top face at the hole's centre): collar.py's flange, plug and crush ribs
    (ribs=False leaves the crush ribs off, for the checks), the plug run down to 0.1 short of the 5 mm wall's inner face;
    the round pocket made square to the encoder's body (ENC_BODY, COL_POCKET_C round it, round reliefs at its corners), so the
    body is held square and cannot turn; three ribs in the bore, COL_RIB_IN into the bushing, so a pushed-up encoder stays"""
    CO = W.CO
    saved = CO.PLUG_BOT, CO.POCKET_R, CO.RIB_R
    CO.PLUG_BOT = -(Z_TOP - Z1 - 0.1)
    CO.POCKET_R = 0.5                                    # inside the bore: the square pocket below replaces it
    if not ribs:
        CO.RIB_R = None
    try:
        c = CO.collar()
    finally:
        CO.PLUG_BOT, CO.POCKET_R, CO.RIB_R = saved
    z0, z1 = -(Z_TOP - Z1 - 0.1) - 1.0, CO.DECK_BOT
    pocket = body_rect(COL_POCKET_C, z0, z1)
    ha, hb = ENC_BODY[0] / 2 + COL_POCKET_C, ENC_BODY[1] / 2 + COL_POCKET_C
    c45 = math.sqrt(0.5)
    corners = [((sa * ha - sb * hb) * c45, (sa * ha + sb * hb) * c45) for sa in (-1, 1) for sb in (-1, 1)]
    pocket = pocket + U(cyl_z(px, py_, z0, z1, COL_RELIEF_D, 16) for px, py_ in corners)
    c = c - pocket
    rb, rc = CO.BUSH_R, BUSH_D / 2 - COL_RIB_IN          # the bore and the ribs' crest
    za, zb = CO.RELIEF_TOP + CO.BORE_CH, CO.FL_T         # above the bore's lead-in, to the flange's top
    w = COL_RIB_W / 2
    rib = Manifold.batch_hull([box(rb - 0.01, rb + 0.05, -w, w, za, za + 0.01), box(rc, rb + 0.05, -w, w, za + rb - rc, za + rb - rc + 0.01)])
    rib = rib + box(rc, rb + 0.05, -w, w, za + rb - rc, zb)
    return c + U(rib.rotate([0, 0, 90 + 120 * i]) for i in range(3))


def place_collar(m):
    return S.at_knob(m.translate([0, S.KY, S.H + S.ENC_UP])).translate([W.PANEL_CX, 0, 0])


def collar_v7(ribs=True):
    """V7's encoder collar in place (collar_local())"""
    return place_collar(collar_local(ribs))


# ---------------------------------------------------------------------------------------------------------- measuring
def ray(t, origin, direction):
    """distance along direction from origin (in a void) to the first surface of mesh t"""
    loc, _, _ = t.ray.intersects_location([origin], [direction], multiple_hits=True)
    d = [float(np.dot(p - np.asarray(origin), direction)) for p in loc]
    return min(q for q in d if q > 1e-6)


def down_area(t, windows=()):
    """area of faces steeper than 45 deg from vertical facing the bed in the back-down print (normal toward +y), off the
    bed, outside the windows (boxes as (x0, x1, y0, y1, z0, z1))"""
    n = t.face_normals
    c = t.triangles_center
    sel = (n[:, 1] > math.sqrt(0.5) + 0.002) & (t.vertices[t.faces][:, :, 1].min(axis=1) < D - 1e-3)
    for x0, x1, y0, y1, z0, z1 in windows:
        sel &= ~((c[:, 0] > x0) & (c[:, 0] < x1) & (c[:, 1] > y0) & (c[:, 1] < y1) & (c[:, 2] > z0) & (c[:, 2] < z1))
    return float(t.area_faces[sel].sum())


def csk_window(x):
    return (x - 6.0, x + 6.0, UNDER_Y - 6.0, UNDER_Y + 6.0, -1.5, Z0 + 0.5)


# ---------------------------------------------------------------------------------------------------------- checks
def check(P, N, K):
    """the rows for the sleeve. P: the V6 base; N: sleeve(P); K: stack(P)"""
    sl = N['a'] + N['b']
    inside = K['diffuser'] + K['panel'] + K['splice'] + K['standoffs'] + K['sheet']
    skin = sl ^ (rr(BHX + 1.0, BHZ + 1.0, BR + 1.0, -1, D + 1))            # the sleeve's inner 1 mm: enough to catch a hit
    worst = max(overlap(inside.translate([0, q, 0]), skin) for q in np.arange(0.5, 70.01, 0.5))
    add('stack along the plain bore (0.5 to 70 out of the back): diffuser, panel, splice plates, standoffs, sheet / sleeve', worst)
    add('sleeve / stack, S3, encoder, collar (less its crush ribs, as V6\'s row), keys, seated',
        overlap(sl, inside + K['s3'] + K['encoder'] + K['plain_collar'] + K['keys']))
    kt = keys(P)['top']
    add('groove / top key, collar', overlap(groove(), kt + K['collar']))
    y1 = kt.bounding_box()[4]
    add(f'top key ends at y <= 61.3 ({y1:.2f})', 0.0 if y1 <= 61.3 + 1e-6 else round(y1 - 61.3, 2))

    t = tm(sl)
    x = -100.0
    gy = (GR_Y0 + Y_LIP) / 2 + GR_DEPTH / 2                                  # a point inside the groove, half way up
    roof = Z1 + GR_DEPTH / 2 + ray(t, [x, gy, Z1 + GR_DEPTH / 2], [0, 0, 1])
    top = 130.0 - ray(t, [x, gy, 130.0], [0, 0, -1])
    back = 80.0 - ray(t, [x, 80.0, Z1 + 1.0], [0, -1, 0])                    # the back face, above the lead-in
    rear = lambda z: (GR_Y0 + (z - Z1)) + ray(t, [x, GR_Y0 + (z - Z1) + 0.5, z], [0, 1, 0]) + 0.5
    rt, rr_ = rear(Z1 + 0.01), rear(Z1 + GR_DEPTH - 0.01) + 0.01            # the rear face at the mouth and at the roof
    zs = Z1 + LIP_FLAT + (Y_OUT - Y_LIP)                                      # where the 45 deg part ends
    z2 = (Z1 + LIP_FLAT + zs) / 2                                             # on the leaning part: it meets the roof's line
    flat = (z2 - Z1) - (rear(z2) - rt)                                        # LIP_FLAT above it
    upright = abs(rear(Z1 + LIP_FLAT - 0.01) - rt) + abs(rear(zs + 0.05) - rr_ + 0.01)   # ... and the faces below and above are upright
    wall, tip, root = top - roof, back - rt, back - rr_
    relief = rear(zs + 0.05) - Y_OUT
    err = max(abs(wall - 3.0), max(0.0, 3.6 - root), abs(tip - 4.8), abs(flat - 0.5), upright, max(0.0, 0.6 - relief))
    add(f'wall left over the groove {wall:.2f} (3.0), lip root {root:.2f} (3.6 or more), lip tip {tip:.2f} (4.8), upright flat at the tip {flat:.2f}'
        f' (0.5), upright above the 45 deg from y {rear(zs + 0.05):.2f}, {relief:.2f} behind the doors\' outer face (0.6 or more); all measured,'
        f' +/-0.05 (written out, not the constants)', 0.0 if err <= 0.05 else round(err, 2))
    # the lip's last layers, back down (the sleeve's back face on the bed: y is the print's height): its thickness up from the
    # bore's roof to the groove's rear face, at the middle of each 0.2 layer of the 0.8 next to its tip
    lw = []
    for x_ in (-100.0, 100.0):
        for k in range(4):
            y_ = rt + 0.2 * k + 0.1
            lw.append(0.01 + ray(t, [x_, y_, Z1 + 0.01], [0, 0, 1]))
    add(f'the lip\'s last four 0.2 layers, back down, from the tip: {", ".join(f"{w:.2f}" for w in lw[:4])} wide (0.6 or more: no layer'
        f' thinner than one 0.4-nozzle line can hold without Arachne)', 0.0 if min(lw) >= 0.6 - 0.02 else round(0.6 - min(lw), 2))

    old = old_screws(P)
    screws = under(P)
    hole = csk_void(P['sleeve'] + rr(BHX + 2.6, BHZ + 2.6, BR + 2.6, 66.5, D) - rr(BHX, BHZ, BR, 60, D + 1), -142.0)
    present = sum(overlap(hole.translate([x_ + 142.0, 0, 0]), sl) for x_ in UNDER_X)
    gone = sum(round(csk_void(P['sleeve'], screw_x(m)).volume() - overlap(csk_void(P['sleeve'], screw_x(m)), sl), 2) for m in old)
    add('six countersinks: an M3 x 10 flat head in each, no overlap with the sleeve (screws / sleeve + V6 hole shape / sleeve at each);'
        ' the four V6 countersinks gone (what is left of their voids)', round(overlap(screws, sl) + present + gone, 2))

    t6 = tm(P['sleeve'])
    ub = lambda tt: 44.0 + ray(tt, [BHX + 2.5, 44.0, 43.3], [0, 1, 0])
    uf = lambda tt: 44.0 - ray(tt, [BHX + 2.5, 44.0, 43.3], [0, -1, 0])
    b6, b7, f6, f7 = ub(t6), ub(t), uf(t6), uf(t)
    err = max(abs(b7 - b6 - USB_BACK), abs(f6 - f7 - USB_FRONT))
    add(f'USB-C opening: back edge {USB_BACK} further back ({b6:.2f} to {b7:.2f}, mid-wall) and front edge {USB_FRONT} further forward'
        f' ({f6:.2f} to {f7:.2f}) than V6\'s: {b7 - f7:.2f} across', 0.0 if err <= 0.01 else round(err, 2))

    sx, sy = SENSOR_XY
    add('no sensor pinhole (the top wall solid at V6\'s)', round((box(sx - 2, sx + 2, sy - 2, sy + 2, Z1 + 0.01, Z_TOP - 0.01) - sl).volume(), 2))

    t6a = tm(P['sleeve_a'])
    per6 = down_area(t6a) - down_area(t6a, [csk_window(-142.0)])          # V6's countersink at x -142, the shape moved
    for n, h6 in (('a', P['sleeve_a']), ('b', P['sleeve_b'])):
        tt, t6h = tm(N[n]), tm(h6)
        bodies, closed = stl_health(print_mesh(N[n]))
        seat_win = [(-RIM_STOCK_X - 0.1, RIM_STOCK_X + 0.1, 6.0, RIM_SEAT_Y + 0.1, Z1 - 3.0, Z1 + 0.01),
                    (-RIM_STOCK_X - 0.1, RIM_STOCK_X + 0.1, 6.0, RIM_SEAT_Y + 0.1, Z0 - 0.01, Z0 + 3.0)]   # the 55 deg seat: check_rim's row
        a7 = down_area(tt, [csk_window(x_) for x_ in UNDER_X] + seat_win)
        a6 = down_area(t6h, [csk_window(screw_x(m)) for m in old] + seat_win)
        per7 = [down_area(tt) - down_area(tt, [csk_window(x_)]) for x_ in UNDER_X if (x_ < 0) == (n == 'a')]
        bad = (bodies != 1) + (not closed) + (a7 > a6 + 1.0) + sum(abs(p - per6) > 1.0 for p in per7)
        add(f'sleeve half {n.upper()}, back down as written: one body ({bodies}), watertight ({closed}); faces past 45 deg facing the bed, back down:'
            f' {a7:.1f} mm2 against V6\'s {a6:.1f} outside the countersinks and the long edges\' seat, each countersink {", ".join(f"{p:.1f}" for p in per7)}'
            f' against V6\'s {per6:.1f} (+/-1)', float(bad))

    errs = []
    for x_, a, d in ((-100.0, Z1, 1), (100.0, Z0, -1)):                          # roof and floor: legs along y and z
        ly = D - ((D + 1.0) - ray(t, [x_, D + 1.0, a + d * 0.05], [0, -1, 0])) + 0.05
        lz = ray(t, [x_, D - 0.05, a - d * 3.0], [0, 0, d]) - 3.0 + 0.05
        errs += [abs(ly - LEAD), abs(lz - LEAD)]
    for z_, a, d in ((ZC, -BHX, -1), (ZC + 30.0, BHX, 1)):                       # left and right end walls: along y and x
        ly = D - ((D + 1.0) - ray(t, [a + d * 0.05, D + 1.0, z_], [0, -1, 0])) + 0.05
        lx = ray(t, [a - d * 3.0, D - 0.05, z_], [d, 0, 0]) - 3.0 + 0.05
        errs += [abs(ly - LEAD), abs(lx - LEAD)]
    add(f'bore back edge lead-in 0.6 x 45 (roof, floor, both ends; worst {max(errs):.3f} off)', 0.0 if max(errs) <= 0.02 else round(max(errs), 2))
    check_rim(P, N, K, t)
    return rows


SIDE_X = (-160.0, -100.0, -30.0, 30.0, 100.0, 160.0)   # where the rim rows sample the full-depth span


def rim_tip(m, x, top):
    """the z of the rim's tip at x (top or bottom), from the mesh: the furthest the sleeve reaches into the bore, y 5 to 14"""
    b = (m ^ box(x - 0.05, x + 0.05, 5.0, 14.0, (Z1 - 4.0) if top else Z0, Z1 if top else (Z0 + 4.0))).bounding_box()
    return b[2] if top else b[5]


def layer_steps(m, y0=6.0, y1=14.0, h=0.2):
    """the change in cross-section area from each 0.2 layer to the next, back down, over y y0 to y1 (the rim), in %"""
    area = lambda y: (m ^ box(-300, 300, y, y + 0.01, -50, 200)).volume() / 0.01
    ys = np.arange(y0, y1 + 1e-6, h)
    a = [area(y) for y in ys]
    return [abs(q - p_) / p_ * 100.0 for p_, q in zip(a, a[1:])]


DOWN_MAX = {'a': 988.4, 'b': 1054.6}       # the sleeve halves' faces past 45 deg facing the bed, back down, outside the countersinks
                                            # (mm2), as built (Dec 12, with the 55 deg seat; 5.3 and 71.4 with V6's 45 deg seat): set
                                            # here by hand, deliberately; a row fails on 1 mm2 more, so any new overhang shows


def check_rim(P, N, K, t):
    """the rim's rows: seat, cover, the bottom lip, the lit edge, overhangs, layer steps, taper and seam"""
    sl = N['a'] + N['b']
    sh = K['sheet']
    upper, lower = box(-300, 300, -50, 200, ZC, 200), box(-300, 300, -50, 200, -50, ZC)
    fwd = sh.translate([0, -0.05, 0]) ^ box(-RIM_FULL, RIM_FULL, -50, 200, -50, 200)    # the long edges' full-depth span only
    vt, vb = overlap(fwd ^ upper, sl), overlap(fwd ^ lower, sl)
    add(f'sheet 0.05 further forward / the V7 sleeve, over |x| up to {RIM_FULL:g} (the long edges\' seat, not the corners): it meets the seat'
        f' top ({vt} mm3) and bottom ({vb}) (> 0 both)', 0.0 if min(vt, vb) > 0.05 else 1.0)
    sb = sh.bounding_box()
    tips = {(x, top): rim_tip(sl, x, top) for x in SIDE_X for top in (True, False)}
    tt, tb = max(tips[(x, True)] for x in SIDE_X), min(tips[(x, False)] for x in SIDE_X)   # the shallowest tips
    cov = {}
    for dz, tag in ((-C.TINT_C, 'low'), (C.TINT_C, 'high')):
        cov[('top', tag)] = sb[5] + dz - tt
        cov[('bottom', tag)] = tb - (sb[2] + dz)
    ct, cb = sb[5] - tt, tb - sb[2]
    add(f'rim cover on the sheet (full-depth span, from the meshes): centred: top {ct:.2f}, bottom {cb:.2f} (2.0 and 1.5 +/-0.03); {C.TINT_C}'
        f' off-centre, sheet low: top {cov[("top", "low")]:.2f}, bottom {cov[("bottom", "low")]:.2f}; sheet high: top {cov[("top", "high")]:.2f},'
        f' bottom {cov[("bottom", "high")]:.2f} (top 1.5 or more low, bottom 1.0 or more high)',
        0.0 if abs(ct - 2.0) <= 0.03 and abs(cb - 1.5) <= 0.03 and cov[('top', 'low')] >= 1.5 - 1e-3 and cov[('bottom', 'high')] >= 1.0 - 1e-3 else 1.0)
    fronts = []
    on_plane = lambda f, d: 2 * f(d) - f(2 * d)                        # a face's y at the floor's plane, from two rays d and 2d off it
    for x in SIDE_X + (172.0, -172.0, 185.0, -185.0):
        lip = on_plane(lambda d: -5.0 + ray(t, [x, -5.0, Z0 - d], [0, 1, 0]), 0.02)
        front = on_plane(lambda d: 5.0 + ray(t, [x, 5.0, Z0 + d], [0, 1, 0]), 0.02)
        fronts.append(front - lip)
    add(f'the rim\'s front {min(fronts):.2f} or more behind the bottom lip\'s front edge, both on the floor\'s plane (0.3 or more; the full depth'
        f' and the tapers, |x| up to 185)', 0.0 if min(fronts) >= 0.3 else round(0.3 - min(fronts) + 0.05, 2))
    # the seat's angle, from the mesh: from the bore's axis (y), between 0.4 and 1.4 in from the bore
    def seat_deg(pt):
        (x, z0), (ux, uz) = pt
        ys = [14.0 - ray(t, [x + ux * r, 14.0, z0 + uz * r], [0, -1, 0]) for r in (0.4, 1.4)]
        return math.degrees(math.atan2(1.0, ys[0] - ys[1]))
    c45 = math.sqrt(0.5)
    cx, cz = BHX - BR, Z1 - BR                                          # the top right corner's centre; its bore at 45 deg
    long_ = [((x, Z1), (0, -1)) for x in (-100.0, 100.0)] + [((x, Z0), (0, 1)) for x in (-100.0, 100.0)]
    corner = [((cx + BR * c45, cz + BR * c45), (-c45, -c45)), ((-cx - BR * c45, ZC - BHZ + BR - BR * c45), (c45, c45)),
              ((BHX, ZC), (-1, 0)), ((-BHX, ZC), (1, 0))]
    al, ac = [seat_deg(p_) for p_ in long_], [seat_deg(p_) for p_ in corner]
    add(f'seat angle from the bore\'s axis, from the mesh: long edges at x +/-100, top and bottom {", ".join(f"{a_:.1f}" for a_ in al)} (55 +/-0.5);'
        f' two corners and both ends {", ".join(f"{a_:.1f}" for a_ in ac)} (45 +/-0.5)',
        0.0 if max(abs(a_ - 55.0) for a_ in al) <= 0.5 and max(abs(a_ - 45.0) for a_ in ac) <= 0.5 else 1.0)
    d = K['diffuser']
    cell = lambda z0, dz: z0 + dz * ray(tm(d ^ box(95, 106, 15.0, 18.0, ZC - 52, ZC + 52)), [100.5, 16.2, z0], [0, 0, dz])
    lit_t, lit_b = cell(ZC + 46.5, 1), cell(ZC - 46.5, -1)            # the outer cells' openings (a column's centre)
    add(f'rim tip to the outermost lit cell opening (seen from the front): top {tt - lit_t:.2f}, bottom {lit_b - tb:.2f} (the cells\' edges at'
        f' z {lit_t:.2f} and {lit_b:.2f}; V6 3.45 both; clear of every lit cell: > 0)', 0.0 if min(tt - lit_t, lit_b - tb) > 0 else 1.0)
    for n in 'ab':
        a7 = down_area(tm(N[n]), [csk_window(x_) for x_ in UNDER_X])
        lim = DOWN_MAX[n]
        add(f'sleeve half {n.upper()}: faces past 45 deg facing the bed, back down, outside the countersinks: {a7:.1f} mm2, the {SEAT_DEG:g} deg seat'
            f' included (no more than {lim} + 1: DOWN_MAX, set by hand for that seat; 45 deg seat: {"5.3" if n == "a" else "71.4"})',
            0.0 if a7 <= lim + 1.0 else round(a7 - lim, 1))
    for n, h6 in (('a', P['sleeve_a']), ('b', P['sleeve_b'])):
        s7, s6 = layer_steps(N[n]), layer_steps(h6)
        lip = [i for i, q in enumerate(s6) if q >= 10.0]                 # V6's own steps at the bottom lip's front edge
        r7, r6 = max(q for i, q in enumerate(s7) if i not in lip), max(q for i, q in enumerate(s6) if i not in lip)
        l7, l6 = max(s7[i] for i in lip), max(s6[i] for i in lip)
        add(f'sleeve half {n.upper()}: layer-area steps over the rim (y 6 to 14, 0.2 layers, back down): largest {r7:.1f}% against V6\'s {r6:.1f}%,'
            f' at the bottom lip\'s edge {l7:.1f}% against V6\'s {l6:.1f}% (no more than 1 point above either)',
            0.0 if r7 <= r6 + 1.0 and l7 <= l6 + 1.0 else round(max(r7 - r6, l7 - l6), 1))
    reach = lambda x, top: (Z1 - rim_tip(sl, x, True)) if top else (rim_tip(sl, x, False) - Z0)
    tap = [(x, reach(x, True), reach(x, False)) for x in (100.0, RIM_FULL, (RIM_FULL + RIM_STOCK_X) / 2, RIM_STOCK_X + 0.2)]
    want = [(2.4, 1.9), (2.4, 1.9), (1.95, 1.7),                         # the design values, written out (not RIM_TOP / RIM_BOT)
            (RIM_STOCK[1], RIM_STOCK[1])]
    err = max(max(abs(a - w[0]), abs(b - w[1])) for (x, a, b), w in zip(tap, want))
    gaps = []
    for half, sx in ((N['a'], -1), (N['b'], 1)):
        for z in (Z1 - 2.0, Z0 + 1.7):
            (fr, rch), r_ = (RIM_TOP, 2.0) if z > ZC else (RIM_BOT, 1.7)
            tip_y = SEAT_Y0 - SEAT_K * rch
            y = ((fr + (tip_y - fr) * r_ / rch) + (SEAT_Y0 - SEAT_K * r_)) / 2      # mid-rim at that depth
            gaps.append(min(abs(xx) for xx in np.arange(0.0, 1.0, 0.01)
                            if (half ^ box(sx * xx - 0.004, sx * xx + 0.004, y - 0.01, y + 0.01, z - 0.01, z + 0.01)).volume() > 0))
    stock_gap = min(xx for xx in np.arange(0.0, 1.0, 0.01)
                    if (P['sleeve_b'] ^ box(xx - 0.004, xx + 0.004, 10.95, 10.97, Z1 - 1.0, Z1 - 0.98)).volume() > 0)
    add(f'rim reach (top, bottom) at x {", ".join(f"{x:g}: {a:.2f}, {b:.2f}" for x, a, b in tap)} (full, full, half way, V6\'s 1.5 at the'
        f' corners and ends; +/-0.03); at the seam each half\'s deeper rim stops {min(gaps):.2f} to {max(gaps):.2f} from it, as V6\'s rim'
        f' ({stock_gap:.2f})', 0.0 if err <= 0.03 and max(abs(g - stock_gap) for g in gaps) <= 0.02 else 1.0)


def ray_or(t, origin, direction, miss=99.0):
    """ray(), or miss when nothing is hit (a row then fails instead of stopping the run)"""
    try:
        return ray(t, origin, direction)
    except ValueError:
        return miss


BED_LAYER = 0.2                             # door_print: faces this close to the bed print with the first layer
SLIVER = 0.5                                # ... and a ledge this narrow is under a line's width
LEDGE_OK = 2.5                              # a ledge reaching this far or less prints as a short overhang (named in its row)


def ledge_text(led):
    return '; '.join(f'{w} x {l} at {h} up' for w, l, a, h in led) or 'none'


def door_print(t, span_max=8.0):
    """faces past 45 deg facing the bed in t (a part as printed, on the bed at z 0), off the bed, in connected patches:
    (area of those that are neither bridges nor ledges, [(span, area)] of the bridges, [(width, length, area, height)] of
    the ledges). A bridge is a flat patch held from below along two opposite sides (supports: the faces across its boundary
    that go down from it), its span the distance between those sides, up to span_max; a flat patch held along one side only
    (or none) is a ledge, reaching width out from its support; ledges under SLIVER wide or 1 mm2 are left out. Faces under
    BED_LAYER print with the first layer"""
    n, c = t.face_normals, t.triangles_center
    sel = np.where((n[:, 2] < -(math.sqrt(0.5) + 0.002)) & (t.vertices[t.faces][:, :, 2].min(axis=1) > BED_LAYER))[0]
    if not len(sel):
        return 0.0, [], []
    adj, ae = t.face_adjacency, t.face_adjacency_edges
    keep = np.isin(adj, sel).all(axis=1)
    groups = trimesh.graph.connected_components(adj[keep], nodes=sel)
    fz = t.vertices[t.faces][:, :, 2]
    bad, bridges, ledges = 0.0, [], []
    for g in groups:
        g = np.asarray(g)
        v = t.vertices[t.faces[g]].reshape(-1, 3)
        area = float(t.area_faces[g].sum())
        if not (n[g, 2] < -0.999).all():
            bad += area
            continue
        h = float(v[:, 2].mean())
        lo, hi = v[:, :2].min(axis=0), v[:, :2].max(axis=0)
        ing = np.isin(adj, g)
        side = {k: False for k in ('x0', 'x1', 'y0', 'y1')}
        for (f0, f1), (e0, e1), (i0, i1) in zip(adj, ae, ing):
            if i0 == i1:
                continue
            other = f1 if i0 else f0
            if fz[other].min() > h - 0.01:                       # the face across goes up: a free edge
                continue
            a, b = t.vertices[e0][:2], t.vertices[e1][:2]
            for k, ax, val in (('x0', 0, lo[0]), ('x1', 0, hi[0]), ('y0', 1, lo[1]), ('y1', 1, hi[1])):
                if abs(a[ax] - val) < 0.05 and abs(b[ax] - val) < 0.05:
                    side[k] = True
        spans = ([hi[0] - lo[0]] if side['x0'] and side['x1'] else []) + ([hi[1] - lo[1]] if side['y0'] and side['y1'] else [])
        if spans and min(spans) <= span_max:
            bridges.append((round(float(min(spans)), 2), round(area, 1)))
        elif spans:
            bad += area
        else:
            w, l = sorted((float(hi[0] - lo[0]), float(hi[1] - lo[1])))
            if w > SLIVER and area >= 1.0:                       # narrower than a line, or under 1 mm2: it prints as part of the layer
                ledges.append((round(w, 1), round(l, 1), round(area, 1), round(h, 1)))
    return bad, bridges, ledges


def check_doors(P, N, K, Dr):
    """the rows for the doors. Dr: doors(P)"""
    sl = N['a'] + N['b']
    da, db = Dr['a'], Dr['b']
    both = da + db
    scr = under(P)
    stk = K['sheet'] + K['diffuser'] + K['panel'] + K['splice'] + K['standoffs'] + K['s3'] + K['carrier'] + K['end_plate']
    for name, m in (('sleeve', sl), ('keys', N['keys']), ('stack (sheet, diffusers, panels, splice plates, standoffs, S3, carrier, end plate)', stk),
                    ('encoder', K['encoder']), ('collar', K['collar']), ('the six screws from below', scr), ('each other', None)):
        add(f'doors shut / {name}', overlap(da, db) if m is None else overlap(both, m))

    # going on: door B first (A absent), then door A (B shut), pose by pose
    fixed = sl + N['keys'] + stk + K['encoder'] + K['collar']
    pose = lambda m, deg, dy, dz: swing(m, deg).translate([0, dy, dz])
    for n, d, fx in (('B', db, fixed), ('A', da, fixed + db)):
        poses = path_poses(0.2, 0.5)
        worst = max(overlap(pose(d, *p), fx) for p in poses)
        add(f'door {n}: {len(poses)} poses along HOOK_PATH ({APPROACH:.0f} straight in, then 0.2 mm / 0.5 deg steps: in at {HOOK_PATH[0][0]} deg, {-HOOK_PATH[0][1]} forward, {-HOOK_PATH[0][2]}'
            f' low, up the slope, swung shut from {HOOK_PATH[6][0]} deg) / sleeve and everything fixed{", door B shut" if n == "A" else ""}', worst)
    deg, drop = LOWERED
    hit = min(overlap(pose(d, deg, 0, -drop), sl) for d in (da, db))
    add(f'a hooked door lowered {drop} at {deg} deg collides with the sleeve (it must leave along the slope): {hit} mm3 (> 1)', 0.0 if hit > 1.0 else 1.0)

    # the hook
    tg = both ^ box(-300, 300, 0, 100, Z1 - DOOR_C + 0.01, 130)
    t = tm(both)
    up = 130.0 - ray_or(t, [-100.0, (GR_Y0 + TG_FRONT_C + TONGUE + Y_OUT) / 2, 130.0], [0, 0, -1]) - Z1
    con = tg.translate([0, 0.05, 0]) ^ sl                                      # the tongue moved 0.05 back: what it bears on
    pieces = con.decompose()
    length = sum(m.bounding_box()[3] - m.bounding_box()[0] for m in pieces)
    high = con.volume() / 0.05 / max(length, 1e-6)
    z_lo, z_hi = Z1 + LIP_FLAT, Z1 + LIP_FLAT + Y_OUT - Y_LIP                  # the lip's 45 deg face
    zr = (min(m.bounding_box()[2] for m in pieces), max(m.bounding_box()[5] for m in pieces)) if pieces else (0.0, 0.0)
    on_slope = z_lo - 0.06 <= zr[0] and zr[1] <= z_hi + 0.06                   # the 0.05 shift reaches 0.05 past each end
    add(f'tongue in the groove: {up:.2f} up; bearing on the lip\'s 45 deg face only (contact z {zr[0] - Z1:.2f} to {zr[1] - Z1:.2f} above the'
        f' roof, the face {LIP_FLAT} to {z_hi - Z1:.1f}; {high:.2f} of face projected, {z_hi - z_lo:.1f} as drawn) over {length:.1f} mm'
        f' (at least 370); clear: {TG_FLAT_C} of the lip\'s upright tip, {GR_RELIEF} of the groove\'s upper upright,'
        f' {GR_DEPTH - TONGUE:.1f} under the roof, {TG_FRONT_C} behind the front face, {TG_END_C} short of the ends',
        0.0 if abs(up - TONGUE) <= 0.02 and length >= 370.0 and on_slope and abs(high - (z_hi - z_lo)) <= 0.05 else 1.0)

    # the hook's height window: a door taller (dz > 0) or shorter than drawn for its bore, pushed back by the springs until it
    # touches the sleeve: what it touches, and how much of the 45 deg faces (their run along y) is in contact
    crop = box(-104.0, -96.0, 55.0, 75.0, Z1 - 3.0, Z1 + 3.0)
    dc, sc = da ^ crop, sl ^ crop
    k45 = Y_LIP - LIP_FLAT                                     # the lip's 45 deg line: z - Z1 = y - k45

    def kinds(m):
        out = set()
        for q in m.decompose():
            if q.volume() < 1e-6:
                continue
            b = q.bounding_box()
            y, z = (b[1] + b[4]) / 2, (b[2] + b[5]) / 2 - Z1
            if z >= GR_DEPTH - 0.08:
                out.add('roof')
            elif y >= Y_OUT + GR_RELIEF - 0.08 and z > LIP_FLAT + Y_OUT - Y_LIP - 0.05:
                out.add('upright behind the tongue')
            elif z <= 0.03 and y > Y_LIP:
                out.add('shoulder')
            elif abs(z - (y - k45)) <= 0.08 and LIP_FLAT - 0.08 <= z <= LIP_FLAT + Y_OUT - Y_LIP + 0.08:
                out.add('45')
            elif y <= Y_LIP + 0.08 and z <= LIP_FLAT + 0.05:
                out.add('lip tip')
            else:
                out.add('other')
        return out
    window = []
    for dz in (-0.4, -0.3, -0.2, 0.2, 0.4, 0.5, 0.6):
        lo, hi = dz - 0.35, dz + 0.35
        for _ in range(14):
            mid = (lo + hi) / 2
            lo, hi = (mid, hi) if overlap(dc.translate([0, mid, dz]), sc) == 0 else (lo, mid)
        con = dc.translate([0, hi + 0.01, dz]) ^ sc
        kd = kinds(con)
        f45 = [q.bounding_box() for q in con.decompose() if q.volume() > 1e-6]
        run = max([b[4] for b in f45] or [0]) - min([b[1] for b in f45] or [0]) if kd == {'45'} else 0.0
        window.append((dz, round(lo, 2), kd, run))
    ok_ = all(k == {'45'} for d_, _, k, _ in window if -0.3 <= d_ <= 0.4)
    add('hook height window (door A at x -100, pushed back until it touches): ' + '; '.join(
        f'{d_:+.1f} tall: back {b_:+.2f}, touches {" and ".join(sorted(k)) or "nothing"}' + (f' ({r_:.2f} of the 45 deg run)' if k == {'45'} else '')
        for d_, b_, k, r_ in window) + f' (only the 45 deg faces from 0.3 short to 0.4 tall; the rest reported)', 0.0 if ok_ else 1.0)

    # a door tall for its bore, swung shut: the bore's top wall dropped by the excess (the same thing, and the floor stays
    # put), door A near x -85 (a block and the tongue); at each angle of the swing, is there any place for the door, within
    # 0.3 forward to 1.0 back and 0.3 down to 0.3 up of its own pose, that touches nothing?
    crop2 = box(-92.0, -78.0, 40.0, 80.0, -20.0, 130.0)
    dA = da ^ crop2
    lowpart, highpart = sl ^ box(-300, 300, -50, 200, -50, ZC), sl ^ box(-300, 300, -50, 200, ZC, 200)
    offs = sorted(((dy_, dz_) for dy_ in np.arange(-0.3, 1.001, 0.05) for dz_ in np.arange(-0.3, 0.301, 0.05)), key=lambda q: abs(q[0]) + abs(q[1]))
    tall = {}
    for ex in (0.4, 0.5):
        bore = (lowpart + highpart.translate([0, 0, -ex])) ^ crop2.translate([0, 0, 0])
        stuck = []
        for ang in (10, 8, 6, 5, 4, 3, 2, 1, 0):
            p0 = dA.translate([0, -Y_LIP, -(Z1 - ex)]).rotate([ang, 0, 0]).translate([0, Y_LIP, Z1 - ex])
            if not any(overlap(p0.translate([0, dy_, dz_]), bore) == 0 for dy_, dz_ in offs):
                stuck.append(ang)
        tall[ex] = stuck
    add(f'a door 0.4 tall for its bore swings shut: a place that touches nothing at every angle from 10 deg to shut'
        f' ({"none at " + ", ".join(str(a_) for a_ in tall[0.4]) + " deg" if tall[0.4] else "yes"}); 0.5 tall: '
        f'{"no place at " + ", ".join(str(a_) for a_ in tall[0.5]) + " deg" if tall[0.5] else "a place at every angle"} (reported)',
        0.0 if not tall[0.4] else 1.0)

    # the tongue's first layer: the strip of it on the bed (the outer face's plane), measured on each door
    lines = []
    for n, d, x in (('A', da, -100.0), ('B', db, 100.0)):
        b = (d ^ box(x - 0.5, x + 0.5, Y_OUT - 0.01, Y_OUT + 0.1, Z1 - 0.3, Z1 + 3.0)).bounding_box()
        lines.append(round(b[5] - b[2], 3))
    add(f'the tongue\'s first layer, on the bed: a line {lines[0]:.2f} (door A) and {lines[1]:.2f} (door B) wide (0.4 +/-0.02), its nearest neighbour'
        f' on the bed the plate\'s top edge', 0.0 if max(abs(w - 0.4) for w in lines) <= 0.02 else 1.0)

    # printing
    for n, d in (('A', da), ('B', db)):
        tp = print_mesh(d)
        bodies, closed = stl_health(tp)
        bed = float(tp.area_faces[(tp.face_normals[:, 2] < -0.999) & (tp.vertices[tp.faces][:, :, 2].max(axis=1) < 1e-3)].sum())
        top_y = d.bounding_box()[4]
        bad, br, led = door_print(tp)
        long_ = sum(a_ for w, l, a_, h in led if w > LEDGE_OK)
        add(f'door {n}: one body ({bodies}), watertight ({closed}); outer face flat on the bed (back face at y {top_y:.2f}, {bed / 100:.0f} cm2'
            f' on the bed); faces past 45 deg facing the bed, outer face down: {bad:.1f} mm2 but {len(br)} bridges (span between supports),'
            f' widest {max([b[0] for b in br] or [0]):.2f}; ledges held on one side (up to {LEDGE_OK} out): {ledge_text(led)}',
            float((bodies != 1) + (not closed) + (abs(top_y - Y_OUT) > 1e-3)) + round(bad + long_, 1))

    hits = sum((da ^ box(x - 4, x + 4, UNDER_Y - 4, UNDER_Y + 2, Z0, Z0 + 8)).volume() < 100 or overlap(db, box(x - 4, x + 4, UNDER_Y - 4, UNDER_Y + 2, Z0, Z0 + 8)) > 0
               for x in (-12.0, 12.0))
    add('door A is screwed on both sides of the sleeve\'s seam (its blocks at x -12 and +12)', float(hits))

    gaps = [2.0 - ray_or(t, [-12.0 + RELIEF_D, y, Z0 + 2.0], [0, 0, -1]) for y in (Y_IN - 0.05, UNDER_Y, UNDER_Y - BLK_REACH + 0.05)]
    swept = max(overlap(pose(d, a_, 0, 0), sl ^ box(-300, 300, 0, D, -5, Z0)) for d in (da, db) for a_ in [0.5 * i for i in range(1, 21)])
    add(f'blocks: underside on the hinge arc, off the floor {gaps[0]:.2f} at the plate, {gaps[1]:.2f} under the screw (it draws that down),'
        f' {gaps[2]:.2f} at the front; swung 0.5 to 10 deg / floor: {swept}', 0.0 if gaps[1] <= 0.15 and min(gaps) >= -1e-3 and swept == 0 else 1.0)

    # the stack pushed back
    pl = standoff_places()
    front_hit, cover = 0.0, 1.0
    for x, z, _ in pl:                                     # the land's flat, LAND_EDGE in from its edge: nothing in front, no hole
        d, L, up = (da if x < XS else db), land_y(x, z), land_up(z)
        front_hit += overlap(stadium(x, z, LAND_R - LAND_EDGE, up, L - 0.3, L - 0.005) - cyl_y(x, z, 0, 100, PED_D + 0.02, 48), d)
        sol = stadium(x, z, LAND_R - LAND_EDGE, up, L + 0.005, L + 0.3)
        cover = min(cover, (sol ^ d).volume() / sol.volume())
    hl = [Y_IN - land_y(x, z) for x, z, _ in pl]
    add(f'lands: {len(pl)} flat stadiums, {LAND_R} round, run {LAND_UP[0]} (bottom row) and {LAND_UP[1]} (top row) up, each face at its'
        f' standoff\'s end + {SP_TRAVEL} + {PED_H}, {min(hl):.2f} to {max(hl):.2f} proud of the plate; {LAND_EDGE} in from their edges nothing but'
        f' the pedestal stands in front ({front_hit} mm3) and they are whole ({100 * cover:.2f} % solid behind the face)', front_hit + (0.0 if cover >= 0.999 else 1.0))
    back = lambda m, dy: m.translate([0, dy, 0])
    gaps = []                                              # from the geometry: each standoff's end (its mesh), pushed back
    for m in K['standoffs'].decompose():                   # SP_TRAVEL, to the door's first face along its axis and 1.0 off it
        b = m.bounding_box()
        x, z, end = (b[0] + b[3]) / 2, (b[2] + b[5]) / 2, b[4] + SP_TRAVEL
        for ox, oz in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
            gaps.append((50.0 + ray_or(t, [x + ox, 50.0, z + oz], [0, 1, 0])) - end)
    rest = K['sheet'] + K['diffuser'] + K['panel'] + K['splice'] + K['s3'] + K['carrier'] + K['end_plate']
    other = overlap(back(rest, SP_TRAVEL), both) + overlap(back(rest + K['standoffs'], SP_TRAVEL), K['encoder'])
    so = overlap(back(K['standoffs'], SP_TRAVEL), both - pedestals())
    add(f'stack pushed back by SP_TRAVEL {SP_TRAVEL}: every standoff\'s end (from its mesh) on its pedestal, on its axis and 1.0 off it'
        f' (gaps {min(gaps):.3f} to {max(gaps):.3f}, 0 +/-0.05); standoffs / doors but their pedestals {so}; sheet, diffusers, panels, splice'
        f' plates, S3, carrier, end plate / doors and all / encoder: {other}',
        0.0 if max(abs(g) for g in gaps) <= 0.05 and so <= 0.01 and other == 0 else 1.0)

    # door B's window and funnel on chassis B's light tube and Boot guide
    hb = b_holes(P)
    errs, ws = [], {}
    for n in ('window', 'boot'):
        v6 = hb[n] ^ box(-300, 300, DR.Y0 + 0.1 + (Y_OUT - DR.Y1), Y_OUT - 0.1, -50, 200)
        b6 = v6.bounding_box()
        x6, z6 = (b6[0] + b6[3]) / 2, (b6[2] + b6[5]) / 2
        void = cyl_y(x6, z6, Y_IN + 0.05, Y_OUT - 0.01, 9.0) - db
        if void.is_empty():                                  # no hole there
            ws[n] = 0.0
            errs.append(9.0)
            continue
        b7 = max(void.decompose(), key=lambda m: m.bounding_box()[4]).bounding_box()
        x7, z7 = (b7[0] + b7[3]) / 2, (b7[2] + b7[5]) / 2
        nx, nz = DR._xz(DR.S3_NEO if n == 'window' else DR.S3_BOOT)
        w7 = b7[3] - b7[0]                                   # the hole in door B, not the 9 mm probe round it
        ws[n] = w7
        errs.append(max(abs(x7 - x6), abs(z7 - z6), abs(x6 - W.PANEL_CX - nx), abs(z6 - nz), 0.0 if 2.0 < w7 < 7.5 else 9.0))
    add(f'door B\'s window ({ws["window"]:.1f} across at the back face) and Boot funnel ({ws["boot"]:.1f}) on the axes of V6 chassis B\'s'
        f' light tube and Boot guide (worst {max(errs):.3f} off, +/-0.1)',
        0.0 if max(errs) <= 0.1 else round(max(errs), 2))

    # louvers
    for n, cx in (('A', -W.PANEL_CX), ('B', W.PANEL_CX)):
        v6 = S.vent_area(P['chassis_' + n.lower()].translate([-cx, 0, 0]))
        v7 = S.vent_area(both.translate([-cx, DR.Y1 - Y_OUT, 0]))
        add(f'louvers behind panel {n}, both doors shut: {v7:.0f} mm2 against V6 chassis {n}\'s {v6:.0f} ({100 * (v7 / v6 - 1):+.1f} %, +/-5)',
            0.0 if abs(v7 / v6 - 1) <= 0.05 else round(abs(v7 / v6 - 1) * 100, 1))
    return rows


# ---------------------------------------------------------------------------------------------------------- the module's checks
def sp_wander():
    """(e, tilt deg, play): how far a free spring's end can sit off its standoff's axis, and how far its end can lean. The coil
    can shift by `play` round the hex (its ID round the hex's corners) at each end of the standoff, opposite ways, so it can
    lean 2 play over the standoff; that lean, plus the spring's own squareness (SP_SQUARE), carries on over the part past
    the standoff's end"""
    rc, ri = S.STANDOFF_AF / math.sqrt(3), SP_ID / 2
    cs = [(rc * math.cos(k * math.pi / 3), rc * math.sin(k * math.pi / 3)) for k in range(6)]
    play = 0.0
    for th in np.radians(np.arange(0, 60.01, 0.5)):
        lo, hi = 0.0, ri
        for _ in range(40):
            d = (lo + hi) / 2
            lo, hi = (d, hi) if all(math.hypot(x - d * math.cos(th), z - d * math.sin(th)) <= ri for x, z in cs) else (lo, d)
        play = max(play, lo)
    over = SP_FREE - S.STANDOFF_L
    tilt = 2 * play / S.STANDOFF_L
    return play + over * (tilt + math.tan(math.radians(SP_SQUARE))), math.degrees(math.atan(tilt)) + SP_SQUARE, play


def path_poses(step=0.05, dstep=0.25):
    """the way a door goes on, densely: straight in along y from APPROACH behind HOOK_PATH's first pose, then pose to pose in
    steps of at most step (mm) and dstep (deg): [(deg, dy, dz)]"""
    d0, y0, z0 = HOOK_PATH[0]
    out = [(d0, y0 + q, z0) for q in np.arange(APPROACH, 0, -step)]
    for a, b in zip(HOOK_PATH, HOOK_PATH[1:]):
        n = max(1, int(math.ceil(max(abs(b[0] - a[0]) / dstep, abs(b[1] - a[1]) / step, abs(b[2] - a[2]) / step))))
        out += [tuple(a[k] + (b[k] - a[k]) * i / n for k in range(3)) for i in range(n)]
    return out + [tuple(HOOK_PATH[-1])]


def door_heights(t, x, z, rmax=7.0, dr=0.05, dphi=2.5):
    """the door's face heights round the standoff at (x, z), shut (t, its mesh): the y of its first face along +y, on a polar
    grid [r, phi] (r in steps of dr from 0, phi in steps of dphi deg)"""
    tri = t.triangles                                    # the faces whose bounds reach the grid
    lo, hi = tri.min(axis=1), tri.max(axis=1)
    near = (lo[:, 0] < x + rmax + 1) & (hi[:, 0] > x - rmax - 1) & (lo[:, 2] < z + rmax + 1) & (hi[:, 2] > z - rmax - 1)
    s = t.submesh([np.where(near)[0]], append=True)
    rr_, ph = np.meshgrid(np.arange(0, rmax + dr / 2, dr), np.radians(np.arange(0, 360, dphi)), indexing='ij')
    o = np.stack([x + (rr_ * np.cos(ph)).ravel(), np.full(rr_.size, 30.0), z + (rr_ * np.sin(ph)).ravel()], 1)
    loc, idx, _ = s.ray.intersects_location(o, np.tile([0.0, 1.0, 0.0], (len(o), 1)), multiple_hits=False)
    ys = np.full(len(o), np.inf)
    ys[idx] = loc[:, 1]
    return ys.reshape(rr_.shape)


def land_test(Dr, dy_stack=0.0, fields=None, top=None):
    """each spring at free length on its standoff (its front end moved dy_stack with the stack), its end SP_ID to SP_OD across,
    either on the standoff's axis or sp_wander()'s e off it (its most at free length) leaning toward each of 8 directions; each
    door (with the springs behind it) brought on along path_poses(). Each point of a spring's end is taken where the door first
    reaches it (on the door's real faces, path_poses' steps): there the door's face must be the land's or the pedestal's (its
    top or chamfer). From then to shut the point stays where the standoff holds it across the case (the door slides under it)
    and is pushed back with the door: its place on the land's plane, pose by pose, must stay LAND_EDGE or more inside the
    land's edge; shut, it must be off the pedestal (PED_D / 2 or more from the axis), so the ring lies round it on the land.
    top: True, False or None, the springs above the bore's middle, below it or all. Returns (margin, points first met off the
    land and pedestal, points never met, where, how far the shut ring's inner edge is outside the pedestal)"""
    e, lean, _ = sp_wander()
    ri, ro = SP_ID / 2, SP_OD / 2
    poses = np.array(path_poses())
    a = np.radians(-poses[:, 0])[:, None]
    ca, sa = np.cos(a), np.sin(a)
    rho, psi = [g.ravel() for g in np.meshgrid([ri, (ri + ro) / 2, ro], np.radians(np.arange(0, 360, 5)), indexing='ij')]
    later = np.arange(len(poses))[:, None]
    margin, off, never, where, ped = 99.0, 0, 0, '', 99.0
    for n in 'ab':
        t = tm(Dr[n])
        for x, z, y0 in sprung_places():
            if (x < XS) != (n == 'a') or (top is not None and (z > ZC) != top):
                continue
            H = fields.get((x, z)) if fields is not None else None
            if H is None:
                H = door_heights(t, x, z, rmax=LAND_R + max(LAND_UP) + 2.0)
                if fields is not None:
                    fields[(x, z)] = H
            L, up, st = land_y(x, z), land_up(z), stop_y(x, z)
            for k in range(9):
                ee, al, ph = (0.0, 0.0, 0.0) if k == 8 else (e, math.radians(lean), k * math.pi / 4)
                c = np.array([x + ee * math.cos(ph), y0 + dy_stack + SP_FREE, z + ee * math.sin(ph)])
                u = np.array([math.cos(al) * math.cos(ph), -math.sin(al), math.cos(al) * math.sin(ph)])
                v = np.array([-math.sin(ph), 0.0, math.cos(ph)])
                pts = c + rho[:, None] * (np.cos(psi)[:, None] * u + np.sin(psi)[:, None] * v)
                qy = pts[None, :, 1] - poses[:, 1:2] - Y_LIP
                qz = pts[None, :, 2] - poses[:, 2:3] - Z1
                ly = qy * ca - qz * sa + Y_LIP
                lz = qy * sa + qz * ca + Z1
                rx, rz = np.broadcast_to(pts[None, :, 0] - x, ly.shape), lz - z
                ir = np.rint(np.hypot(rx, rz) / 0.05).astype(int)
                ip = np.rint(np.degrees(np.arctan2(rz, rx)) / 2.5).astype(int) % H.shape[1]
                ys = np.where(ir < H.shape[0], H[np.minimum(ir, H.shape[0] - 1), ip], np.inf)
                hit = ly >= ys
                met = hit.any(0)
                never += int((~met).sum())
                first = hit.argmax(0)
                cols = np.arange(len(rho))
                yf, rf = ys[first, cols], np.hypot(rx, rz)[first, cols]
                on_ped = (rf <= PED_D / 2 + 0.05) & (yf >= st - 0.02) & (yf <= L + 0.02)
                off += int((met & ~(np.abs(yf - L) <= 0.02) & ~on_ped).sum())
                pz = ((L - Y_LIP + qz * sa) / ca) * sa + qz * ca + Z1 - z     # on the land's plane, along y
                ped = min(ped, float(np.hypot(rx[-1], pz[-1]).min() - PED_D / 2))
                dz = np.where(pz > up, pz - up, np.where(pz < 0, pz, 0.0))
                m = LAND_R - LAND_EDGE - np.hypot(rx, dz)
                m = np.where((later >= first[None, :]) & met[None, :], m, 99.0)
                if m.min() < margin:
                    i = np.unravel_index(m.argmin(), m.shape)
                    where = (f'x {x:.1f} z {z:.1f}, {"on axis" if k == 8 else f"off toward {k * 45} deg"},'
                             f' at {tuple(round(float(q), 2) for q in poses[i[0]])}')
                    margin = float(m.min())
    return margin, off, never, where, ped


def yz(m):
    """m seen along x: its outline in (y, z)"""
    return m.transform(np.array([[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]], dtype=float)).project()


def check_module(P, N, K, Dr):
    """the rows for the carrier, end plate A, the springs and the collar. K: stack(P) (with the module's parts)"""
    sl = N['a'] + N['b']
    car, ep = K['carrier'], K['end_plate']
    both = Dr['a'] + Dr['b']
    sp = springs()
    yp = S.PB - PLAY

    # the carrier and end plate in place
    v6, v7 = overlap(P['chassis_b'], P['s3']), overlap(car, K['s3'])
    add(f'carrier / S3: {v7} mm3, the posts\' pegs, as V6 chassis B / S3 ({v6}, +/-0.5)', 0.0 if abs(v7 - v6) <= 0.5 else round(abs(v7 - v6), 2))
    others = (('panel', K['panel']), ('splice plates', K['splice']), ('standoffs', K['standoffs']), ('springs', sp), ('encoder', K['encoder']),
              ('collar', K['collar']), ('sleeve', sl), ('keys', N['keys']), ('doors', both), ('diffuser', K['diffuser']))
    worst = lambda hs: max(hs)[1] if max(hs)[0] > 0 else 'none'
    hits = [(overlap(car, m), n) for n, m in others + (('end plate', ep),)]
    add(f'carrier / {", ".join(n for n, _ in others)}, end plate (touching: {worst(hits)})', max(0.0, max(hits)[0]))
    hits = [(overlap(ep, m), n) for n, m in others]
    add(f'end plate A / {", ".join(n for n, _ in others)} (touching: {worst(hits)})', max(0.0, max(hits)[0]))
    g = car.min_gap(Dr['b'], 5.0)
    add(f'carrier {g:.2f} from door B (2.5 or more: its bands, rim, cleat bosses, lands)', 0.0 if g >= CAR_DOOR_C - 1e-3 else round(CAR_DOOR_C - g, 2))
    x1, z0 = W.PANEL_CX + DR.S3_EDGE, DR.S3_Z0                          # V6's free space behind the S3's board, 12 deep
    yb = DR.PCB_Y0 + 1.6
    zone = box(x1 - 63.5, x1, yb, yb + 12.0, z0, z0 + 44.45)
    extra = round(((car ^ zone) - P['chassis_b']).volume(), 2)
    add(f'carrier within 12 behind the S3\'s board (over its outline): nothing but what V6 chassis B has there (posts, light tube, Boot'
        f' guide, port frame and stop): {extra} mm3 more', extra)
    env = U(cyl_y(x, z, y0 + 0.01, land_y(x, z), CAR_SP_OD + 2 * CAR_SP_C, 64) for x, z, y0 in standoff_places())
    g = (car - box(-300, 300, -50, yp + TAB_T + 0.01, -50, 200)).min_gap(sp, 6.0)
    add(f'carrier {g:.2f} from the side of any spring, behind its seat (3.0 or more)', overlap(car, env) + (0.0 if g >= CAR_SP_C - 1e-3 else 1.0))

    # the tabs
    tc, te = tm(car), tm(ep)
    for side, t, name in (('B', tc, 'carrier tabs'), ('A', te, 'end plate A: tabs')):
        dr = tm(Dr['b' if side == 'B' else 'a'])
        errs, txt = [], []
        for x, z in TAB_XZ:
            if (x > 0) != (side == 'B'):
                continue
            f = 25.0 + ray_or(t, [x + 4.0, 25.0, z], [0, 1, 0])
            b = 40.0 - ray_or(t, [x + 4.0, 40.0, z], [0, -1, 0])
            y0 = [q[2] for q in standoff_places() if abs(q[0] - x) < 0.01 and abs(q[1] - z) < 0.01][0]
            pf = 50.0 + ray_or(dr, [x + 1.0, 50.0, z], [0, 1, 0])
            st = 50.0 + ray_or(dr, [x + 4.0, 50.0, z], [0, 1, 0])
            errs += [abs(f - yp), abs(b - f - TAB_T), abs(y0 - (yp + TAB_T)), abs(pf - (y0 + S.STANDOFF_L + SP_TRAVEL)), abs(st - land_y(x, z))]
            txt.append(f'z {z:.2f}: {b - f:.2f} thick on the panel ({f:.2f}), standoff {y0:.2f} to {y0 + S.STANDOFF_L:.2f}, pedestal {pf:.2f}, land {st:.2f}')
        add(f'{name} {TAB_T} thick under panel {side}\'s standoffs at x {"" if side == "B" else "-"}{abs(TAB_XZ[-1][0])} ({"; ".join(txt)}): those standoffs end'
            f' {TAB_T} further back, their pedestals and lands follow (+/-0.02)', 0.0 if max(errs) <= 0.02 else round(max(errs), 2))

    # sideways
    cb, eb, db = BXL - car.bounding_box()[3], BXL + ep.bounding_box()[0], K['diffuser'].bounding_box()
    df = (BHX - db[3], BHX + db[0])                    # the base's halves in the drawn bore; at V7_BORE_L they follow it (the diffuser rows)
    add(f'sideways, in the bore used ({2 * BXL:g} long): carrier bumper {cb:.3f} and end plate bumper {eb:.3f} from its end walls (0.2 +/-0.02; the bumpers at x'
        f' {car.bounding_box()[3]:.2f} and {ep.bounding_box()[0]:.2f});'
        f' the diffuser\'s flanges {df[0]:.2f} and {df[1]:.2f}', 0.0 if max(abs(cb - BUMP_C), abs(eb - BUMP_C)) <= 0.02 and min(df) > BUMP_C + 0.05 else 1.0)

    # USB-C
    mod = car + ep + K['s3'] + K['panel'] + K['splice'] + K['standoffs']
    states = [(dx, dy) for dx in (-BUMP_C, BUMP_C) for dy in (0.0, SP_TRAVEL)]
    worst = max(overlap((mod + usb_plug()).translate([dx, dy, 0]), sl) for dx, dy in states)
    add(f'module 0.2 left and right, stack pushed back 0 and {SP_TRAVEL}, a seated USB-C plug ({USB_PLUG[0]} x {USB_PLUG[1]}, V6\'s) / sleeve', worst)
    py, pz, fy, fz = DR.PORT_Y, DR.PORT_Z, S.PORT_FRAME[0] / 2, S.PORT_FRAME[1] / 2
    near = car ^ box(BHX - 3.0, BHX, py - 12.0, py + 14.0, pz - 12.0, pz + 12.0)          # the frame and the wall round it
    gx = BXL - (near ^ box(BHX - 3.0, BHX, -50, 200, pz - 7.5, 200)).bounding_box()[3]   # the frame (above the bumper)
    add(f'port frame {gx:.3f} from the end wall\'s inner face, in the bore used (0.6 +/-0.02)', 0.0 if abs(gx - FRAME_C) <= 0.02 else round(abs(gx - FRAME_C), 2))
    opening = yz(slab(usb_void(sl), 0, BHX + 0.01, BHX + 0.06))
    cover = yz(near) + yz(box(BHX - 1.0, BHX, py - fy, py + fy, pz - fz, pz + fz))       # the frame and its window
    left = []
    for dy in (-STACK_TOL, 0.0, SP_TRAVEL):
        u = opening - cover.translate([dy, 0.0])
        left.append(u.offset(-TIP_T / 2, C.JT, 2.0, 16).area())
    add(f'a {TIP_T} plug tip cannot enter between frame and wall: {gx - BUMP_C:.2f} to {gx + BUMP_C:.2f} between them (module 0.2 either way);'
        f' what of the wall\'s opening the frame leaves open, stack {STACK_TOL} forward, nominal and pushed back {SP_TRAVEL}, takes no {TIP_T} tip'
        f' ({max(left):.2f} mm2 left eroded by {TIP_T / 2})', 0.0 if gx + BUMP_C < TIP_T and max(left) < 1e-6 else 1.0)

    # the springs: on their lands as the doors go on (bottom row, then top row), at each stack thickness
    fields = {}
    e, lean, play = sp_wander()
    for top, name in ((False, 'bottom'), (True, 'top')):
        res = [(ds,) + land_test(Dr, ds, fields, top) for ds in (-STACK_TOL, 0.0, STACK_TOL)]
        mg = min(r_[1] for r_ in res)
        off, never = sum(r_[2] for r_ in res), sum(r_[3] for r_ in res)
        pc = min(r_[5] for r_ in res)
        w = min(res, key=lambda r_: r_[1])
        add(f'springs on the {name} row at free length ({SP_FREE:.2f}) on their standoffs (on axis, and {e:.2f} off it leaning {lean:.1f} deg each of 8'
            f' ways: {play:.2f} play round the hex, {SP_SQUARE} deg off square), stack nominal and {STACK_TOL} thinner and thicker, each door brought'
            f' on along HOOK_PATH from {APPROACH:.0f} behind its first pose: every point of each spring\'s end first met by its land\'s face or its'
            f' pedestal\'s top or chamfer ({off} not), and from there to shut (held across by its standoff, the door sliding under it) {LAND_EDGE}'
            f' or more inside the land\'s edge: worst {mg + LAND_EDGE:.2f} (stack {w[0]:+.1f}, {w[4]}); shut, every point on the land round the'
            f' pedestal, its inner edge {pc:.2f} or more outside it; {never} points never met',
            0.0 if mg >= 0 and off == 0 and never == 0 and pc > 0 else 1.0 + round(max(-mg, -pc, 0.0), 2))
    # a spring's wire against its standoff's end, shut: the ring at its worst offset, under the hex's edge, on the land
    rc = S.STANDOFF_AF / math.sqrt(3)
    over = SP_L - S.STANDOFF_L                             # the spring past its standoff's end, shut
    e_shut = play + over * (2 * play / S.STANDOFF_L + math.tan(math.radians(SP_SQUARE)))
    wire = (SP_OD - SP_ID) / 2
    hexa = CrossSection([[(rc * math.cos(k * math.pi / 3), rc * math.sin(k * math.pi / 3)) for k in range(6)]])
    ring = CrossSection.circle(SP_OD / 2, 128) - CrossSection.circle(SP_ID / 2, 128)
    dirs = [math.radians(d_) for d_ in range(0, 360, 5)]
    inplan = max((ring.translate([e_shut * math.cos(d_), e_shut * math.sin(d_)]) ^ hexa).area() for d_ in dirs)
    clear, reach, rest_gap = 99.0, 0.0, 99.0
    for m in K['standoffs'].decompose():
        b = m.bounding_box()
        x, z, end = (b[0] + b[3]) / 2, (b[2] + b[5]) / 2, b[4]
        d = Dr['a' if x < XS else 'b']
        td = tm(d)
        top_ = 50.0 + ray_or(td, [x, 50.0, z], [0, 1, 0])                    # the pedestal's top, from the door
        land = 50.0 + ray_or(td, [x + 4.0, 50.0, z], [0, 1, 0])               # the land, under the wire
        stop = m.translate([0, top_ - end, 0])
        reach = max(reach, overlap(stop, d - pedestals()))
        for k in range(8):
            ox, oz = e_shut * math.cos(k * math.pi / 4), e_shut * math.sin(k * math.pi / 4)
            w = cyl_y(x + ox, z + oz, land - wire, land, SP_OD, 64) - cyl_y(x + ox, z + oz, land - wire - 1, land + 1, SP_ID, 64)
            clear = min(clear, stop.min_gap(w, 2.0))
            for ds in (-STACK_TOL, 0.0, STACK_TOL):
                rest_gap = min(rest_gap, m.translate([0, ds, 0]).min_gap(w, 5.0))
    add(f'a spring\'s wire under its standoff\'s end, shut: the ring at its worst offset ({e_shut:.2f}: {play:.2f} play round the hex and the lean'
        f' over the {over:.2f} past the standoff\'s end) overlaps the hex\'s footprint in plan by up to {inplan:.2f} mm2 (its inner edge'
        f' {rc - (SP_ID / 2 - e_shut):.2f} inside the corners); with that wire ({wire:.2f}) on the land, every standoff (stack {STACK_TOL} thinner,'
        f' nominal, {STACK_TOL} thicker: {rest_gap:.2f} or more above it at rest) pushed back reaches its pedestal\'s top {clear:.2f} clear of the'
        f' wire ({PED_H} - {wire:.2f}, 0.15 or more), touching nothing else ({reach})', 0.0 if clear >= 0.15 - 1e-3 and reach <= 0.01 else 1.0)
    tf, tb = tm(K['panel'] + K['splice'] + car + ep), tm(both)
    ls = []
    for x, z, _ in sprung_places():
        for a in (45.0, 135.0, 225.0, 315.0):
            ox, oz = x + 4.0 * math.cos(math.radians(a)), z + 4.0 * math.sin(math.radians(a))
            ls.append((50.0 + ray_or(tb, [ox, 50.0, oz], [0, 1, 0])) - (50.0 - ray_or(tf, [ox, 50.0, oz], [0, -1, 0])))
    sq = [SP_FREE - q for q in ls]
    ns = len(sprung_places())
    add(f'springs shut: {ns} fitted ({N_SPRINGS}), {min(ls):.2f} to {max(ls):.2f} long (seat on the door to the panel\'s back, a tab or a splice plate),'
        f' squeeze {min(sq):.2f} to {max(sq):.2f} at {SP_FREE:.2f} free ({SP_SQUEEZE:.2f} +/-0.1): {min(sq) * SP_RATE:.2f} to {max(sq) * SP_RATE:.2f} N each at'
        f' {SP_RATE} N/mm, {sum(sq) / 4 * SP_RATE:.1f} N in all', 0.0 if len(ls) == 4 * N_SPRINGS and max(abs(q - SP_SQUEEZE) for q in sq) <= 0.1 else 1.0)
    axes = [((b[0] + b[3]) / 2, (b[2] + b[5]) / 2) for b in (m.bounding_box() for m in springs().decompose())]
    bare = [(x, z) for x, z in (((b[0] + b[3]) / 2, (b[2] + b[5]) / 2) for b in (m.bounding_box() for m in K['standoffs'].decompose()))
            if min(math.hypot(x - a_, z - b_) for a_, b_ in axes) > 0.5]
    pcs = [((b[0] + b[3]) / 2, (b[2] + b[5]) / 2, (b[3] - b[0]) / 2) for b in
           ((K['panel'] ^ box(x0, x1, -50, 200, -50, 200)).bounding_box() for x0, x1 in ((-300, 0), (0, 300)))]   # each panel
    mid = lambda x: any(abs(x - cx_) < hx_ / 3 for cx_, cz_, hx_ in pcs)     # in a panel's middle third
    per = [sum(1 for x, z in bare if abs(x - cx_) < hx_) for cx_, cz_, hx_ in pcs]
    want_bare = 12 - N_SPRINGS
    add(f'springs on the meshes: {len(axes)} springs, {len(bare)} bare standoffs ({", ".join(f"x {x:.1f} z {z:.1f}" for x, z in bare) or "none"}),'
        f' {"all" if all(mid(x) for x, z in bare) else "not all"} in a panel\'s middle third, {per} a panel ({want_bare}: the two mid-panel ones on each)',
        0.0 if len(axes) == N_SPRINGS and len(bare) == want_bare and all(mid(x) for x, z in bare)
        and (want_bare == 0 or per == [2, 2]) else 1.0)
    near = SP_L - SP_TRAVEL                    # notes, not rows: the closest a spring gets (its standoff on the stop), and the push
    print(f'  note springs ({SP_PART}): at the stop {near:.2f} long, {near - SP_SOLID:.2f} above solid ({SP_SOLID}), {(SP_FREE - near) * SP_RATE:.2f} N each')
    for n_ in (8, 12):
        f_ = lambda ds: n_ * (SP_FREE - (SP_L - ds)) * SP_RATE
        print(f'  note push with {n_} springs{" (fitted)" if n_ == N_SPRINGS else ""}: {f_(0.0):.1f} N nominal, {f_(-STACK_TOL):.1f} N on a stack'
              f' {STACK_TOL} thinner, {f_(STACK_TOL):.1f} N on one {STACK_TOL} thicker')
    rest = both + car + ep + K['s3'] + K['encoder'] + K['collar'] + K['panel'] + K['splice'] + K['standoffs'] + sl + K['diffuser']
    add('springs shut / doors (lands), carrier, end plate, S3, encoder, collar, panels, splice plates, standoffs, sleeve, diffuser', overlap(sp, rest))
    fixed = sl + both + K['encoder'] + K['collar'] + N['keys']
    for tag, ds in (('thinner', -STACK_TOL), ('thicker', STACK_TOL)):
        length = SP_L - ds
        q = SP_FREE - length
        worst = 0.0
        for dy in np.linspace(ds, SP_TRAVEL, 5):
            spr = springs(dy=dy)
            for dx in (-BUMP_C, 0.0, BUMP_C):
                worst = max(worst, overlap((mod + usb_plug()).translate([dx, dy, 0]) + spr.translate([dx, 0, 0]), fixed))
        add(f'a stack {STACK_TOL} {tag}: each of the {N_SPRINGS} springs {length:.2f} long shut, squeeze {q:.2f}, {q * SP_RATE:.2f} N ({N_SPRINGS * q * SP_RATE:.1f} N in all);'
            f' the module from there to pushed back to the stop ({ds:+.2f} to +{SP_TRAVEL}), 0.2 either way, plug seated, springs on / sleeve, doors,'
            f' encoder, collar, keys', worst)

    # the module going in (the encoder after it)
    skin = sl ^ rr(BHX + 1.0, BHZ + 1.0, BR + 1.0, -1, D + 1)
    mov = car + ep + K['s3'] + springs(free=True)
    worst = max(overlap(mov.translate([0, q, 0]), skin + K['collar'] + N['keys']) for q in np.arange(1.0, 70.01, 1.0))
    add('carrier, end plate, S3 and springs at free length along the bore with the panels (1 to 70 out of the back) / sleeve, collar, keys', worst)

    # the collar
    cv, cp = K['collar'], K['plain_collar']
    bb = enc_body().bounding_box()
    ax, ay = (bb[0] + bb[3]) / 2, (bb[1] + bb[4]) / 2
    ribs = cv ^ cyl_z(ax, ay, Z_TOP - 1.0, Z_TOP + 3.0, 7.2, 96)
    pieces = ribs.decompose()
    tr = tm(ribs)
    crest = []
    for m in pieces:                                                    # from the bore's axis out through each rib's middle
        b = m.bounding_box()
        ux, uy = (b[0] + b[3]) / 2 - ax, (b[1] + b[4]) / 2 - ay
        u = np.array([ux, uy, 0.0]) / math.hypot(ux, uy)
        crest.append(ray_or(tr, [ax, ay, Z_TOP + W.CO.FL_T - 0.3], u))
    add(f'collar: {len(pieces)} ribs in the bore, each {", ".join(f"{BUSH_D / 2 - c_:.2f}" for c_ in crest)} into the {BUSH_D} bushing (3, 0.1 +/-0.01)',
        0.0 if len(pieces) == 3 and max(abs(BUSH_D / 2 - c_ - COL_RIB_IN) for c_ in crest) <= 0.01 else 1.0)
    body = enc_body_assumed()
    g = cp.min_gap(body ^ box(-300, 300, -50, 200, Z1, Z_TOP + W.CO.DECK_BOT - 0.5), 1.0)   # its sides (its top meets the deck)
    turned = body.translate([-ax, -ay, 0]).rotate([0, 0, 3.0]).translate([ax, ay, 0])
    hit = overlap(turned, cp)
    add(f'collar: pocket {g:.3f} clear of the encoder\'s body taken as {ENC_BODY[0]} x {ENC_BODY[1]} (UNMEASURED: collar.py\'s note; 0.15 +/-0.02);'
        f' that body turned 3 deg meets it ({hit} mm3: it cannot turn); sensor.py\'s 11.8 body in it: {overlap(enc_body(), cp)}',
        0.0 if abs(g - COL_POCKET_C) <= 0.02 and hit > 0.05 and overlap(enc_body(), cp) == 0 else 1.0)
    core = cyl_z(ax, ay, -10, 200, 2 * (W.CO.BUSH_R + 0.1), 96)
    top = box(-300, 300, -50, 200, Z_TOP, 200)
    f6, f7 = ((P['collar'] - core) ^ top).volume(), ((cv - core) ^ top).volume()
    band = box(-300, 300, -50, 200, Z_TOP - 3.0, Z_TOP - 2.0)
    c6, c7 = ((P['collar'] - P['plain_collar']) ^ band).volume(), ((cv - cp) ^ band).volume()
    add(f'collar: flange {f7:.1f} mm3 as collar.py\'s {f6:.1f}; crush ribs {c7:.2f} mm3 a mm as its {c6:.2f}; plug down to {cv.bounding_box()[2]:.2f}'
        f' (the wall\'s inner face {Z1})', 0.0 if abs(f7 - f6) <= 0.05 and abs(c7 - c6) <= 0.01 and Z1 < cv.bounding_box()[2] <= Z1 + 0.11 else 1.0)
    add('encoder in the V7 collar (less its crush ribs) / sleeve, panels', overlap(K['encoder'] + cp, sl + K['panel']))
    o1, o2 = overlap(cv, K['encoder']), overlap(ribs, K['encoder'])
    add(f'collar / encoder: only the bore\'s ribs on the bushing ({o1} mm3, the ribs {o2})', round(abs(o1 - o2), 2))

    # printing
    cl = collar_local().mirror([0, 0, 1])
    for name, m, rot, span, how in (('carrier', car, -90, 15.0, 'back down'), ('end plate A', ep, 90, 8.0, 'front down'),
                                    ('collar', cl, 0, 8.0, 'flange top down')):
        r = m.rotate([rot, 0, 0])
        tp = tm(r.translate([-v for v in r.bounding_box()[:3]]))
        bodies, closed = stl_health(tp)
        bad, br, led = door_print(tp, span)
        long_ = sum(a_ for w, l, a_, h in led if w > LEDGE_OK)
        note = ' (the two tabs: their underside is the standoffs\' clamp face and the springs\' seat: support them, or measure them printed)' if name == 'carrier' else ''
        add(f'{name}: one body ({bodies}), watertight ({closed}); printed {how}, faces past 45 deg facing the bed: {bad:.1f} mm2 but'
            f' {len(br)} bridges (span between supports), widest {max([b[0] for b in br] or [0]):.2f} (up to {span:.0f}){note}; ledges held on one side'
            f' (up to {LEDGE_OK} out): {ledge_text(led)}', float((bodies != 1) + (not closed)) + round(bad + long_, 1))
    return rows


# the print set's parts reused from the V6 base by name (v6p3x2.py's files, unchanged): (its name, V7's)
REUSED = [('p3x2-v6-splice-plates-black', 'splice-plates-black'), ('p3x2-v6-knob-pla', 'knob-pla'),
          ('p3x2-v6-boot-key', 'boot-key'), ('p3x2-v6-cleat-case-black-x2', 'cleat-case-black-x2'),
          ('p3x2-v6-cleat-wall-black', 'cleat-wall-black')]
COUPON_X = 40.0                             # the top-wall coupon: x -COUPON_X to COUPON_X (the seam and its key in the middle)
COUPON_Z = Z1 - 8.0                         # ... down to here (the rim and the groove's lip included)
RIM_COUPON_X, RIM_COUPON_Y = 70.0, 16.0  # the rim-end coupons: half B's outer 70 mm, its front 16, full height (both corners,
                                            # both tapers, the end rim), the deeper rim and V6's
SLICE_X = (-BHX - 1.0, -158.0)              # the door slice: door A's left end, two springs (x -183.25) and a screw (x -170)


def diffusers(out, vb):
    """the diffuser halves at V7_BORE_L into out (p3x2-v7-diffuser-*), and their rows: the same build at the drawn 404 matches
    the V6 base's halves byte for byte (so the settings are PR #619's), and the flange's length is (V7_BORE_L - 0.6) / 2"""
    tmp = tempfile.mkdtemp(prefix='v7-diffuser-')
    try:
        env = base_env()
        env['CASE_WALL'] = '5'
        for d, L in (('bore', V7_BORE_L), ('drawn', 2 * BHX)):
            r = subprocess.run([sys.executable, os.path.abspath(__file__), '--diffuser', os.path.join(tmp, d), str(L)], env=env, cwd=HERE,
                               capture_output=True, text=True)
            if r.returncode:
                sys.exit('the diffuser stage failed:\n' + (r.stdout + r.stderr)[-3000:])
        names = [f'p3x2-v6-diffuser-{s_}-{c}.stl' for s_ in 'AB' for c in ('white', 'black')]
        same = sum(open(os.path.join(tmp, 'drawn', n), 'rb').read() == open(os.path.join(vb, n), 'rb').read() for n in names)
        add(f'diffuser halves built here at the drawn bore ({2 * BHX:.0f}) / v6p3x2.py\'s (PR #619\'s): {same} of 4 files byte for byte', float(4 - same))
        info = json.load(open(os.path.join(tmp, 'bore', 'diffuser.json')))
        for s_ in 'AB':
            ts = [trimesh.load(os.path.join(tmp, 'bore', f'p3x2-v6-diffuser-{s_}-{c}.stl')) for c in ('white', 'black')]
            lx = max(t.bounds[1][0] for t in ts) - min(t.bounds[0][0] for t in ts)
            want = (V7_BORE_L - 0.6) / 2 * info['scale']
            add(f'diffuser half {s_}: {lx:.3f} long as built, seam face to flange end ((V7_BORE_L {V7_BORE_L:g} - 0.6) / 2 = {info["fl_hx"]:.2f},'
                f' x {info["scale"]:.5f} for shrink: {want:.3f})', round(abs(lx - want), 3))
            for c in ('white', 'black'):
                shutil.copyfile(os.path.join(tmp, 'bore', f'p3x2-v6-diffuser-{s_}-{c}.stl'), os.path.join(out, f'p3x2-v7-diffuser-{s_}-{c}.stl'))
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def coupons(P, N, Dr):
    """{name: (manifold in the case frame, how it prints)}: the top-wall coupon (both halves' top wall, COUPON_X either side of
    the seam: the groove, the key's rebate, the rim; printed back down as the sleeve, with a top key cut to its length) and the
    door slice (door A's left end: the tongue, the rim, two lands and pedestals, a block and its insert; outer face down)"""
    k = keys(P)['top']
    reg = lambda x0, x1: box(x0, x1, -50, 200, COUPON_Z, 200)
    end = box(BHX + 5.0 - RIM_COUPON_X, 300, -50, RIM_COUPON_Y, -50, 200)      # half B's outer end, its front RIM_COUPON_Y
    stock = sleeve(P, rim=False)['b']
    return {'top-wall-A-walnut': (big(N['a'] ^ reg(-COUPON_X, 0.0)), 'back'), 'top-wall-B-walnut': (big(N['b'] ^ reg(0.0, COUPON_X)), 'back'),
            'top-key-pla': (k ^ box(-COUPON_X + 12.0, COUPON_X - 12.0, -50, 200, -50, 200), 'flat'),
            'door-slice-black': (Dr['a'] ^ box(SLICE_X[0], SLICE_X[1], -50, 200, -50, 200), 'outer'),
            'rim-end-walnut': (big(N['b'] ^ end), 'back'), 'rim-end-stock-walnut': (big(stock ^ end), 'back')}


if __name__ == '__main__':
    out = [a for a in sys.argv[1:] if not a.startswith('--')][0]
    fr = os.path.join(out, 'frames')
    os.makedirs(fr, exist_ok=True)
    vb = base_dir()
    try:
        P = base(vb)
        N = sleeve(P)
        K = stack(P)
        check(P, N, K)
        Dr = doors(P)
        check_doors(P, N, K, Dr)
        k = keys(P)
        for m, n in ((N['a'], 'sleeve-A'), (N['b'], 'sleeve-B'), (k['top'], 'seam-key-top'), (k['bottom'], 'seam-key-bottom')):
            tm(m).export(os.path.join(fr, f'{n}.stl'))                          # in the case frame
        for m, n in ((N['a'], 'A'), (N['b'], 'B')):                             # back down, at the origin
            t = print_mesh(m); t.export(os.path.join(out, f'p3x2-v7-sleeve-{n}-walnut.stl'))
            print(f'p3x2-v7-sleeve-{n}-walnut', np.round(t.extents, 1).tolist(), 'watertight', t.is_watertight, f'{t.volume / 1000:.1f} cm3')
        for n in ('top', 'bottom'):                                             # flat, as V6's
            t = tm(k[n]); t.apply_translation(-t.bounds[0]); t.export(os.path.join(out, f'p3x2-v7-seam-key-{n}-pla.stl'))
            print(f'p3x2-v7-seam-key-{n}', np.round(t.extents, 2).tolist())
        win = b_window()
        for m, n in ((Dr['a'], 'door-A'), (Dr['b'], 'door-B'), (win, 'door-B-window'), (under(P), 'screws-under')):
            tm(m).export(os.path.join(fr, f'{n}.stl'))
        for m, n, extra in ((Dr['a'], 'A', None), (Dr['b'], 'B', win)):        # outer face down, at the origin (B's window with it)
            r = m.rotate([-90, 0, 0])
            off = [-v for v in r.bounding_box()[:3]]
            t = tm(r.translate(off)); t.export(os.path.join(out, f'p3x2-v7-door-{n}-black.stl'))
            print(f'p3x2-v7-door-{n}-black', np.round(t.extents, 1).tolist(), 'watertight', t.is_watertight, f'{t.volume / 1000:.1f} cm3')
            if extra is not None:
                tm(extra.rotate([-90, 0, 0]).translate(off)).export(os.path.join(out, f'p3x2-v7-door-{n}-window-translucent.stl'))
        check_module(P, N, K, Dr)
        for m, n in ((K['carrier'], 's3-carrier'), (K['end_plate'], 'end-plate-A'), (K['collar'], 'encoder-collar'),
                     (springs(), 'springs'), (springs(free=True), 'springs-free')):
            tm(m).export(os.path.join(fr, f'{n}.stl'))
        cl = collar_local().mirror([0, 0, 1])                                   # flange top down, as collar.py's
        for m, n in ((K['carrier'].rotate([-90, 0, 0]), 's3-carrier-black'), (K['end_plate'].rotate([90, 0, 0]), 'end-plate-A-black'), (cl, 'encoder-collar-pla')):
            t = tm(m.translate([-v for v in m.bounding_box()[:3]])); t.export(os.path.join(out, f'p3x2-v7-{n}.stl'))
            print(f'p3x2-v7-{n}', np.round(t.extents, 1).tolist(), 'watertight', t.is_watertight, f'{t.volume / 1000:.2f} cm3')
        # the diffuser halves (PR #619's, flanges for V7_BORE_L) and the parts reused from V6 by name
        diffusers(out, vb)
        for a, b in REUSED:
            shutil.copyfile(os.path.join(vb, a + '.stl'), os.path.join(out, f'p3x2-v7-{b}.stl'))
        print('reused from the V6 base:', ', '.join(f'p3x2-v7-{b}' for _, b in REUSED))
        # the coupons: print these first
        os.makedirs(os.path.join(out, 'coupons'), exist_ok=True)
        for n, (m, how) in coupons(P, N, Dr).items():
            r = {'back': m.rotate([-90, 0, 0]), 'outer': m.rotate([-90, 0, 0]), 'flat': m}[how]
            t = tm(r.translate([-v for v in r.bounding_box()[:3]]))
            t.export(os.path.join(out, 'coupons', f'coupon-p3x2-v7-{n}.stl'))
            bodies, closed = stl_health(t)
            add(f'coupon {n}: one body ({bodies}), watertight ({closed}), {np.round(t.extents, 1).tolist()}', float((bodies != 1) + (not closed)))
    finally:
        if not os.environ.get('V7_BASE'):
            shutil.rmtree(vb, ignore_errors=True)
    sys.exit(finish(rows))
