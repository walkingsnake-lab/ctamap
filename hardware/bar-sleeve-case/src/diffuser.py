"""One-piece white diffuser for the bar sleeve case (panel profile from panel.py: P3 default, PANEL=p25).
Same face/grid/skirt as the grid15 diffuser that fit (0.2 mm face, 1.5 mm grid, skirts on
all four sides with 0.15 mm clearance, 0.2 mm snap bumps on left/right/bottom); the flange
is a rounded rectangle that fills the case opening (fits the bore with 0.3 mm all round).
Prints face-down: z = 0 is the face, +z toward the LEDs. Units mm."""
import os, sys
import manifold3d
import numpy as np
from manifold3d import Manifold, CrossSection
import panel

PW, PH = panel.P['w'], panel.P['h']                # the pixel grid: cols x pitch, rows x pitch
HOUSE_W, HOUSE_H = None, None       # the housing's measured outline, where it is smaller than the grid's (p4.py: 127.8 high);
                                    # the skirts, frame and any bumps follow it, the ribs stay on the pitch. None = PW / PH
SKIN = float(sys.argv[2]) if len(sys.argv) > 2 and sys.argv[1].endswith('.stl') else 0.2   # one-piece face skin
GRID_H = panel.P.get('grid_h', 1.5)   # grid behind the skin (panel.py; P5: 3.0)
SK_T, SK_D, CLR, BUMP = 1.2, 3.0, 0.15, 0.2
END_CLR = None                      # clearance of the two end skirts, if not CLR (p4.py: wide, so they never hold unglued halves apart)
END_BUMPS = True                    # bumps on the end skirts (p4.py: off; on a half they push it away from the joint)
LONG_BUMPS = True                   # bumps on the bottom skirt (and the top one with TOP_BUMPS); p4.py: none at all
TOP_BUMPS = False                   # bumps on the top skirt too (p3x2.py: the bars, with BUMP 0.3, for a 79.9 mm panel)
BUMP_FROM_GRID = None               # the bumps' height behind the grid; None = 1.2 short of the skirt's tip (1.8 on a 3 mm skirt).
                                    # p4.py fixes it at 1.8: on a 5 mm skirt the tip rule put them 3.8 down the panel's side,
                                    # past the edge they click behind, and the half had no snap (the owner, Nov 16)
BUMP_L = 6.0                        # length of each top/bottom bump along its wall
BUMP_WINDOW = None                  # (width, depth): the top and bottom skirts stand only `depth` behind the grid over `width` at
                                    # each bump, so a bump on a deep skirt has a free edge just above it, as on the 3 mm skirt
BUMP_XS = None                      # x of the top/bottom bumps; None = +/- a quarter of the width (two on the single
                                    # diffuser's 192; p3x2.py sets two per half: +/-40 about each half's centre)
FT = 1.2                            # flange thickness
PITCH, RIB = panel.P['pitch'], panel.P['rib']
OUT = CLR + SK_T                    # skirt outline past the panel edge (1.35)
BORE_HX, BORE_HZ, BORE_R = panel.BORE_HX, panel.BORE_HZ, panel.BORE_R   # case opening (bore) half sizes and corner radius
FL_GROOVE = 0.0                     # case2.GROOVE: the flange grows this much top and bottom to sit in the shell's groove
FL_HX, FL_HZ, FL_R = BORE_HX - 0.3, BORE_HZ - 0.3, BORE_R - 0.3      # flange back edge: 0.3 mm clear of the bore
END_CL = 0.3                        # ... and at its two ends (set_end_cl; DIFF_END_CL for the --gray / --three sets)


def set_end_cl(cl):
    """the flange's two ends cl clear of the bore (V6.1: end play, so the diffuser's length never has to be just right; the
    rim still hides its front edge with the diffuser at either end of it)"""
    global END_CL, FL_HX
    END_CL, FL_HX = cl, BORE_HX - cl


if __name__ == '__main__' and os.environ.get('DIFF_END_CL'):
    set_end_cl(float(os.environ['DIFF_END_CL']))
BEV = 0.6                                        # flange front edge 0.6 mm smaller: clears the ledge chamfer, seats on its flat


