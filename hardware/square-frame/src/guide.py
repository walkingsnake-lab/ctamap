"""Assembly pictures, one per step: python3 guide.py -> ../img/guide/step-*.png. Uses the bar case's renderer.
Parts are stand-ins from frame.py; cables are drawn on top of the render."""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '..', 'bar-sleeve-case', 'src'))
import numpy as np
from PIL import ImageDraw
import manifold3d
from manifold3d import Manifold
import rend as R
import frame as F

OUT = os.path.join(HERE, '..', 'img', 'guide'); os.makedirs(OUT, exist_ok=True)
ONLY = sys.argv[1:]
R.MATS.update(petg=('plain', (0.055, 0.055, 0.06), 0.06, 30, 0.01), pcb=('plain', (0.05, 0.07, 0.30), 0.08, 30, 0.0),
              part=('plain', (0.55, 0.56, 0.58), 0.25, 50, 0.05), conn=('plain', (0.82, 0.82, 0.80), 0.05, 20, 0.0),
              hi=('plain', (0.98, 0.42, 0.06), 0.05, 20, 0.0), table=('plain', (0.86, 0.85, 0.82), 0.0, 5, 0.0),
              wall=('plain', (0.90, 0.895, 0.875), 0.0, 5, 0.0), cable=('plain', (0.08, 0.08, 0.08), 0.05, 20, 0.0))
ORANGE, SIZE = (225, 95, 10), (1100, 760)

# ---- placements: world = T @ frame coordinates
def T_back_up(dx=0.0, lift=0.0):        # lying face down: you look at the back; the frame's top edge is away from you
    M = np.eye(4); M[:3, :3] = [[-1, 0, 0], [0, 0, 1], [0, 1, 0]]; M[:3, 3] = [dx, 0, lift]; return M
def T_front_up(dx=0.0, lift=0.0):       # lying on its back: you look at the side that faces the panel / the LEDs
    M = np.eye(4); M[:3, :3] = [[1, 0, 0], [0, 0, 1], [0, -1, 0]]; M[:3, 3] = [dx, 0, lift]; return M
def W(T, p): return T[:3, :3] @ np.array(p, float) + T[:3, 3]

# ---- parts
dif, mat, bf, slab = F.diffuser(), F.mat(), F.back_frame(), F.panel_slab()
plug, cable = F.usb_plug()
ux, uz = F.s3_xz(0, F.S3_USB_BY)
cable = cable ^ F.box(-200, 200, 0, 99, -150, 200)
hdr = F.s3_box(52.4, 61.9, 8.3, 36.2, F.Y_S3C - F.HDR_H, F.Y_S3C)
s3 = F.s3_parts()
hx, hz = F.HDR_IN; px, pz = F.HDR_PWR
conns = F.box(hx - 4.5, hx + 4.5, F.Y_PB - 1, F.Y_PB + 5, hz - 15, hz + 15) + F.box(px - 5, px + 5, F.Y_PB - 1, F.Y_PB + 5, pz - 9, pz + 9)
arrow = F.box(-3, 3, F.Y_PB, F.Y_PB + 0.8, -30, 8) + Manifold.hull(F.box(-12, 12, F.Y_PB, F.Y_PB + 0.8, 8, 8.5) + F.box(-0.5, 0.5, F.Y_PB, F.Y_PB + 0.8, 29, 30))
inserts = Manifold.batch_boolean([F.cyl_y(sx * F.CORNER, sz * F.CORNER, F.MAT_D - 6, F.MAT_D, 4.8) for sx in (-1, 1) for sz in (-1, 1)], manifold3d.OpType.Add)
def screw(x, z, y_head, length, d=3.0, head=5.6, toward=-1):
    """head at y_head, shank toward -y (toward=-1) or +y"""
    a, b = (y_head - length, y_head) if toward < 0 else (y_head, y_head + length)
    hb = (y_head, y_head + 2.4) if toward < 0 else (y_head - 2.4, y_head)
    return F.cyl_y(x, z, a, b, d) + F.cyl_y(x, z, hb[0], hb[1], head)
ADD = manifold3d.OpType.Add
post_screws = Manifold.batch_boolean([screw(*F.INSERTS[k], F.Y_PB + F.POST_GAP + F.SEAT_T, 8) for k in F.PICKUPS], ADD)
mat_screws = Manifold.batch_boolean([screw(sx * F.CORNER, sz * F.CORNER, F.MAT_D + 4, 10, head=5.5) for sx in (-1, 1) for sz in (-1, 1)], ADD)
s3_screws = Manifold.batch_boolean([screw(*F.s3_xz(bx, by), F.Y_S3C, 8, d=2.5, head=4.5, toward=1) for bx, by in F.S3_HOLES_B], ADD)

