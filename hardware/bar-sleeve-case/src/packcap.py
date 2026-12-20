"""Shipping caps for the P3 V6 and the 128 P3 V6 (draft 1, Nov 29; not printed, not drop-tested): two printed end caps hold the
board in the middle of a stock box, and on the 128 a ring round the middle carries the glued seam. The board goes into
two foam pouches first (one slid over each end, overlapping in the middle), so nothing printed touches the shell.

A cap, as printed (z up from the bed = from the box's end wall toward the board):
- a socket: a WALL-thick tube round the board's end, SOCKET deep, its mouth flared 45 deg so the pouch does not catch;
- a seat: bars across the tube, STANDOFF tall, that the board's end rests on (no floor: nothing bridges);
- fins from the tube out to the box's walls, angled so they bend, not prop, with a short foot along the wall.
Every face is vertical except the flare (45 deg) and the fins' sloped tops: no supports. One cap fits both ends: the
socket is the board's outline made the same front and back (the hood's rake is filled in), so the cap for the other end
is this one turned round. The fits are for the pouch's thickness (POUCH_T; the top and bottom get room for the pouch's
folded corners and, on the single, the bumpers, which sit inside the socket's depth).

Box (inside, mm): BOX, default the 12 x 8 x 6 in carton for the single, 20 x 8 x 6 in for the 128; the board lies on its
back or stands, the 8 in way up its height: BOTTOM_GAP under the sleeve, the rest over the knob.
PETG, two walls, no infill, a brim. Units mm.
python3 packcap.py <out dir>            PACK=p3x2 python3 packcap.py <out dir> [<v6p3x2 out>/frames]
Env: POUCH_T (3.2: a 1/8 in pouch; 1.0 for the thin moving-supply ones), PACK_BOX=LxHxD, PACK_WALL."""
import math, os, sys
import numpy as np
import trimesh
from manifold3d import Manifold, CrossSection, JoinType, OpType, Mesh
import v6p3 as M
import case as C

WIDE = os.environ.get('PACK', 'p3') == 'p3x2'
POUCH_T = float(os.environ.get('POUCH_T', '3.2'))
WALL = float(os.environ.get('PACK_WALL', '0.84'))          # two 0.42 lines
IN = 25.4
BOX = tuple(float(v) for v in os.environ['PACK_BOX'].split('x')) if os.environ.get('PACK_BOX') else ((20 if WIDE else 12) * IN, 8 * IN, 6 * IN)
BOX_CL = 2.0                     # the cap this much smaller than the box's nominal inside, each side
BOTTOM_GAP = 30.0                # the sleeve's underside above the box's inside face
SLACK = 2.0                      # along the box, in all
FIT = 1.0                        # air over the pouch on the front and back
EAR = 2.4                        # top and bottom: the pouch plus its folded corner, as layers of POUCH_T (compressed)
END_LAYERS = 1.5                 # the pouch's bottom over the board's end, the same way
SOCKET, FLARE = 25.0, 3.0        # the tube round the board's end; the top FLARE of it opens at 45 deg
FIN_ANG = 28.0                   # fins off square to the box wall
FIN_TIP_H = 22.0                 # a fin's height at the box wall (full height at the tube)
FOOT_L = 10.0                    # the foot along the box wall, each fin
SEAT_BARS = (0.27, 0.73)         # bars across the tube, at these fractions of its height and of its depth
RING_H = 25.0                    # the 128's middle ring
KNOB_R, KNOB_Y = M.KNOB_R, C.KY    # 15: the knob, 45 mm from the right end on both
FOOT_OD, FOOT_H = 12.7, 3.6      # the bumpers (plinth_v6.py's figures)
PROUD = FOOT_H - C.FOOT_DEPTH
DENSITY = 1.27                   # PETG, g/cm3
SEG = 64
FRAMES = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'stl', 'p3x2-v6', 'frames')