def box(x0, x1, y0, y1, z0, z1):
    return Manifold.cube([x1 - x0, y1 - y0, z1 - z0]).translate([x0, y0, z0])


def rrect(hx, hy, r, z0, z1, n=48):
    cs = CrossSection.square([2 * (hx - r), 2 * (hy - r)], center=True).offset(r, manifold3d.JoinType.Round, circular_segments=n)
    return Manifold.extrude(cs, z1 - z0).translate([0, 0, z0])


def diffuser(grid=True, skin=None):
    SKIN = globals()['SKIN'] if skin is None else skin
    gx, gy = PW / 2, PH / 2                                                 # grid
    hx, hy = (HOUSE_W or PW) / 2, (HOUSE_H or PH) / 2                       # housing: what the skirts close on
    o = OUT
    ecl = CLR if END_CLR is None else END_CLR
    zg0, zg1 = SKIN - 0.01, SKIN + GRID_H
    zt = zg1 + SK_D
    fx, fz, fr = FL_HX + FL_GROOVE, FL_HZ + FL_GROOVE, FL_R + FL_GROOVE   # the flange reaches into the shell's groove
    front = rrect(fx - BEV, fz - BEV, fr - BEV, 0, 0.05)
    back = rrect(fx, fz, fr, FT - 0.05, FT)
    plate = Manifold.batch_hull([front, back])
    face = rrect(fx - BEV, fz - BEV, fr - BEV, 0, SKIN)
    flange = plate - box(-hx - o + 0.01, hx + o - 0.01, -hy - o + 0.01, hy + o - 0.01, -1, FT + 1)
    frame = box(-hx - o, hx + o, -hy - o, hy + o, zg0, zg1) - box(-gx + 0.3, gx - 0.3, -gy + 0.3, gy - 0.3, -1, 10)
    skirt = box(-hx - o, hx + o, -hy - o, hy + o, zg1 - 0.01, zt) - box(-hx - ecl, hx + ecl, -hy - CLR, hy + CLR, -1, 20)
    d = face + flange + frame + skirt
    # lead-in chamfers on the inside of the skirt tips
    c = 0.6
    for sx in (-1, 1):
        wedge = Manifold.extrude(CrossSection([[(0, 0), (0, -c), (c, 0)]]), 2 * hy + 10).rotate([90, 0, 0])
        wedge = wedge.mirror([1, 0, 0]) if sx < 0 else wedge
        d = d - wedge.translate([sx * (hx + ecl), hy + 5, zt + 0.01])
    for sy in (-1, 1):
        wedge = Manifold.extrude(CrossSection([[(0, 0), (0, -c), (c, 0)]]), 2 * hx + 10).rotate([90, 0, 90])
        wedge = wedge.mirror([0, 1, 0]) if sy < 0 else wedge
        d = d - wedge.translate([-hx - 5, sy * (hy + CLR), zt + 0.01])
    # snap bumps on left, right and bottom (as on the part that fit)
    zb = zt - 1.2 if BUMP_FROM_GRID is None else zg1 + BUMP_FROM_GRID
    cyl = Manifold.cylinder(6, 0.9, 0.9, 48, True)
    for yc in ((-hy / 2, hy / 2) if END_BUMPS else ()):
        for sx in (-1, 1):
            b = cyl.rotate([90, 0, 0]).translate([sx * (hx + ecl), yc, zb])
            # the kept slice of the bump runs 0.3 into the skirt wall and stops under the tip chamfer, so it merges into the
            # wall instead of meeting the chamfer along an edge (which rounded to non-manifold edges in the STL)
            keep = box(hx + ecl - BUMP, hx + ecl + 0.3, yc - 3, yc + 3, 0, zt - c - 0.05) if sx > 0 else box(-hx - ecl - 0.3, -hx - ecl + BUMP, yc - 3, yc + 3, 0, zt - c - 0.05)
            d = d + (b ^ keep)
    bl, ztb = BUMP_L / 2, zt
    cyl = Manifold.cylinder(max(6.0, BUMP_L + 1), 0.9, 0.9, 48, True)
    xcs = (BUMP_XS if BUMP_XS is not None else (-hx / 2, hx / 2)) if LONG_BUMPS else ()
    if BUMP_WINDOW and xcs:
        ww, wd = BUMP_WINDOW
        ztb = min(zt, zg1 + wd)
        for xc in xcs:
            for sy in ((-1, 1) if TOP_BUMPS else (-1,)):
                a, b_ = sorted((sy * (hy + CLR - 0.5), sy * (hy + o + 0.5)))
                d = d - box(xc - ww / 2, xc + ww / 2, a, b_, ztb, zt + 1)
                wedge = Manifold.extrude(CrossSection([[(0, 0), (0, -c), (c, 0)]]), ww).rotate([90, 0, 90])   # the lead-in, at the new tip
                wedge = wedge.mirror([0, 1, 0]) if sy < 0 else wedge
                d = d - wedge.translate([xc - ww / 2, sy * (hy + CLR), ztb + 0.01])
    for xc in xcs:
        b = cyl.rotate([0, 90, 0]).translate([xc, -hy - CLR, zb])
        d = d + (b ^ box(xc - bl, xc + bl, -hy - CLR - 0.3, -hy - CLR + BUMP, 0, ztb - c - 0.05))   # bumps stop under the tip chamfer
        if TOP_BUMPS:
            b = cyl.rotate([0, 90, 0]).translate([xc, hy + CLR, zb])
            d = d + (b ^ box(xc - bl, xc + bl, hy + CLR - BUMP, hy + CLR + 0.3, 0, ztb - c - 0.05))
    if grid:
        ribs = []
        for i in range(1, panel.COLS):
            x = -gx + i * PITCH
            ribs.append(box(x - RIB / 2, x + RIB / 2, -gy + 0.3, gy - 0.3, zg0, zg1))      # ends exactly on the frame: 0.29 left 0.01 slivers
        for j in range(1, panel.ROWS):
            y = -gy + j * PITCH
            ribs.append(box(-gx + 0.3, gx - 0.3, y - RIB / 2, y + RIB / 2, zg0, zg1))
        d = d + Manifold.batch_boolean(ribs, manifold3d.OpType.Add)
    return d