def P(name, m, mt, T, **kw): return R.Part(name, m, mt, T=T, **kw)
def panel_set(T, with_dif=True):
    out = [P('panel', slab, 'panel', T), P('conns', conns, 'conn', T), P('arrow', arrow, 'hi', T)]
    return out + ([P('diffuser', dif, 'diffuser', T)] if with_dif else [])
def s3_set(T, plugged=False):
    out = [P('s3', s3['pcb'], 'pcb', T), P('hdr', hdr, 'black', T), P('posts', s3['posts'], 'steel', T), P('usb', s3['usb'], 'steel', T), P('sock', s3['sock'], 'black', T)]
    return out + ([P('plug', plug, 'cable', T), P('cable', cable, 'cable', T)] if plugged else [])
def mat_part(T): return P('mat', mat, 'walnut', T, axis=(0, 0, 1), seed=3)
def table(z=0.0): return R.Part('table', F.box(-700, 700, -500, 600, z - 10, z - 0.05), 'table')

def cam(eye=(0.42, -1.0, 0.95), target=(0, 0, 25), dist=780):
    v = np.array(eye, float); v /= np.linalg.norm(v)
    return R.Cam(R.look_at(np.array(target, float) + dist * v, target), SIZE, yfov=0.42)

def callout(d, c, wp, text, dx, dy, f):
    x, y = c.project(wp); tx, ty = x + dx, y + dy
    hw = d.textlength(text, font=f) / 2 + 14
    tx = min(max(tx, hw), SIZE[0] - hw); ty = min(max(ty, 26), SIZE[1] - 26)
    d.line([x, y, tx, ty], fill=ORANGE, width=3); d.ellipse([x - 6, y - 6, x + 6, y + 6], fill=ORANGE)
    R.label(d, (tx, ty), text, f, anchor='mm')

def wire(d, c, pts, fill, width):
    xy = [tuple(c.project(p)) for p in pts]; d.line(xy, fill=fill, width=width, joint='curve')

def shot(n, parts, c, labels=(), wires=(), **kw):
    if ONLY and str(n) not in ONLY: return
    img = R.Scene(parts).render(c, ground=False, lit=False, **kw)
    d = ImageDraw.Draw(img); f = R.font(24)
    for pts, fill, width in wires: wire(d, c, pts, fill, width)
    for wp, text, dx, dy in labels: callout(d, c, wp, text, dx, dy, f)
    img.save(os.path.join(OUT, 'step-%02d.png' % n)); print('step', n)

B0 = T_back_up()
# 1 inserts
Ti = T_back_up(lift=32)
shot(1, [table(), mat_part(B0), P('ins', inserts, 'hi', Ti)], cam(),
     [(W(Ti, (F.CORNER, F.MAT_D, F.CORNER)), 'Heat-set insert in each back corner, flush', 120, -120),
      (W(B0, (ux, F.MAT_D, -F.MAT_HALF)), 'Cable notch = bottom edge', 150, 60)])
# 2 diffuser onto the panel (LED face up)
Fp = T_front_up(lift=F.Y_PB); Fd = T_front_up(lift=F.Y_PB + 42)
shot(2, [table(), P('panel', slab, 'panel', Fp), P('diffuser', dif, 'diffuser', Fd)], cam(),
     [(W(Fd, (-97, 4, -97)), 'Diffuser, white face up: press down until all four sides snap', 60, 120)])
# 3 panel into the mat
Tp = T_back_up(lift=48)
shot(3, [table(), mat_part(B0)] + panel_set(Tp), cam(target=(0, 0, 35)),
     [(W(Tp, (0, F.Y_PB, 29)), "Panel's arrows point to the top edge", -230, 110),
      (W(Tp, (hx, F.Y_PB + 5, hz)), 'Data-in header ends up top-left', 60, -130),
      (W(B0, (ux, F.MAT_D, -F.MAT_HALF)), 'Cable notch toward you', 170, 50)])
# 4 S3 onto the back frame (the side that faces the panel is up)
Fb = T_front_up(lift=F.Y_WALL); Fs = T_front_up(lift=F.Y_WALL + 28); Fsc = T_front_up(lift=F.Y_WALL + 50)
c4 = cam(target=(0, -20, 20), dist=640)
ix, iz = F.s3_xz(*F.S3_IDC_B)
shot(4, [table(), P('back', bf, 'petg', Fb)] + s3_set(Fs) + [P('scr', s3_screws, 'hi', Fsc)], c4,
     [(W(Fs, (ux, F.Y_S3C - 3, uz)), 'USB-C toward the cable-tie tab', 210, 70),
      (W(Fb, (ix + 16, F.Y_BF, iz)), 'Socket under the board drops into this window', 250, -60),
      (W(Fsc, (*F.s3_xz(*F.S3_HOLES_B[1])[:1], F.Y_S3C - 2.4, F.s3_xz(*F.S3_HOLES_B[1])[1])), '4x M2.5x8', -180, -60)])
