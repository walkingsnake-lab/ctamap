"""V7 for the 128 x 32 P3 bar (two P3 panels, 384 x 96): the case with no chassis. Units mm. Nothing here is printed.

    python3 v7p3x2.py <out>      # builds V6's 128 (5 mm wall, 3.2 sheet) into <out>/v6base, then V7's parts and checks

What it is (design: the V7 Case Design doc, draft 4): the 5 mm PLA Matte sleeve of the 128 P3 V6 is the structure, and its
own 45 deg rim is the front stop. The stack (acrylic, diffuser halves, the spliced panel pair) floats: it sits PLAY
forward of its V6 place, against the rim. Two PETG doors close the back, hooked into an undercut groove inside the top
wall and screwed from below, and push the stack forward through twelve springs over the standoffs. The S3 rides on a
carrier on panel B. The sleeve differs from V6's: a plain bore to the back edge with a 0.6 lead-in, the groove (its lip
blunt: LIP_FLAT upright at the tip), six countersinks in one line, the USB-C opening a slot, no sensor pinhole, a shorter
top seam key.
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
Y_OUT = 67.3                                # outer face: 5 mm inside the back edge
DOOR_T = 2.5
Y_IN = Y_OUT - DOOR_T
DOOR_C = 0.3                                # door to bore, all round
XS = 24.0                                   # door A (left) meets door B here, so A spans the sleeve's seam
LAP = 6.0                                   # A over B: B goes on first
RIB_H, RIB_T, RIB_IN = 8.0, 2.5, 1.0        # each door's rim: along the bottom, ends and seam edge, none within 12 of the top
# the hook
GR_DEPTH, GR_W = 2.0, 3.8                   # the groove: up into the top wall, front to back; leaning back 45 deg
GR_Y0 = Y_OUT - GR_W                        # its mouth at the bore's roof: y 63.5 to 67.3; its roof y 65.5 to 68.8
LIP_FLAT = 0.5                              # the rear face rises straight up from the roof this far, then leans back 45 deg:
                                            # a blunt lip tip, not a knife edge in the back-down print (controller ruling)
GR_X = 189.0                                # along x +/-GR_X
TONGUE = 1.7                                # a door's tongue: this far up and back into the groove
LIP_TIP, LIP_ROOT, GR_WALL = 5.0, 3.5, 3.0  # the lip behind the groove at its tip and root (3.0 in the plan, 3.5 with
                                            # LIP_FLAT); the wall left over the groove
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
    """m turned deg about the doors' hinge line (y Y_OUT, z Z1: the lip's inner corner), positive opening the bottom"""
    return m.translate([0, -Y_OUT, -Z1]).rotate([deg, 0, 0]).translate([0, Y_OUT, Z1])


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
def standoffs():
    """the twelve M3 x 30 hex standoffs as V6 has them (the inner corners' on the splice plates), without the washers"""
    af = S.STANDOFF_AF / math.sqrt(3)
    out = []
    for side, cx in (('A', -W.PANEL_CX), ('B', W.PANEL_CX)):
        for x, z in W.INS:
            dy = W.SPLICE_T if ((x, z) in W.A_CORNERS and W.inner((x, z), side)) else 0.0
            out.append(Manifold.cylinder(S.STANDOFF_L, af, af, 6).rotate([-90, 0, 0]).translate([cx + x, S.PB + dy, ZC + z]))
    return U(out)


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
                standoffs=fwd(standoffs()), encoder=P['encoder'], collar=P['collar'], s3=P['s3'], keys=k['top'] + k['bottom'])


# ---------------------------------------------------------------------------------------------------------- the sleeve
def groove():
    """the undercut groove inside the top wall, leaning back 45 deg (run 0.05 into the bore): its front face at 45 deg, its
    rear face straight up LIP_FLAT from the bore's roof, then at 45 deg to the groove's roof"""
    e = 0.05
    return along_x([(GR_Y0 - e, Z1 - e), (Y_OUT, Z1 - e), (Y_OUT, Z1 + LIP_FLAT), (Y_OUT + GR_DEPTH - LIP_FLAT, Z1 + GR_DEPTH),
                    (GR_Y0 + GR_DEPTH, Z1 + GR_DEPTH)], -GR_X, GR_X)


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
    gy = (GR_Y0 + Y_OUT) / 2 + GR_DEPTH / 2                                  # a point inside the groove, half way up
    roof = Z1 + GR_DEPTH / 2 + ray(t, [x, gy, Z1 + GR_DEPTH / 2], [0, 0, 1])
    top = 130.0 - ray(t, [x, gy, 130.0], [0, 0, -1])
    back = 80.0 - ray(t, [x, 80.0, Z1 + 1.0], [0, -1, 0])                    # the back face, above the lead-in
    rear = lambda z: (GR_Y0 + (z - Z1)) + ray(t, [x, GR_Y0 + (z - Z1) + 0.5, z], [0, 1, 0]) + 0.5
    rt, rr_ = rear(Z1 + 0.01), rear(Z1 + GR_DEPTH - 0.01) + 0.01            # the rear face at the mouth and at the roof
    z2 = Z1 + (LIP_FLAT + GR_DEPTH) / 2                                       # on the leaning part: it meets the roof's line
    flat = (z2 - Z1) - (rear(z2) - rt)                                        # LIP_FLAT above it
    upright = abs(rear(Z1 + LIP_FLAT - 0.01) - rt)                            # ... and the face below is upright
    wall, tip, root = top - roof, back - rt, back - rr_
    err = max(abs(wall - GR_WALL), abs(root - LIP_ROOT), abs(tip - LIP_TIP), abs(flat - LIP_FLAT), upright)
    add(f'wall left over the groove {wall:.2f}, lip root {root:.2f}, lip tip {tip:.2f}, upright flat at the tip {flat:.2f}'
        f' (3.0, 3.5, 5.0, 0.5 +/-0.05; the plan\'s 3.0 root is 3.5 by a controller ruling, for the blunt tip)', 0.0 if err <= 0.05 else round(err, 2))

    old = old_screws(P)
    one = old[0]                                                             # V6's screw at x -142
    screws = U(one.translate([x_ + 142.0, 0, 0]) for x_ in UNDER_X)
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


if __name__ == '__main__':
    out = [a for a in sys.argv[1:] if not a.startswith('--')][0]
    fr = os.path.join(out, 'frames')
    os.makedirs(fr, exist_ok=True)
    P = base(out)
    N = sleeve(P)
    K = stack(P)
    check(P, N, K)
    k = keys(P)
    for m, n in ((N['a'], 'sleeve-A'), (N['b'], 'sleeve-B'), (k['top'], 'seam-key-top'), (k['bottom'], 'seam-key-bottom')):
        tm(m).export(os.path.join(fr, f'{n}.stl'))                          # in the case frame
    for m, n in ((N['a'], 'A'), (N['b'], 'B')):                             # back down, at the origin
        t = print_mesh(m); t.export(os.path.join(out, f'p3x2-v7-sleeve-{n}.stl'))
        print(f'p3x2-v7-sleeve-{n}', np.round(t.extents, 1).tolist(), 'watertight', t.is_watertight, f'{t.volume / 1000:.1f} cm3')
    for n in ('top', 'bottom'):                                             # flat, as V6's
        t = tm(k[n]); t.apply_translation(-t.bounds[0]); t.export(os.path.join(out, f'p3x2-v7-seam-key-{n}.stl'))
        print(f'p3x2-v7-seam-key-{n}', np.round(t.extents, 2).tolist())
    sys.exit(finish(rows))
