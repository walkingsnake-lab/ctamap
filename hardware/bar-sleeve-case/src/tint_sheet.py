"""The tint sheet: a clear smoke acrylic sheet in front of the diffuser, behind the rim (case.TINT_T; Nov 28, 2026). Units mm.

    TINT_T=1.6 python3 tint_sheet.py ../tint             # the single P3 (PANEL=p3): cut file, drawing, a printable stand-in
    PANEL=p3x2 TINT_T=1.6 python3 tint_sheet.py ../tint  # the 128: one sheet across both panels

What it is for: the printed white face reads pale when the board is off, and more printed gray only blurred it (the owner,
Nov 27). A clear tint absorbs without scattering, so it can sit in front of the white face with air between and the pixels
stay square. Untested on a lit board when this was written: hold a sample over one before ordering cut pieces.

The sheet is the bore's outline TINT_C smaller a side, its edges cut straight through (no bevel), its corners rounded. It goes into the sleeve from the back, before the
panel, and lies on the rim's seat; the diffuser's face is TINT_AIR behind it (plus V6's RIM_GAP). Nothing clamps it.
TINT_T is the thickness MEASURED on the sheet in hand: cast acrylic sold as 1/16 in varies by a few tenths.

Writes <name>.dxf (R12, lines and arcs, mm: the outline only), <name>.svg (the same outline, mm), <name>.png (the
drawing to send with a quote request) and <name>-standin.stl (the outline at TINT_T, to print and try in a sleeve).
"""
import math, os, sys
import numpy as np
from manifold3d import Manifold
import case as C

HX, HZ, R = C.BORE_HX - C.TINT_C, C.BORE_HZ - C.TINT_C, C.BORE_R - C.TINT_C     # half width, half height, corner radius
NAME = 'tint-sheet-' + os.environ.get('PANEL', 'p3').lower()


def sheet(grow=0.0, dy=0.0, t=None, hx=None):
    """the sheet in the case, its front face at Y_SEAT + dy (on the rim's seat, as cut to size); grow: larger a side;
    hx: its half width, where the caller's panel profile is not the case's (v6p3x2's chassis stage runs as the single P3)"""
    t = C.TINT_T if t is None else t
    return C.prism_y(C.rr_cs((HX if hx is None else hx) + grow, HZ + grow, R + grow), C.Y_SEAT + dy, C.Y_SEAT + dy + t)


def rows(sleeve, diffuser, rim_gap, hx=None):
    """the check rows for a V6 build with the sheet (v6p3.check(), v6p3x2.check()): overlaps (mm3) and margins that should be 0"""
    import case2 as V
    v = lambda a, b: round((a ^ b).volume(), 2)
    hx_ = HX if hx is None else hx
    sh = lambda **k: sheet(hx=hx, **k)
    tol, play = C.TINT_TOL, C.TINT_AIR + rim_gap
    big, small = sh(grow=tol, dy=tol * V.SEAT_TAN), sh(grow=-tol, dy=-tol * V.SEAT_TAN)   # each where the seat's slope puts it
    cover = V.RIM_IN - (C.TINT_C + tol) - play / V.SEAT_TAN       # the smallest sheet, settled back by all its play: its top edge
    steps = (0.3, 0.5, 1, 2, 4, 8, 16, 32, 50, 70)                # still this far behind the rim's peak
    front = V.RIM_PEAK - V.RIM_IN / math.tan(math.radians(V.FRONT_DEG)) - V.K * C.H
    return [(f'tint sheet ({2 * hx_:.1f} x {2 * HZ:.1f}, R {R:.1f}, {C.TINT_T:g} thick) on the rim\'s seat / sleeve', v(sh(), sleeve)),
            ('tint sheet 0.05 further forward / sleeve (it lies on the seat: > 0)', 0.0 if v(sh(dy=-0.05), sleeve) > 0.05 else 1.0),
            (f'tint sheet / diffuser ({play:.2f} of play behind it; 0.2 or more)', v(sh(), diffuser) + (0.0 if play >= 0.2 else 1.0)),
            (f'tint sheet cut {tol:g} large a side, {tol * V.SEAT_TAN:.2f} further back on the seat / sleeve, diffuser', v(big, sleeve) + v(big, diffuser)),
            (f'tint sheet cut {tol:g} small a side / sleeve', v(small, sleeve)),
            (f'the rim covers the smallest sheet\'s edge by {cover:.2f}, settled back by its play (0.3 or more)', 0.0 if cover >= 0.3 else round(0.3 - cover + 0.05, 2)),
            (f'tint sheet, cut {tol:g} large, into the sleeve from the back (0.3-70 mm out)', round(max(v(big.translate([0, q, 0]), sleeve) for q in steps), 2)),
            (f'the rim\'s front edge {front:.2f} behind the bottom lip\'s (0.3 or more)', 0.0 if front >= 0.3 else round(0.3 - front + 0.05, 2))]


def outline():
    """(lines, arcs): ((x0, y0), (x1, y1)) and (cx, cy, r, a0, a1 in degrees, counter-clockwise), centred on 0, 0"""
    a, b = HX - R, HZ - R
    lines = [((-a, -HZ), (a, -HZ)), ((HX, -b), (HX, b)), ((a, HZ), (-a, HZ)), ((-HX, b), (-HX, -b))]
    arcs = [(a, -b, R, 270, 360), (a, b, R, 0, 90), (-a, b, R, 90, 180), (-a, -b, R, 180, 270)]
    return lines, arcs