# 5 USB-C and the cable tie
Fs0 = T_front_up(lift=F.Y_WALL)
shot(5, [table(), P('back', bf, 'petg', Fb)] + s3_set(Fs0, plugged=True), c4,
     [(W(Fs0, (ux, F.Y_S3C - 5, uz - 12)), 'Plug in USB-C now', 220, -30),
      (W(Fs0, (ux, F.Y_S3C - 3, -88)), 'Cable on the saddle; tie through the two slots', 260, 60)])
# 6 ribbon and power lead, opened like a book
DX = 122
Bm = T_back_up(dx=-DX); Fb2 = T_front_up(dx=DX, lift=F.Y_WALL)
c6 = cam(eye=(0.0, -1.0, 1.15), target=(0, 0, 10), dist=1020)
a = W(Bm, (hx, F.Y_PB + 5, hz)); b = W(Fb2, (ix, F.Y_S3C - F.HDR_H, iz)); mid = (a + b) / 2 + np.array([0, 30, 45])
pa = W(Bm, (px, F.Y_PB + 5, pz)); pb = W(Fb2, (F.s3_xz(58.3, 4.4)[0], F.Y_S3C - 3, F.s3_xz(58.3, 4.4)[1])); pm = (pa + pb) / 2 + np.array([0, 75, 45])
pb2 = W(Fb2, (F.s3_xz(58.3, 40.1)[0], F.Y_S3C - 3, F.s3_xz(58.3, 40.1)[1]))
shot(6, [table(), mat_part(Bm)] + panel_set(Bm) + [P('back', bf, 'petg', Fb2)] + s3_set(Fb2, plugged=True), c6,
     [(mid, 'Ribbon: panel data-in to the S3 header', 0, -110), (pm, 'Power lead to the two screw posts (+ and -)', -40, -190)],
     wires=[([a, mid, b], (150, 150, 155), 16), ([pa, pm, pb], (200, 30, 30), 5), ([pa + [0, 6, 0], pm + [0, 8, 0], pb2], (30, 30, 30), 5)])
# 7 close it
Tb = T_back_up(lift=62)
shot(7, [table(), mat_part(B0)] + panel_set(B0) + [P('back', bf, 'petg', Tb), P('cable', cable, 'cable', Tb)], cam(target=(0, 0, 45), dist=820),
     [(W(Tb, (0, F.MAT_D - 3, F.BORE_HALF - 2)), 'Tabs drop into the mat opening', 230, -70),
      (W(Tb, (ux, F.Y_S3C, -110)), 'Cable into the notch', 190, 60)])
# 8 screws
Tsc = T_back_up(lift=34)
k2 = F.PICKUPS[1]
shot(8, [table(), mat_part(B0)] + panel_set(B0) + [P('back', bf, 'petg', B0), P('cable', cable, 'cable', B0), P('ps', post_screws, 'hi', Tsc), P('ms', mat_screws, 'hi', Tsc)],
     cam(target=(0, 0, 35)),
     [(W(Tsc, (F.INSERTS[k2][0], F.Y_PB + 6, F.INSERTS[k2][1])), '4x M3x8 down the post bores', 170, -120),
      (W(Tsc, (-F.CORNER, F.MAT_D + 6, -F.CORNER)), '4x M3x10 at the corners', 150, 80)])
# 9 hang
off = np.eye(4); off[:3, 3] = [0, -110, F.KEY_TRAVEL]
wall = R.Part('wall', F.box(-700, 700, F.Y_WALL, F.Y_WALL + 14, -700, 600), 'wall')
wsc = Manifold.batch_boolean([screw(sx * F.KEY_X, F.KEY_Z + F.KEY_TRAVEL, F.Y_WALL - 3 - 2.4, 30, d=4.2, head=8.4, toward=1) for sx in (-1, 1)], ADD)
v10 = np.array([0.95, -0.50, 0.42]); v10 /= np.linalg.norm(v10)
c10 = R.Cam(R.look_at(np.array([0, -20, 20.0]) + 1050 * v10, (0, -20, 20)), SIZE, yfov=0.42)
shot(9, [wall, R.Part('ws', wsc, 'hi'), P('mat', mat, 'walnut', off, axis=(0, 0, 1), seed=3), P('dif', dif, 'diffuser', off), P('panel', slab, 'panel', off), P('back', bf, 'petg', off), P('cable', cable, 'cable', off)], c10,
     [((F.KEY_X, F.Y_WALL - 6, F.KEY_Z + F.KEY_TRAVEL), 'Two screws 116 mm apart, heads 3 mm off the wall', 60, -150),
      ((F.MAT_HALF, -110 + F.MAT_D, -60), 'Onto the screws, then slide down 12 mm', 120, 150)])
