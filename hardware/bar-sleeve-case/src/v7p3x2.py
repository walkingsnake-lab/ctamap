"""V7 for the 128 x 32 P3 bar (two P3 panels, 384 x 96): the case with no chassis. Units mm. Nothing here is printed.

    python3 v7p3x2.py <out>      # builds V6's 128 (5 mm wall, 3.2 sheet) into <out>/v6base, then V7's parts and checks

What it is (design: the V7 Case Design doc, draft 4): the 5 mm PLA Matte sleeve of the 128 P3 V6 is the structure, and its
own 45 deg rim is the front stop. The stack (acrylic, diffuser halves, the spliced panel pair) floats: it sits PLAY
forward of its V6 place, against the rim. Two PETG doors close the back, hooked into an undercut groove inside the top
wall and screwed from below, and push the stack forward through twelve springs over the standoffs. The S3 rides on a
carrier on panel B. The sleeve differs from V6's: a plain bore to the back edge with a 0.6 lead-in, the groove (its lip
blunt: LIP_FLAT upright at the tip, then 45 deg, then upright GR_RELIEF behind the doors' outer face), six countersinks in one
line, the USB-C opening a slot, no sensor pinhole, a shorter top seam key.
The doors (doors()): a 2.5 plate, outer face at Y_OUT, printed outer face down; the tongue's rear in that plane; a rim; a
pad per standoff (pad_y); V6's louver bands and slots, cleat bosses, and on door B its status window and Boot funnel;
blocks with inserts for the six screws from below (under()), their underside on the hinge arc. A 45 deg scarf joins
them (B on first, A over it). HOOK_PATH is the checked way on.
Checks: one row per fit (ok / FAIL), then PASS or FAIL; the exit code is 1 on FAIL. Not printed, not measured.
"""
import json, math, os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
BASE_ENV = {'V6P3X2_WALL': '5.0', 'TINT_T': '3.2'}          # the V6 base V7 is drawn from: the 5 mm wall, a 3.2 mm sheet
_ENV0 = dict(os.environ)                                    # before v6p3x2 sets its own (PANEL, CASE_WALL, ...)
os.environ.update(BASE_ENV)
_argv = sys.argv
sys.argv = ['v6p3x2', '--chassis']                         # v6p3x2's chassis stage: builds parts from a base's frames
import numpy as np
import trimesh
from manifold3d import Manifold, Mesh, CrossSection
import v6p3x2 as W
sys.argv = _argv

S, C = W.S, W.S.C
box, ADD = W.box, W.ADD
U = lambda parts: Manifold.batch_boolean(list(parts), ADD)

# the case frame: x right seen from the front, y back from the front edge, z up (the sleeve's frames sit W.THICK lower
# than its real outside: z -1 to 114.3)
ZC = W.ZC                                   # 56.65
BHX, BHZ, BR = 202.0, C.BORE_HZ, C.BORE_R   # the bore: x +/-202, z 4.0 to 109.3, corner radius 11.5
Z0, Z1 = ZC - BHZ, ZC + BHZ                 # the bore's floor and roof
D = 72.3                                    # the sleeve's back edge
Z_TOP = Z1 + 5.0                            # the top wall's outer face (5 mm wall)

PLAY = 0.25                                 # V6's room behind the acrylic: in V7 the stack (diffusers, panels, splice plates,
                                            # standoffs) sits this far forward, pressed against the sheet
# the doors (Task 2)
Y_LIP = 67.3                                # the lip's tip: the groove mouth's rear edge, and the doors' hinge line (with Z1)
Y_OUT = 68.1                                # the doors' outer face, in the plane of the tongue's rearmost face, so a door prints
                                            # outer face down (controller ruling, Task 2: was 67.3 with the tongue 1.2 behind it)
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
LIP_FLAT = 0.5                              # the rear face: straight up this far at Y_LIP (a blunt lip tip), then 45 deg up and
                                            # back to Y_OUT (0.8), then back GR_RELIEF and straight up to the roof (0.7)