THICK = float(os.environ.get('V6P3X2_WALL', '5.0')) - 4.0 if WIDE else 0.0   # the 128's thicker sleeve (v6p3x2.py V6P3X2_WALL): it
H, D = C.H + 2 * THICK, C.D                                                  # grows outward, THICK a side; pass that build's frames
KNOB_IN = 45.0 + THICK                                                       # the knob stays at x 161, so the end moves away
KNOB_UP = 15.3                                                               # the collar sits on the face as on the 4 mm sleeve
CL_SIDE = POUCH_T + FIT
CL_TB = max(EAR * POUCH_T + FIT, PROUD + POUCH_T + 0.5)
RING_CL = max(2 * POUCH_T + FIT, PROUD + POUCH_T + 0.5)     # two pouches overlap in the middle; it slides on over the bumpers
END_PAD = END_LAYERS * POUCH_T


def load(path):
    q = trimesh.load(path)
    return Manifold(Mesh(vert_properties=np.asarray(q.vertices, np.float32), tri_verts=np.asarray(q.faces, np.uint32)))


def board(frames=FRAMES):
    """the assembled board in case coordinates (x along it, y front to back, z up), and its half length"""
    if WIDE:
        b = load(f'{frames}/sleeve-A.stl') + load(f'{frames}/sleeve-B.stl')      # the chassis is inside the sleeve
        b = b.translate([0, 0, THICK]) if THICK else b                          # those frames have the sleeve's bottom THICK under z = 0
    else:
        P = M.build()
        b = P['sleeve'] + P['chassis']
    bb = b.bounding_box()
    assert abs(bb[0] + bb[3]) < 0.01 and abs(bb[5] - H) < 0.01 and abs(bb[4] - D) < 0.01, bb
    return b, bb[3]


def outline(b, hx):
    """the board's silhouette seen along x, both ends and (128) the middle, as (case z, case y); then the same front and back"""
    slabs = [(hx - SOCKET - 1, hx + 1), (-hx - 1, -hx + SOCKET + 1)] + ([(-RING_H, RING_H)] if WIDE else [])
    pts = []
    for x0, x1 in slabs:
        cs = (b ^ Manifold.cube([x1 - x0, 400, 400]).translate([x0, -100, -100])).rotate([0, 90, 0]).project()
        pts += [np.asarray(p) for p in cs.to_polygons()]
    pts = np.vstack(pts)
    raw = CrossSection.hull_points(pts)
    sym = CrossSection.hull_points(np.vstack([pts, pts * [1, -1] + [0, D]]))
    return raw, sym


def envelope():
    """what the box leaves the cap, in (case z, case y): the sleeve BOTTOM_GAP up, centred front to back"""
    a0, b0 = -BOTTOM_GAP + BOX_CL, D / 2 - BOX[2] / 2 + BOX_CL
    return a0, b0, a0 + BOX[1] - 2 * BOX_CL, b0 + BOX[2] - 2 * BOX_CL


def grow(o, side, tb):
    """o with `side` of room all round and `tb` at the top and bottom (o is convex)"""
    g = o.offset(side, JoinType.Round, circular_segments=SEG)
    e = tb - side
    return (g.translate([e, 0]) + g.translate([-e, 0])).hull() if e > 1e-6 else g


def bar(p, q, t=WALL):
    c = CrossSection.circle(t / 2, 12)
    return (c.translate(list(p)) + c.translate(list(q))).hull()