# Two-colour builds: the face is the first layer (white or translucent), everything above it is one black part. Load both
# STLs as one object with two parts (same frame) and give each its filament.
VARIANTS = dict(panel.P['faces'])   # name: face thickness = the print's first-layer height (one layer), per panel profile


def split(skin):
    d = diffuser(skin=skin)
    lo = d.bounding_box()
    cut = box(lo[0] - 1, lo[3] + 1, lo[1] - 1, lo[4] + 1, -1, skin)
    return d ^ cut, d - cut


# No-white build (the owner, Dec 2; not printed): translucent gray only. The face (one first layer, GRAY_FACE) and the
# first GRAY_FILL of every cell behind it (two 0.2 layers) are one gray part; the ribs, frame, flange and skirt stay
# black, so layers 2-3 are gray squares inside the black grid and the grid runs on alone above them. The outline and
# stack (face to grid tips, 0.2 + 1.5) are the two-colour diffuser's, so it fits the standard set unchanged.
GRAY_FACE, GRAY_FILL = 0.2, 0.4


def split_gray(skin=GRAY_FACE, fill=GRAY_FILL):
    d = diffuser(skin=skin)
    lo = d.bounding_box()
    front = box(lo[0] - 1, lo[3] + 1, lo[1] - 1, lo[4] + 1, 0, skin)   # from z 0, so its top is skin exactly (from -1 it came
    gx, gy = PW / 2, PH / 2                                              # to 0.19999..., leaving a film of face on the black)
    black = d - front
    cells = box(-gx + 0.3, gx - 0.3, -gy + 0.3, gy - 0.3, skin - 0.05, skin + fill) - black   # the open cells, run 0.05 into
    return (d ^ front) + cells, black                                                       # the face so the gray is one body