GR_RELIEF = 0.2                             # the groove's upper upright stands this far behind the doors' outer face, so the
                                            # tongue's 0.4 upright is clear and the hook bears on the 45 deg faces only: they
                                            # draw the top wall down onto the door (controller ruling)
GR_X = 189.0                                # along x +/-GR_X
TONGUE = 1.7                                # a door's tongue: this far up into the groove; its rear face follows the lip's
LIP_TIP, LIP_ROOT, GR_WALL = 5.0, 4.0, 3.0  # the lip behind the groove at its tip and root; the wall left over the groove
# the tongue's clearances, a PETG tongue in a PLA groove: it bears on the lip's 45 deg face only (as drawn: the springs
# hold it there); everywhere else it stands clear (GR_RELIEF behind its upright in the outer face's plane)
TG_FLAT_C = 0.2                             # forward of the lip's upright tip (so the 45 deg faces bear, not the tip's corner)
TG_FRONT_C = 0.5                            # behind the groove's front face (along y), at the tongue's top
TG_END_C = 0.5                              # short of the groove's ends (x)
                                            # and GR_DEPTH - TONGUE = 0.3 under the groove's roof
# the screws from below: M3 x 10 flat heads into inserts in the doors' blocks
UNDER_X = (-170.0, -85.0, -12.0, 12.0, 85.0, 170.0)    # door A takes -170, -85, -12, 12; door B 85, 170
UNDER_Y = 62.5
INSERT_D, INSERT_DEPTH = 4.0, 5.0           # the inserts' pockets (M3 x D5 x L4, as v6.py)
# springs: one over each of the twelve M3 x 30 standoffs (5.5 across flats, V6's, no washers)
SP_OD, SP_ID = 8.63, 7.37                   # stand-in geometry
SP_TRAVEL = 1.75                            # spring travel to the stop
SP_SQUEEZE, SP_RATE = 4.75, 0.25            # nominal squeeze, N/mm
# sideways and USB-C
BUMP_C = 0.2                                # the bumpers on the carrier (right) and end plate A (left) to the bore's end wall
FRAME_C = 0.6                               # the carrier's frame round the port to the end wall's inner face
USB_BACK = 1.7                              # the USB-C opening's back edge moves this far back: a slot (the S3 keeps V6's place)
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


def load(path):
    t = trimesh.load(path)
    return Manifold(Mesh(vert_properties=np.asarray(t.vertices, np.float32), tri_verts=np.asarray(t.faces, np.uint32)))


def big(m):
    return max(m.decompose(), key=lambda q: q.volume())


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
def base(out):
    """V6's 128 P3 parts (v6p3x2.build) from <out>/v6base, built there first with BASE_ENV unless already built with it;
    plus 'sleeve' and 'chassis' (A + B) and 'sheet' (the acrylic, in V6's place: against the rim's seat)"""
    vb = os.path.join(out, 'v6base')
    fr = os.path.join(vb, 'frames')
    stamp = os.path.join(vb, 'v7-base.json')
    have = os.path.exists(stamp) and json.load(open(stamp)) == BASE_ENV and os.path.exists(os.path.join(fr, 'skin.json'))
    if not have:
        env = dict(_ENV0)
        for k in ('PANEL', 'CASE_WALL', 'KNOB_X', 'V6P3_KNOB_X'):
            env.pop(k, None)
        env.update(BASE_ENV)
        r = subprocess.run([sys.executable, os.path.join(HERE, 'v6p3x2.py'), vb], env=env, cwd=HERE, capture_output=True, text=True)
        open(os.path.join(out, 'v6base.log'), 'w').write(r.stdout + r.stderr)
        if r.returncode:
            sys.exit(f'v6p3x2.py failed (exit {r.returncode}): see {out}/v6base.log')
        json.dump(BASE_ENV, open(stamp, 'w'))
    P = W.build(fr)
    P['sleeve'] = P['sleeve_a'] + P['sleeve_b']
    P['chassis'] = P['chassis_a'] + P['chassis_b']
    P['sheet'] = rr(BHX - C.TINT_C, BHZ - C.TINT_C, BR - C.TINT_C, C.Y_SEAT, C.Y_SEAT + C.TINT_T)
    return P