def fins(bore, a_mid, b_mid):
    """eight fins: two a side, from inside the tube (cut back to it later) out to the box, each with a foot along the wall"""
    a0, b0, a1, b1 = envelope()
    ba0, bb0, ba1, bb1 = bore.bounds()
    t = math.tan(math.radians(FIN_ANG))
    out = []
    for s in (-1, 1):                                             # along the depth, on the bottom and top
        y = b_mid + s * (bb1 - bb0) * 0.27
        for a_w, a_e in ((ba0, a0), (ba1, a1)):
            q = (a_e, min(max(y + s * abs(a_e - a_w) * t, b0 + FOOT_L / 2), b1 - FOOT_L / 2))
            out += [bar((a_w + math.copysign(14, a_mid - a_w), y - (q[1] - y) * 14 / max(abs(a_e - a_w), 1e-6)), q),
                    bar((a_e, q[1] - FOOT_L / 2), (a_e, q[1] + FOOT_L / 2), 2 * WALL)]
        z = a_mid + s * (ba1 - ba0) * 0.27                        # along the height, on the front and back
        for b_w, b_e in ((bb0, b0), (bb1, b1)):
            q = (min(max(z + s * abs(b_e - b_w) * t, a0 + FOOT_L / 2), a1 - FOOT_L / 2), b_e)
            out += [bar((z - (q[0] - z) * 14 / max(abs(b_e - b_w), 1e-6), b_w + math.copysign(14, b_mid - b_w)), q),
                    bar((q[0] - FOOT_L / 2, b_e), (q[0] + FOOT_L / 2, b_e), 2 * WALL)]
    env = CrossSection.square([a1 - a0, b1 - b0]).translate([a0, b0])
    return (CrossSection.batch_boolean(out, OpType.Add) ^ env) - bore


def flare(bore, z0, f=FLARE):
    """the tube's mouth: from z0 its inside and outside open at 45 deg over f"""
    sl = lambda cs, z, t=0.01: Manifold.extrude(cs, t).translate([0, 0, z])
    off = lambda d: bore.offset(d, JoinType.Round, circular_segments=SEG) if d else bore
    outer = Manifold.hull(sl(off(WALL), z0 - 0.5, 0.5) + sl(off(WALL + f), z0 + f - 0.01))      # 0.5 into the tube below: no sliver at z0
    inner = Manifold.hull(sl(bore, z0 - 0.5, 0.5) + sl(off(f), z0 + f, 0.5))
    return outer - inner


def tent(bore, top, z_tip=FIN_TIP_H):
    """the fins' tops: full height at the tube, down to z_tip at the box"""
    a0, b0, a1, b1 = envelope()
    env = CrossSection.square([a1 - a0, b1 - b0]).translate([a0, b0])
    return Manifold.hull(Manifold.extrude(env, z_tip) + Manifold.extrude(bore.offset(WALL, JoinType.Round, circular_segments=SEG), 0.01).translate([0, 0, top - 0.01]))


def standoff(hx):
    return (BOX[0] - SLACK) / 2 - hx - END_PAD


def cap(sym, hx):
    bore = grow(sym, CL_SIDE, CL_TB)
    ba0, bb0, ba1, bb1 = bore.bounds()
    a_mid, b_mid = (ba0 + ba1) / 2, (bb0 + bb1) / 2
    so = standoff(hx)
    top = so + SOCKET
    tube = bore.offset(WALL, JoinType.Round, circular_segments=SEG) - bore
    seat = [bar((ba0 + f * (ba1 - ba0), bb0 - 1), (ba0 + f * (ba1 - ba0), bb1 + 1)) for f in SEAT_BARS]
    seat += [bar((ba0 - 1, bb0 + f * (bb1 - bb0)), (ba1 + 1, bb0 + f * (bb1 - bb0))) for f in SEAT_BARS]
    seat = CrossSection.batch_boolean(seat, OpType.Add) ^ bore.offset(WALL / 2, JoinType.Round, circular_segments=SEG)
    m = Manifold.extrude(tube, top - FLARE) + flare(bore, top - FLARE) + Manifold.extrude(seat, so)
    m += Manifold.extrude(fins(bore, a_mid, b_mid), top - FLARE) ^ tent(bore, top - FLARE)
    return m, dict(bore=bore, standoff=so, top=top)