def dxf():
    lines, arcs = outline()
    out = ['0', 'SECTION', '2', 'ENTITIES']
    for (x0, y0), (x1, y1) in lines:
        out += ['0', 'LINE', '8', 'CUT', '10', f'{x0:.4f}', '20', f'{y0:.4f}', '11', f'{x1:.4f}', '21', f'{y1:.4f}']
    for cx, cy, r, a0, a1 in arcs:
        out += ['0', 'ARC', '8', 'CUT', '10', f'{cx:.4f}', '20', f'{cy:.4f}', '40', f'{r:.4f}', '50', f'{a0:.1f}', '51', f'{a1:.1f}']
    return '\n'.join(out + ['0', 'ENDSEC', '0', 'EOF']) + '\n'


def svg():
    w, h = 2 * HX, 2 * HZ
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w:.3f}mm" height="{h:.3f}mm" viewBox="0 0 {w:.3f} {h:.3f}">\n'
            f'  <rect x="0" y="0" width="{w:.3f}" height="{h:.3f}" rx="{R:.3f}" ry="{R:.3f}" fill="none" stroke="#000" stroke-width="0.1"/>\n</svg>\n')


def drawing(path):
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    from matplotlib.patches import FancyBboxPatch
    w, h, tol = 2 * HX, 2 * HZ, C.TINT_TOL
    fig, ax = plt.subplots(figsize=(11, 6.2), dpi=150)
    ax.add_patch(FancyBboxPatch((-HX + R, -HZ + R), w - 2 * R, h - 2 * R, boxstyle=f'round,pad={R},rounding_size={R}', fc='#d9d9d9', ec='k', lw=1.2))
    dim = dict(arrowstyle='<->', lw=0.8, color='k')
    ax.annotate('', (-HX, -HZ - 12), (HX, -HZ - 12), arrowprops=dim)
    ax.text(0, -HZ - 15, f'{w:.1f} mm  ({w / 25.4:.3f} in)   ±{tol:g} mm', ha='center', va='top', fontsize=11)
    ax.annotate('', (-HX - 12, -HZ), (-HX - 12, HZ), arrowprops=dim)
    ax.text(-HX - 15, 0, f'{h:.1f} mm  ({h / 25.4:.3f} in)   ±{tol:g} mm', ha='right', va='center', rotation=90, fontsize=11)
    c = (HX - R, HZ - R)
    e = (c[0] + R / math.sqrt(2), c[1] + R / math.sqrt(2))
    ax.annotate(f'R {R:.1f} mm ({R / 25.4:.3f} in), all four corners', e, (c[0] - 6, c[1] - 14), ha='right', va='top', arrowprops=dict(arrowstyle='->', lw=0.8), fontsize=11)
    ax.text(-20, 8, f'Thickness: {"1/8" if C.TINT_T > 2.4 else "1/16"} in (about {C.TINT_T:g} mm), transparent smoke acrylic', ha='center', fontsize=11)
    ax.text(-20, -4, f'Edges cut straight through (no bevel). Corners rounded, R {R:.1f} mm. No holes.', ha='center', fontsize=10)
    ax.text(-20, -15, 'Edge finish does not matter (hidden behind a frame). Protective film left on both faces.', ha='center', fontsize=10)
    ax.set_title(f'LED board tint sheet, {C.panel.P["name"]}: rounded rectangle, 1:1 outline in the .dxf / .svg (mm)', fontsize=11)
    ax.set_xlim(-HX - 40, HX + 15); ax.set_ylim(-HZ - 32, HZ + 12); ax.set_aspect('equal'); ax.axis('off')
    fig.savefig(path, bbox_inches='tight'); plt.close(fig)


if __name__ == '__main__':
    if not C.TINT:
        raise SystemExit('set TINT_T (the sheet\'s measured thickness, mm): TINT_T=1.6 python3 tint_sheet.py <outdir>')
    import trimesh
    out = sys.argv[1] if len(sys.argv) > 1 else '.'
    os.makedirs(out, exist_ok=True)
    open(f'{out}/{NAME}.dxf', 'w').write(dxf())
    open(f'{out}/{NAME}.svg', 'w').write(svg())
    drawing(f'{out}/{NAME}.png')
    me = sheet().rotate([-90, 0, 0]).to_mesh()
    t = trimesh.Trimesh(np.asarray(me.vert_properties)[:, :3], np.asarray(me.tri_verts)); t.merge_vertices()
    t.apply_translation(-t.bounds[0]); t.export(f'{out}/{NAME}-standin.stl')
    print(dict(name=NAME, size=[round(2 * HX, 2), round(2 * HZ, 2)], radius=round(R, 2), thickness=C.TINT_T, tol=C.TINT_TOL,
               inches=[round(2 * HX / 25.4, 3), round(2 * HZ / 25.4, 3), round(R / 25.4, 3)], bore=[2 * C.BORE_HX, round(2 * C.BORE_HZ, 2), C.BORE_R]))