# ---------------------------------------------------------------------------------------------------------- the stack
TAB_T = 1.6                                 # a printed tab clamped under a standoff (Task 3: the S3 carrier's, end plate A's)
TABBED = set()                              # (x, z), case frame, rounded to 0.01: the standoffs with a TAB_T tab under them, so
                                            # TAB_T further back (Task 3 fills it: x +/-183.25); the stack and the pads follow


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
    splice plates and standoffs PLAY forward of V6's, onto it; the encoder and collar hung from the top wall and the S3,
    all as V6; the V7 keys"""
    fwd = lambda m: m.translate([0, -PLAY, 0])
    k = keys(P)
    return dict(sheet=P['sheet'], diffuser=fwd(P['diffuser']), panel=fwd(P['panel']), splice=fwd(P['splice']),
                standoffs=standoffs(), encoder=P['encoder'], collar=P['collar'], s3=P['s3'], keys=k['top'] + k['bottom'])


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


def sleeve(P):
    """V6's sleeve halves made V7's: the rear rebate and the top key's spare rebate filled, the four countersinks filled and
    six cut (V6's -142 one, a slot along x, moved), the sensor pinhole filled; then the groove, the lead-in and the USB-C
    slot cut. Fills are put on each half up to its seam face as V6 shapes it (SEAM_HOLLOW, SEAM_LAND); returns
    {'a', 'b', 'keys'}"""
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
    usb = through(slot(usb_void(sl), USB_BACK), BHX + 0.01, BHX + 5.0, 0)
    cuts = groove() + lead_in() + holes + usb
    out = {}
    for n, h, sx in (('a', sa, -1), ('b', sb, 1)):                    # each half's fills, kept off its seam face as V6's:
        x0, x1 = sorted((sx * (SEAM_HOLLOW + 0.02), sx * 300))           # hollow (0.02 more, off V6's 0.1 steps), but for the
        lx0, lx1 = sorted((0.0, sx * (SEAM_HOLLOW + 0.03)))              # land along the back edge, which stops short of V6's
        land = box(lx0, lx1, D - SEAM_LAND + 0.03, D - SEAM_V - 0.05, -50, 200)   # V-groove there (0.03 off V6 land's edge)
        f = (fills ^ box(x0, x1, -50, 200, -50, 200)) + (fills ^ land)
        out[n] = big((h + f) - cuts)
    k = keys(P)
    out['keys'] = k['top'] + k['bottom']
    return out


# ---------------------------------------------------------------------------------------------------------- the doors
DR = W.DR
BAND_Y = Y_OUT - DR.LV_DEPTH                # the louver bands' inner face (V6's 5 mm bands, on the door's back face)
PAD_D, PAD_CH = 6.0, 0.6                    # a spring's pad: inside its SP_ID bore, a 45 deg chamfer leading the spring on
WELL_D, WELL_CH = SP_OD + 1.0, 1.0          # where a band or block stands round a spring: a well to the plate, its mouth chamfered
BLK_HX, BLK_REACH, BLK_TOP = 5.5, 5.0, 14.0  # the blocks for the screws from below: half width, reach in front of the screw's
                                            # axis, top
ARC_R = Z1 - Z0                             # the blocks' underside: the arc a door's foot sweeps about the hinge line, so the
                                            # swing clears the floor; shut it is 0.01 off the floor at the plate, ~0.1 at the screw,
                                            # which draws it down that far (controller ruling: a flat foot dips 0.1 to 0.5 into the
                                            # floor through the swing)
SCREW_TIP = 10.0                            # an M3 x 10 from below, seated: its tip's z
RELIEF_D, RELIEF_TOP = 3.4, 11.5            # past the insert, room for the screw's tip
# the way a door goes on: (degrees open, mm back, mm up), checked pose by pose against everything already in
HOOK_PATH = [(16, -2.0, -2.6), (16, -1.5, -1.5), (16, -1.0, -1.0), (13, -0.7, -0.7), (11, -0.4, -0.4), (10, -0.2, -0.2),
             (10, 0, 0), (8, 0, 0), (6, 0, 0), (4, 0, 0), (3, 0, 0), (2, 0, 0), (1, 0, 0), (0, 0, 0)]
LOWERED = (4, 0.4)                          # a hooked door at this angle, lowered this far: it must collide


def pad_y(x, z):
    """the y of the pad's face behind the standoff at (x, z): the standoff's end + SP_TRAVEL"""
    for x_, z_, y0 in standoff_places():
        if abs(x_ - x) < 0.01 and abs(z_ - z) < 0.01:
            return y0 + S.STANDOFF_L + SP_TRAVEL
    raise KeyError((x, z))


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
    part 'front' (in front of the plate: bands, rims, bosses, pads): A up to the scarf's inner edge, B from XS + LAP_C / 2.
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
    zb = Z1 - DOOR_C - 0.3
    yc = Y_LIP - TG_FLAT_C
    yft = GR_Y0 + TG_FRONT_C + TONGUE
    pts = [(Y_IN, zb), (yc, zb), (yc, Z1 + LIP_FLAT - TG_FLAT_C), (Y_OUT, Z1 + LIP_FLAT + Y_OUT - Y_LIP), (Y_OUT, Z1 + TONGUE),
           (yft, Z1 + TONGUE), (Y_IN, Z1 + Y_IN - GR_Y0 - TG_FRONT_C)]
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


def wells():
    """round each standoff, in front of the plate: room for its spring (WELL_D), the mouth chamfered at the bands' face"""
    out = []
    r = WELL_D / 2
    for x, z, _ in standoff_places():
        out.append(cyl_y(x, z, 30.0, Y_IN + 0.02, WELL_D, 64))
        out.append(Manifold.cylinder(WELL_CH + 0.02, r + WELL_CH + 0.02, r, 64).rotate([-90, 0, 0]).translate([x, BAND_Y - 0.02, z]))
    return U(out)


def pads():
    """a pad behind each standoff: PAD_D across, its face at pad_y, a PAD_CH x 45 deg chamfer round it"""
    out = []
    r = PAD_D / 2
    for x, z, _ in standoff_places():
        y = pad_y(x, z)
        out.append(cyl_y(x, z, y + PAD_CH, Y_IN + 0.01, PAD_D, 64))
        out.append(Manifold.cylinder(PAD_CH + 0.01, r - PAD_CH, r, 64).rotate([-90, 0, 0]).translate([x, y, z]))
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


def doors(P, K=None):
    """{'a', 'b'}: the two doors, shut (K, the stack, is not needed: the pads follow standoff_places())"""
    plate = rr(BHX - DOOR_C, BHZ - DOOR_C, BR - DOOR_C, Y_IN, Y_OUT)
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
        front = ((front_all ^ region(n, 'front')) + rim[n] + U(blocks[n])) - wells()
        d = ((back ^ region(n)) + front + (pads() ^ region(n, 'front'))) - U(cuts)
        if n == 'b':
            d = d - hb['window'] - hb['boot']
        out[n] = big(d)
    return out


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
        overlap(sl, inside + K['s3'] + K['encoder'] + P['plain_collar'] + K['keys']))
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
    err = max(abs(wall - GR_WALL), abs(root - LIP_ROOT), abs(tip - LIP_TIP), abs(flat - LIP_FLAT), upright,
              abs(rear(zs + 0.05) - Y_OUT - GR_RELIEF))
    add(f'wall left over the groove {wall:.2f}, lip root {root:.2f}, lip tip {tip:.2f}, upright flat at the tip {flat:.2f},'
        f' upright above the 45 deg from y {rear(zs + 0.05):.2f}, {rear(zs + 0.05) - Y_OUT:.2f} behind the doors\' outer face'
        f' (3.0, 4.0, 5.0, 0.5, relief {GR_RELIEF} +/-0.05; controller rulings)', 0.0 if err <= 0.05 else round(err, 2))

    old = old_screws(P)
    screws = under(P)
    hole = csk_void(P['sleeve'] + rr(BHX + 2.6, BHZ + 2.6, BR + 2.6, 66.5, D) - rr(BHX, BHZ, BR, 60, D + 1), -142.0)
    present = sum(overlap(hole.translate([x_ + 142.0, 0, 0]), sl) for x_ in UNDER_X)
    gone = sum(round(csk_void(P['sleeve'], screw_x(m)).volume() - overlap(csk_void(P['sleeve'], screw_x(m)), sl), 2) for m in old)
    add('six countersinks: an M3 x 10 flat head in each, no overlap with the sleeve (screws / sleeve + V6 hole shape / sleeve at each);'
        ' the four V6 countersinks gone (what is left of their voids)', round(overlap(screws, sl) + present + gone, 2))

    t6 = tm(P['sleeve'])
    ub = lambda tt: 44.0 + ray(tt, [BHX + 2.5, 44.0, 43.3], [0, 1, 0])
    b6, b7 = ub(t6), ub(t)
    err = abs(b7 - b6 - USB_BACK)
    add(f'USB-C opening: back edge 1.7 further back than V6\'s ({b6:.2f} to {b7:.2f}, mid-wall)', 0.0 if err <= 0.01 else round(err, 2))

    sx, sy = SENSOR_XY
    add('no sensor pinhole (the top wall solid at V6\'s)', round((box(sx - 2, sx + 2, sy - 2, sy + 2, Z1 + 0.01, Z_TOP - 0.01) - sl).volume(), 2))

    t6a = tm(P['sleeve_a'])
    per6 = down_area(t6a) - down_area(t6a, [csk_window(-142.0)])          # V6's countersink at x -142, the shape moved
    for n, h6 in (('a', P['sleeve_a']), ('b', P['sleeve_b'])):
        tt, t6h = tm(N[n]), tm(h6)
        bodies, closed = stl_health(print_mesh(N[n]))
        a7 = down_area(tt, [csk_window(x_) for x_ in UNDER_X])
        a6 = down_area(t6h, [csk_window(screw_x(m)) for m in old])
        per7 = [down_area(tt) - down_area(tt, [csk_window(x_)]) for x_ in UNDER_X if (x_ < 0) == (n == 'a')]
        bad = (bodies != 1) + (not closed) + (a7 > a6 + 1.0) + sum(abs(p - per6) > 1.0 for p in per7)
        add(f'sleeve half {n.upper()}, back down as written: one body ({bodies}), watertight ({closed}); faces past 45 deg facing the bed, back down:'
            f' {a7:.1f} mm2 against V6\'s {a6:.1f} outside the countersinks, each countersink {", ".join(f"{p:.1f}" for p in per7)}'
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
    return rows


def ray_or(t, origin, direction, miss=99.0):
    """ray(), or miss when nothing is hit (a row then fails instead of stopping the run)"""
    try:
        return ray(t, origin, direction)
    except ValueError:
        return miss


def door_print(t):
    """faces past 45 deg facing the bed, printed outer face down (t: print_mesh of a door), off the bed, in connected
    patches: (area of those that are not bridges, [(span, area)] of the bridges: flat patches under 8 mm across)"""
    n, c = t.face_normals, t.triangles_center
    sel = np.where((n[:, 2] < -(math.sqrt(0.5) + 0.002)) & (t.vertices[t.faces][:, :, 2].min(axis=1) > 1e-3))[0]
    if not len(sel):
        return 0.0, []
    adj = t.face_adjacency
    keep = np.isin(adj, sel).all(axis=1)
    groups = trimesh.graph.connected_components(adj[keep], nodes=sel)
    bad, bridges = 0.0, []
    for g in groups:
        g = np.asarray(g)
        v = t.vertices[t.faces[g]].reshape(-1, 3)
        span = min(np.ptp(v[:, 0]), np.ptp(v[:, 1]))
        area = float(t.area_faces[g].sum())
        if (n[g, 2] < -0.999).all() and span < 8.0:
            bridges.append((round(float(span), 2), round(area, 1)))
        else:
            bad += area
    return bad, bridges


def check_doors(P, N, K, Dr):
    """the rows for the doors. Dr: doors(P, K)"""
    sl = N['a'] + N['b']
    da, db = Dr['a'], Dr['b']
    both = da + db
    scr = under(P)
    stk = K['sheet'] + K['diffuser'] + K['panel'] + K['splice'] + K['standoffs'] + K['s3']
    for name, m in (('sleeve', sl), ('keys', N['keys']), ('stack (sheet, diffusers, panels, splice plates, standoffs, S3)', stk),
                    ('encoder', K['encoder']), ('collar', K['collar']), ('the six screws from below', scr), ('each other', None)):
        add(f'doors shut / {name}', overlap(da, db) if m is None else overlap(both, m))

    # going on: door B first (A absent), then door A (B shut), pose by pose
    fixed = sl + N['keys'] + stk + K['encoder'] + K['collar']
    pose = lambda m, deg, dy, dz: swing(m, deg).translate([0, dy, dz])
    for n, d, fx in (('B', db, fixed), ('A', da, fixed + db)):
        worst = max(overlap(pose(d, *p), fx) for p in HOOK_PATH)
        add(f'door {n}: every pose of HOOK_PATH ({len(HOOK_PATH)}: in at {HOOK_PATH[0][0]} deg, {-HOOK_PATH[0][1]} forward, {-HOOK_PATH[0][2]}'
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

    # printing
    for n, d in (('A', da), ('B', db)):
        tp = print_mesh(d)
        bodies, closed = stl_health(tp)
        bed = float(tp.area_faces[(tp.face_normals[:, 2] < -0.999) & (tp.vertices[tp.faces][:, :, 2].max(axis=1) < 1e-3)].sum())
        top_y = d.bounding_box()[4]
        bad, br = door_print(tp)
        add(f'door {n}: one body ({bodies}), watertight ({closed}); outer face flat on the bed (back face at y {top_y:.2f}, {bed / 100:.0f} cm2'
            f' on the bed); faces past 45 deg facing the bed, outer face down: {bad:.1f} mm2 but {len(br)} bridges, widest {max([b[0] for b in br] or [0]):.2f}',
            float((bodies != 1) + (not closed) + (abs(top_y - Y_OUT) > 1e-3)) + round(bad, 1))

    hits = sum((da ^ box(x - 4, x + 4, UNDER_Y - 4, UNDER_Y + 2, Z0, Z0 + 8)).volume() < 100 or overlap(db, box(x - 4, x + 4, UNDER_Y - 4, UNDER_Y + 2, Z0, Z0 + 8)) > 0
               for x in (-12.0, 12.0))
    add('door A is screwed on both sides of the sleeve\'s seam (its blocks at x -12 and +12)', float(hits))

    gaps = [2.0 - ray_or(t, [-12.0 + RELIEF_D, y, Z0 + 2.0], [0, 0, -1]) for y in (Y_IN - 0.05, UNDER_Y, UNDER_Y - BLK_REACH + 0.05)]
    swept = max(overlap(pose(d, a_, 0, 0), sl ^ box(-300, 300, 0, D, -5, Z0)) for d in (da, db) for a_ in [0.5 * i for i in range(1, 21)])
    add(f'blocks: underside on the hinge arc, off the floor {gaps[0]:.2f} at the plate, {gaps[1]:.2f} under the screw (it draws that down),'
        f' {gaps[2]:.2f} at the front; swung 0.5 to 10 deg / floor: {swept}', 0.0 if gaps[1] <= 0.15 and min(gaps) >= -1e-3 and swept == 0 else 1.0)

    # the stack pushed back
    pl = standoff_places()
    hp = min(Y_IN - pad_y(x, z) for x, z, _ in pl)
    add(f'pads: {len(pl)}, {PAD_D} across with a {PAD_CH} x 45 chamfer, the lowest {hp:.2f} tall (0.5 or more: no rings needed)', 0.0 if hp >= 0.5 else 1.0)
    back = lambda m, dy: m.translate([0, dy, 0])
    gaps = []
    for x, z, y0 in pl:
        e = y0 + S.STANDOFF_L + SP_TRAVEL
        gaps.append(ray_or(t, [x, e - 0.5, z], [0, 1, 0]) - 0.5)
    rest = K['sheet'] + K['diffuser'] + K['panel'] + K['splice'] + K['s3']
    other = overlap(back(rest, SP_TRAVEL), both) + overlap(back(rest + K['standoffs'], SP_TRAVEL), K['encoder'])
    so = overlap(back(K['standoffs'], SP_TRAVEL), both)
    add(f'stack pushed back by SP_TRAVEL {SP_TRAVEL}: every standoff end on its pad (gaps {min(gaps):.3f} to {max(gaps):.3f}, 0 +/-0.05;'
        f' standoffs / doors {so}); sheet, diffusers, panels, splice plates, S3 / doors and all / encoder: {other}',
        0.0 if max(abs(g) for g in gaps) <= 0.05 and so <= 0.05 and other == 0 else 1.0)
    pads_ = pads()
    thick = 1.3
    so2 = overlap(back(K['standoffs'], SP_TRAVEL), both - pads_)
    other2 = overlap(back(rest - K['sheet'], SP_TRAVEL) + back(K['sheet'], SP_TRAVEL - thick), both) \
        + overlap(back(rest - K['sheet'] + K['standoffs'], SP_TRAVEL) + back(K['sheet'], SP_TRAVEL - thick), K['encoder'])
    add(f'with a stack {thick} thicker the standoff ends start {SP_TRAVEL - thick:.2f} from their pads; pushed back until they land, nothing'
        f' else touches the doors or the encoder (standoffs / doors less their pads {so2}, the rest {other2})', so2 + other2)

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


if __name__ == '__main__':
    out = [a for a in sys.argv[1:] if not a.startswith('--')][0]
    fr = os.path.join(out, 'frames')
    os.makedirs(fr, exist_ok=True)
    P = base(out)
    N = sleeve(P)
    K = stack(P)
    check(P, N, K)
    Dr = doors(P, K)
    check_doors(P, N, K, Dr)
    k = keys(P)
    for m, n in ((N['a'], 'sleeve-A'), (N['b'], 'sleeve-B'), (k['top'], 'seam-key-top'), (k['bottom'], 'seam-key-bottom')):
        tm(m).export(os.path.join(fr, f'{n}.stl'))                          # in the case frame
    for m, n in ((N['a'], 'A'), (N['b'], 'B')):                             # back down, at the origin
        t = print_mesh(m); t.export(os.path.join(out, f'p3x2-v7-sleeve-{n}.stl'))
        print(f'p3x2-v7-sleeve-{n}', np.round(t.extents, 1).tolist(), 'watertight', t.is_watertight, f'{t.volume / 1000:.1f} cm3')
    for n in ('top', 'bottom'):                                             # flat, as V6's
        t = tm(k[n]); t.apply_translation(-t.bounds[0]); t.export(os.path.join(out, f'p3x2-v7-seam-key-{n}.stl'))
        print(f'p3x2-v7-seam-key-{n}', np.round(t.extents, 2).tolist())
    win = b_window()
    for m, n in ((Dr['a'], 'door-A'), (Dr['b'], 'door-B'), (win, 'door-B-window'), (under(P), 'screws-under')):
        tm(m).export(os.path.join(fr, f'{n}.stl'))
    for m, n, extra in ((Dr['a'], 'A', None), (Dr['b'], 'B', win)):        # outer face down, at the origin (B's window with it)
        r = m.rotate([-90, 0, 0])
        off = [-v for v in r.bounding_box()[:3]]
        t = tm(r.translate(off)); t.export(os.path.join(out, f'p3x2-v7-door-{n}.stl'))
        print(f'p3x2-v7-door-{n}', np.round(t.extents, 1).tolist(), 'watertight', t.is_watertight, f'{t.volume / 1000:.1f} cm3')
        if extra is not None:
            tm(extra.rotate([-90, 0, 0]).translate(off)).export(os.path.join(out, f'p3x2-v7-door-{n}-window.stl'))
    sys.exit(finish(rows))