def ring(sym):
    bore = grow(sym, RING_CL, RING_CL)
    ba0, bb0, ba1, bb1 = bore.bounds()
    tube = bore.offset(WALL, JoinType.Round, circular_segments=SEG) - bore
    m = Manifold.extrude(tube, RING_H - FLARE) + flare(bore, RING_H - FLARE)
    m += Manifold.extrude(fins(bore, (ba0 + ba1) / 2, (bb0 + bb1) / 2), RING_H - FLARE) ^ tent(bore, RING_H - FLARE, RING_H - FLARE - 8)
    return m, dict(bore=bore)


def bumpers(hx):
    xs = [math.copysign(127.0, fx) for fx, _ in C.FEET] if WIDE else [fx for fx, _ in C.FEET]      # v6p3x2.FEET_X
    return [(x, fy) for x, (_, fy) in zip(xs, C.FEET)]


def export(m, path):
    q = m.simplify(1e-3).to_mesh()
    t = trimesh.Trimesh(vertices=np.round(q.vert_properties[:, :3].astype(np.float64), 4), faces=q.tri_verts, process=True)
    t.update_faces(t.nondegenerate_faces()); t.remove_unreferenced_vertices()
    t.export(path)
    return trimesh.load(path)


def mesh_rows(name, m, t):
    n, a, zc = t.face_normals, t.area_faces, t.triangles_center[:, 2]
    down = (n[:, 2] < -0.72) & (zc > 0.05)                    # steeper than a 45 deg overhang, off the bed
    bb = t.bounds
    size = bb[1] - bb[0]
    print(f'{name}: {size[0]:.1f} x {size[1]:.1f} x {size[2]:.1f}, {m.volume() / 1000:.1f} cm3, about {m.volume() / 1000 * DENSITY:.0f} g PETG | watertight',
          t.is_watertight, 'bodies', t.body_count, 'zero-area faces', int((a < 1e-9).sum()), 'overhang mm2', round(float(a[down].sum()), 2))
    return [(f'{name}: one watertight body, no zero-area faces', t.is_watertight and t.body_count == 1 and not (a < 1e-9).any()),
            (f'{name}: no overhang past 45 deg', float(a[down].sum()) < 0.5),
            (f'{name}: fits the bed (250 x 250)', size[0] <= 250 and size[1] <= 250)]