def export_gray(outdir, prefix='p3-v6-'):
    import os, trimesh
    os.makedirs(outdir, exist_ok=True)
    for part, m in zip(('gray-translucent', 'gray-grid-black'), split_gray()):
        me = m.to_mesh()
        t = trimesh.Trimesh(me.vert_properties[:, :3], me.tri_verts, process=True)
        path = f'{outdir}/{prefix}diffuser-{part}.stl'
        t.export(path)
        print(path.split('/')[-1], t.is_watertight, round(t.volume, 1), np.round(t.bounds, 2).tolist())


# Three-part build (the owner, Dec 3; not printed): one 0.2 layer of translucent gray in front (the tint), one thin white
# layer behind it (the scatter; 0.08, the 0.4 nozzle's smallest layer), then the plain black grid, with no colour in the
# cells. Grid 1.4 = seven 0.2 layers, so the tips land on a layer line at 1.68: 0.02 short of the two-colour diffuser's
# 1.70, so the face sits 0.02 further back from the rim (RIM_GAP 0.17) and the flange 0.02 nearer the chassis (0.28 left).
# Slice the white with a height-range modifier (0.20-0.28 at 0.08) and iron it: on the P4 thin-white coupon (Nov 28) a
# 0.12 white left gaps between its lines until flow went up and ironing closed them; 0.08 is thinner still.
D3_GRAY, D3_WHITE, D3_GRID = 0.2, 0.08, 1.4


def split3(gray=D3_GRAY, white=D3_WHITE, grid=D3_GRID):
    global GRID_H
    keep, GRID_H = GRID_H, grid
    try:
        d = diffuser(skin=gray + white)
    finally:
        GRID_H = keep
    lo = d.bounding_box()
    a = box(lo[0] - 1, lo[3] + 1, lo[1] - 1, lo[4] + 1, 0, gray)            # both from z 0, so their tops are exact
    b = box(lo[0] - 1, lo[3] + 1, lo[1] - 1, lo[4] + 1, 0, gray + white)
    return d ^ a, (d ^ b) - a, d - b


def export3(outdir, prefix='p3-v6-'):
    import os, trimesh
    os.makedirs(outdir, exist_ok=True)
    for part, m in zip(('gray', 'white', 'black'), split3()):
        me = m.to_mesh()
        t = trimesh.Trimesh(me.vert_properties[:, :3], me.tri_verts, process=True)
        path = f'{outdir}/{prefix}diffuser3-{part}.stl'
        t.export(path)
        print(path.split('/')[-1], t.is_watertight, round(t.volume, 1), np.round(t.bounds, 3).tolist())


def export_split(outdir, suffix=''):
    import trimesh
    for name, skin in VARIANTS.items():
        for part, m in zip(('face', 'grid-black'), split(skin)):
            me = m.to_mesh()
            t = trimesh.Trimesh(me.vert_properties[:, :3], me.tri_verts, process=True)
            path = f'{outdir}/bar-diffuser-{name}-{part}{suffix}.stl'
            t.export(path)
            print(path.split('/')[-1], t.is_watertight, np.round(t.bounds, 2).tolist())


import manifold3d
if __name__ == '__main__':
    out = sys.argv[1]
    if out == '--three':                                 # python3 diffuser.py --three <folder> [prefix]: gray / white / grid
        export3(sys.argv[2].rstrip('/'), sys.argv[3] if len(sys.argv) > 3 else 'p3-v6-')
        sys.exit()
    if out == '--gray':                                  # python3 diffuser.py --gray <folder> [prefix]: the no-white set
        export_gray(sys.argv[2].rstrip('/'), sys.argv[3] if len(sys.argv) > 3 else 'p3-v6-')
        sys.exit()
    if out.endswith('/') or not out.endswith('.stl'):    # a folder: the two-colour sets
        export_split(out.rstrip('/'), sys.argv[2] if len(sys.argv) > 2 else '')
        sys.exit()
    m = diffuser()
    mesh = m.to_mesh()
    import trimesh
    tm = trimesh.Trimesh(vertices=mesh.vert_properties[:, :3], faces=mesh.tri_verts, process=True)
    print('watertight', tm.is_watertight, 'volume mm3', round(tm.volume, 1), 'bounds', np.round(tm.bounds, 2).tolist())
    tm.export(out)