def drawing(path, sym, raw, c, r, hx):
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    a0, b0, a1, b1 = envelope()
    so = c[1]['standoff']
    fig, ax = plt.subplots(1, 2, figsize=(11, 5.2), gridspec_kw=dict(width_ratios=[1, 1.9 if WIDE else 1.35]))
    def fill(axis, cs, col, **kw):
        for p in cs.to_polygons():
            axis.fill(p[:, 1], p[:, 0], col, **kw)
    box = lambda axis, x0, y0, x1, y1: axis.plot([x0, x1, x1, x0, x0], [y0, y0, y1, y1, y0], color='#8a6d3b', lw=1.5)
    box(ax[0], b0 - BOX_CL, a0 - BOX_CL, b1 + BOX_CL, a1 + BOX_CL)
    fill(ax[0], raw, '#c9c9c9')
    def lines(cs, **kw):
        for p in cs.to_polygons():
            ax[0].plot(np.append(p[:, 1], p[0, 1]), np.append(p[:, 0], p[0, 0]), **kw)
    lines(c[0].slice(5.0), color='#0f6e56', lw=0.9)                  # near the bed: fins, feet and the seat's bars
    lines(c[0].slice(so + 5), color='#0f6e56', lw=1.6)               # the socket
    ax[0].set_title(f'End view: socket round the board, fins to the box ({BOX[2] / IN:g} x {BOX[1] / IN:g} in)', fontsize=9)
    # front view: x along the box, case z up
    L0 = -BOX[0] / 2
    box(ax[1], L0, a0 - BOX_CL, -L0, a1 + BOX_CL)
    ax[1].fill([-hx, hx, hx, -hx], [0, 0, H, H], '#c9c9c9')
    kx = hx - KNOB_IN
    ax[1].fill([kx - KNOB_R, kx + KNOB_R, kx + KNOB_R, kx - KNOB_R], [H, H, H + KNOB_UP, H + KNOB_UP], '#9a9a9a')
    for fx, _ in bumpers(hx):
        ax[1].fill([fx - FOOT_OD / 2, fx + FOOT_OD / 2, fx + FOOT_OD / 2, fx - FOOT_OD / 2], [-PROUD, -PROUD, 0, 0], '#555555')
    ba0, _, ba1, _ = c[1]['bore'].bounds()
    for s in (-1, 1):
        e, t = s * BOX[0] / 2, s * (BOX[0] / 2 - c[1]['top'])
        ax[1].fill([e, s * (hx + END_PAD), s * (hx + END_PAD), e], [a0, a0, a1, a1], '#0f6e56', alpha=0.25)
        for lo, hi in ((ba0 - WALL, ba0), (ba1, ba1 + WALL)):
            ax[1].fill([s * (hx + END_PAD), t, t, s * (hx + END_PAD)], [lo, lo, hi, hi], '#0f6e56')
    if r:
        ra0, _, ra1, _ = r[1]['bore'].bounds()
        ax[1].fill([-RING_H / 2, RING_H / 2, RING_H / 2, -RING_H / 2], [a0, a0, ra0, ra0], '#0f6e56', alpha=0.25)
        ax[1].fill([-RING_H / 2, RING_H / 2, RING_H / 2, -RING_H / 2], [ra1, ra1, a1, a1], '#0f6e56', alpha=0.25)
    ax[1].set_title(f"Front view: {'128' if WIDE else 'single'} in the {BOX[0] / IN:g} in box; standoff {so:.1f}, socket {SOCKET:g}, pouch {POUCH_T:g}", fontsize=9)
    for axis in ax:
        axis.set_aspect('equal'); axis.axis('off')
    fig.tight_layout(rect=[0, 0, 1, 0.96])
    fig.savefig(path, dpi=130)


if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else '.'
    os.makedirs(out, exist_ok=True)
    b, hx = board(sys.argv[2] if len(sys.argv) > 2 else FRAMES)
    raw, sym = outline(b, hx)
    a0, b0, a1, b1 = envelope()
    tag = ('p3x2' if WIDE else 'p3') + (f'-wall{4 + THICK:g}' if WIDE and abs(THICK - 1.0) > 1e-6 else '') + ('' if abs(POUCH_T - 3.2) < 1e-6 else f'-pouch{POUCH_T:g}')
    c = cap(sym, hx)
    r = ring(sym) if WIDE else None
    rows = []
    parts = [(f'{tag}-v6-pack-cap-petg-x2', c[0])] + ([(f'{tag}-v6-pack-ring-petg', r[0])] if r else [])
    for name, m in parts:
        rows += mesh_rows(name, m, export(m, f'{out}/{name}.stl'))
    # the board in the cap's frame: (case z, case y, distance from the box's end wall), right end down, then the left end
    so, top, bore = c[1]['standoff'], c[1]['top'], c[1]['bore']
    place = lambda m: m.rotate([0, 90, 0]).translate([0, 0, hx + so + END_PAD])
    turn = lambda m: m.rotate([0, 0, 180]).translate([0, D, 0])    # the other end: the same cap turned round about the vertical
    hits = [(c[0] ^ place(b)).volume(), (c[0] ^ place(turn(b))).volume()]
    feet = Manifold.batch_boolean([Manifold.cylinder(PROUD, FOOT_OD / 2, FOOT_OD / 2, 32).translate([fx, fy, -PROUD]) for fx, fy in bumpers(hx)], OpType.Add)
    knob = Manifold.cylinder(KNOB_UP, KNOB_R, KNOB_R, 48).translate([hx - KNOB_IN, KNOB_Y, H])
    hits += [(c[0] ^ place(feet + knob)).volume(), (c[0] ^ place(turn(feet + knob))).volume()]
    ba0, bb0, ba1, bb1 = bore.bounds()
    foot_in = min(hx - abs(fx) - FOOT_OD / 2 for fx, _ in bumpers(hx)) < SOCKET
    cb = c[0].bounding_box()
    print(dict(model='128' if WIDE else 'single', box_in=[round(v / IN, 2) for v in BOX], pouch=POUCH_T, standoff=round(so, 2), socket=SOCKET,
               clear_front_back=round(CL_SIDE, 2), clear_top_bottom=round(CL_TB, 2), ring_clear=round(RING_CL, 2) if WIDE else None,
               over_knob=round(a1 + BOX_CL - H - KNOB_UP, 1), under_bumpers=round(BOTTOM_GAP - PROUD, 1),
               knob_edge_past_socket=round(KNOB_IN - KNOB_R - SOCKET, 1), bumper_in_socket=foot_in,
               length_stack=round(2 * (so + END_PAD) + 2 * hx, 1), box_len=round(BOX[0], 1)))
    print('overlap mm3 (board right, board left, bumpers and knob right, left):', [round(v, 3) for v in hits])
    rows += [('the caps clear the board, its bumpers and its knob at both ends', max(hits) < 0.01),
             ('the socket holds the pouched board: the outline plus the pouch is inside it', (raw.offset(POUCH_T + 0.3, JoinType.Round, circular_segments=SEG) - bore).area() < 0.01
              and (raw.mirror([0, 1]).translate([0, D]).offset(POUCH_T + 0.3, JoinType.Round, circular_segments=SEG) - bore).area() < 0.01),
             ('top and bottom room covers a bumper under the pouch', CL_TB >= PROUD + POUCH_T + 0.5),
             ('the socket stops short of the knob (3 mm or more)', KNOB_IN - KNOB_R - SOCKET >= 3.0),
             ('the cap is inside the box, BOX_CL a side', cb[0] >= a0 - 0.01 and cb[3] <= a1 + 0.01 and cb[1] >= b0 - 0.01 and cb[4] <= b1 + 0.01),
             ('the fins reach all four box walls', max(abs(cb[0] - a0), abs(cb[3] - a1), abs(cb[1] - b0), abs(cb[4] - b1)) < 0.01),
             ('the stack along the box: two caps, two pouch ends, the board, SLACK left', abs(BOX[0] - SLACK - 2 * (so + END_PAD) - 2 * hx) < 0.01 and so >= 15.0),
             ('room over the knob and under the bumpers (20 mm or more)', min(a1 + BOX_CL - H - KNOB_UP, BOTTOM_GAP - PROUD) >= 20.0)]
    if r:
        rb = r[0].bounding_box()
        mid = b.rotate([0, 90, 0]).translate([0, 0, RING_H / 2])
        slide = feet.rotate([0, 90, 0])
        rows += [('the ring clears the board at the seam', (r[0] ^ mid).volume() < 0.01),
                 ('the ring passes over a bumper under one pouch', RING_CL >= PROUD + POUCH_T + 0.5 and (Manifold.extrude(r[1]['bore'], 600).translate([0, 0, -300]) ^ slide).volume() >= feet.volume() - 0.01),
                 ('the ring is inside the box', rb[0] >= a0 - 0.01 and rb[3] <= a1 + 0.01 and rb[1] >= b0 - 0.01 and rb[4] <= b1 + 0.01),
                 ('the ring sits between the knob and the left bumpers', RING_H / 2 < 127.0 - FOOT_OD / 2)]
    if os.environ.get('PACK_PREVIEW'):
        drawing(os.environ['PACK_PREVIEW'], sym, raw, c, r, hx)
    bad = [n for n, ok in rows if not ok]
    for n, ok in rows:
        print(('ok   ' if ok else 'FAIL ') + n)
    print('PASS' if not bad else f'FAIL: {bad}')
    sys.exit(1 if bad else 0)
