"""Renders of the 128 P3 V6 (v6p3x2.py):  python3 render_v6p3x2.py <stl dir from v6p3x2.py> <out dir>
Writes p3x2v6-1-closed.png, -2-apart.png, -3-joint.png, -4-diffuser-seam.png (img/p3x2-v6-*.png are these)."""
import os, sys, math
STL, OUT = sys.argv[1], sys.argv[2]
sys.argv = [sys.argv[0], STL, '--chassis']          # v6p3x2's chassis stage (the panel frame), its frames from STL/frames
import numpy as np
import trimesh
from manifold3d import Manifold, Mesh
import rend as R
import v6p3x2 as M
from v6p3x2 import S, box, cyl_z, DR, H, D, ZC, KY, CO
import knob as KN

os.makedirs(OUT, exist_ok=True)
CENTRE = np.array([0, D / 2, H / 2])
R.MATS.update(
    petg=('plain', (0.30, 0.30, 0.325), 0.06, 40, 0.008),
    screw=('plain', (0.035, 0.035, 0.04), 0.30, 70, 0.05),
    pcb=('plain', (0.08, 0.36, 0.24), 0.05, 30, 0.0),
    brass=('plain', (0.72, 0.58, 0.28), 0.30, 60, 0.08),
    new=('plain', (0.93, 0.50, 0.10), 0.04, 30, 0.0),
)
P = M.build(f'{STL}/frames')
_pb = P['panel'].bounding_box()
R.set_face(pitch=3.0, zc=ZC, x0=(_pb[0] + _pb[3]) / 2 - 192.0, name='wide-morse')   # two P3 panels: 128 x 32 at 3 mm
KX = S.KX + M.PANEL_CX
here = os.path.dirname(os.path.abspath(__file__))
t = trimesh.load(os.path.join(here, '..', 'stl', 'bar-knob.stl'))
KNOB = Manifold(Mesh(vert_properties=np.asarray(t.vertices, np.float32), tri_verts=np.asarray(t.faces, np.uint32)))
b = KNOB.bounding_box()
KNOB = KNOB.translate([KX - (b[0] + b[3]) / 2, KY - (b[1] + b[4]) / 2, H + KN.SKIRT_Z - b[2]])


def parts(sleeve=True, chassis=True, inside=True, knob=True, screws=True, clip=None, tongue_new=False):
    out = []

    def add(name, m, mat, grp, **kw):
        if clip is not None:
            m = m ^ clip
        if m.is_empty():
            return
        p = R.Part(name, m, mat, **kw); p.grp = grp
        out.append(p)
    if sleeve:
        add('sleeve_a', P['sleeve_a'], 'walnut', 'sleeve_a', seed=1)
        add('sleeve_b', P['sleeve_b'], 'walnut', 'sleeve_b', seed=2)
        add('keys', P['keys'], 'new', 'sleeve_b')
    if chassis:
        if tongue_new:
            add('chassis_a', P['chassis_a'] - P['joint_add'], 'petg', 'chassis')
            add('tongues', P['chassis_a'] ^ P['joint_add'], 'new', 'chassis')
        else:
            add('chassis_a', P['chassis_a'], 'petg', 'chassis')
        add('chassis_b', P['chassis_b'], 'petg', 'chassis')
        add('s3', P['s3'], 'pcb', 'chassis')
    if inside:
        add('panel', P['panel'], 'panel', 'panel')
        add('standoffs', P['standoffs'], 'brass', 'panel')
        add('splice', P['splice'], 'new', 'panel')
        add('diffuser', P['diffuser'], 'diffuser', 'panel')
    if knob:
        add('encoder', P['encoder'], 'pcb', 'enc')
        add('collar', P['collar'], 'ring', 'collar')
        add('knob', KNOB, 'knob', 'knob')
    if screws:
        add('under', P['under'], 'screw', 'screws')
        add('joint', P['jscrews'], 'screw', 'chassis')
        if chassis:
            add('back', P['back'], 'screw', 'chassis')
            add('kn_screws', P['kn_screws'], 'screw', 'chassis')
    return out


def persp(eye_dir, size=(1700, 900), dist=1150, target=CENTRE, yfov=0.42):
    e = np.array(eye_dir, float); e /= np.linalg.norm(e)
    return R.Cam(R.look_at(np.array(target) + dist * e, target), size, yfov=yfov)


def ortho(direction, size, pxmm, target=CENTRE, up=(0, 0, 1)):
    d = np.array(direction, float)
    return R.Cam(R.look_at(np.array(target) + 900 * d, target, up), size, xmag=size[0] / pxmm / 2)


def annotate(img, cam, notes, fs=24):
    from PIL import ImageDraw
    d = ImageDraw.Draw(img)
    f = R.font(fs)
    for text, pt, (dx, dy), anchor in notes:
        x, y = cam.project(pt)
        tx, ty = x + dx, y + dy
        for col, w in ((R.BG, 7), (R.INK, 2)):
            d.line([x, y, tx, ty], fill=col, width=w)
        d.ellipse([x - 5, y - 5, x + 5, y + 5], fill=R.INK, outline=R.BG)
        R.label(d, (tx + (10 if anchor[0] == 'l' else -10 if anchor[0] == 'r' else 0), ty), text, f, anchor=anchor)
    return img


def save(img, name):
    p = os.path.join(OUT, name); img.save(p); print('wrote', p, flush=True)


def moved(ps, off):
    return [p.moved(offset=off.get(p.grp, (0, 0, 0))) for p in ps]


sc = R.Scene(parts(), ground=-0.3)
a = sc.render(persp((-0.6, -1.3, 0.45)))
b = sc.render(persp((0.7, 1.25, 0.5)), flip=True)
save(R.titled(R.stack([a, b]), '128 P3 V6: closed',
              f'{2 * P["sleeve_b"].bounding_box()[3]:.0f} x {H:.1f} x {D:.0f}. Two walnut halves, butted, their seam keys glued: a 0.5 x 45 deg V each side at the panel seam. Knob 45 mm from the right end.'), 'p3x2v6-1-closed.png')

off = dict(chassis=(0, 170, 0), sleeve_a=(-40, -60, 0), sleeve_b=(40, -60, 0), panel=(0, 40, 0), collar=(0, -60, 60), knob=(0, -60, 110), enc=(0, -60, -10), screws=(0, 0, -50))
sc = R.Scene(moved(parts(tongue_new=True), off))
cam = persp((-0.75, 1.0, 0.85), size=(1900, 1300), dist=1250, target=CENTRE + np.array([0, 60, 15]))
im = sc.render(cam, ground=False)
annotate(im, cam, [('walnut halves A and B, glued into one sleeve by their seam keys', (-120, -60, H), (-40, -150), 'mb'),
                   ('panel pair: splice plates on the inner inserts (orange), standoffs', (-60, 70, ZC + 40), (-260, -40), 'rm'),
                   ('chassis A + B, joined first: A\'s tongues (orange) inside B\'s walls, four screws', (10, 170 + 40, S.ZO1), (60, -170), 'lb')], fs=24)
save(R.titled(im, 'How it goes together',
              'The P3 V6\'s order with both halves at once: walnut face down, panel pair in, encoder into its collar (B), then the joined chassis; four screws from below.'), 'p3x2v6-2-apart.png')

# the joint: from above with the walnut off, and a section across the seam through a tongue screw
y0 = M.TONGUE_YS[0]
sc = R.Scene(parts(sleeve=False, knob=False, inside=True, tongue_new=True, clip=box(-45, 45, -50, 200, -50, 300)))
cam = persp((0.15, 0.55, 1.0), size=(1200, 1000), dist=230, target=np.array([0, 45, H - 8]), yfov=0.5)
a = sc.render(cam, ground=False)
annotate(a, cam, [('B\'s wall: two M3 x 10 flat heads (staggered), flush (the walnut covers them)', (M.CH_GAP / 2 + M.TONGUE_SCREWS[1][0], M.TONGUE_SCREWS[1][1], S.ZO1), (60, -170), 'lb'),
                  ('A\'s tongue (orange) under B\'s wall', (8, 31, S.ZIN1 - 3), (-150, 170), 'rt')], fs=22)
ps = parts(knob=False, clip=box(-30, 30, y0 - 0.25, y0 + 0.25, -50, 300))
sc2 = R.Scene(ps)
cam2 = ortho((0, -1, 0), (1300, 1000), 30.0, target=np.array([0, y0, H - 9]))
c = sc2.render(cam2, ground=False, crease=0.0)
annotate(c, cam2, [('walnut seam: butted, a 0.5 x 45 deg V each side', (0, y0, H - 0.3), (-120, -110), 'rb'),
                   ('chassis seam 0.3: A\'s tongue spans it under the walnut seam', (0, y0, S.ZIN1 - 3), (140, 150), 'lt'),
                   ('seam key (PLA, glued, orange) in both halves\' rebates', (-30, y0, H - 4.0 - 0.7), (-40, 120), 'lt'),
                   ('insert in the tongue', (M.CH_GAP / 2 + M.TONGUE_SCREWS[0][0], y0, S.ZIN1 - 4), (170, 60), 'lm')], fs=22)
save(R.titled(R.row([a, c]), 'The joint: tongues in the chassis, glued keys in the walnut',
              f'Left: from above, walnut off. Right: section {y0:g} mm back, through a tongue screw. The chassis carries the load; the keys hold the walnut flush.'), 'p3x2v6-3-joint.png')

# the knuckles: the back, walnut off, and a section through one
zk = M.KNUCKLES[0][0]
sc = R.Scene(parts(sleeve=False, knob=False, inside=False, tongue_new=True, clip=box(-45, 45, -50, 200, -50, 300)))
cam = persp((0.25, 1.0, 0.1), size=(1100, 1000), dist=260, target=np.array([0, D - 4, ZC]), yfov=0.5)
a = sc.render(cam, ground=False, flip=True)
annotate(a, cam, [('A\'s block in B\'s notch, one flat head, flush', (M.KN_SCREW_X, DR.Y1, zk), (140, 120), 'lt'),
                  ('the seam between the back plates', (0, DR.Y1, ZC), (-140, -60), 'rb')], fs=22)
ps = parts(sleeve=False, knob=False, inside=False, clip=box(-30, 30, -50, 200, zk - 0.25, zk + 0.25))
sc2 = R.Scene(ps)
cam2 = ortho((0, 0, 1), (1300, 1000), 42.0, target=np.array([2, DR.Y1 - 6, zk]), up=(0, 1, 0))
c = sc2.render(cam2, ground=False, crease=0.0)
annotate(c, cam2, [('A\'s block: on the print bed with the plate', (-4, DR.Y1 - 2, zk), (-120, 150), 'rt'),
                   ('B\'s bridge over it, the insert in its underside', (M.KN_SCREW_X + 3.5, M.KN_ROOF - 2.5, zk), (120, -150), 'lb')], fs=22)
save(R.titled(R.row([a, c]), 'The knuckles: the P4 V6\'s back joint',
              'Left: the back at the seam, walnut off. Right: section through the lower knuckle, seen from above (the back of the case at the top).'), 'p3x2v6-5-knuckles.png')

# the cleats: the back with both case cleats on, the wall cleat pulled away
cc, wc, CLT = M.cleats()
ps = parts(knob=True, inside=False) + [R.Part('cc', cc.translate([-M.PANEL_CX, 0, 0]) + cc.translate([M.PANEL_CX, 0, 0]), 'petg'),
                                        R.Part('wc', wc.translate([0, 45, -18]), 'new')]
sc = R.Scene(ps)
cam = persp((0.45, 1.3, 0.55), size=(1800, 1000), dist=980, target=CENTRE + np.array([0, 30, 0]))
a = sc.render(cam, ground=False, flip=True)
annotate(a, cam, [('wall cleat, 300 mm (orange here; prints black): 60 deg bevel, pockets, three wall screws', (-70, DR.Y1 + 45 + 12, 40), (-60, 150), 'mt'),
                  ('the stop, between the case cleats\' inner ends', (0, DR.Y1 + 45 + 8, CLT.ZB - 18 - 4), (120, -170), 'lb'),
                  ('two case cleats, one per chassis half', (M.PANEL_CX, DR.Y1 + 10, CLT.ZB + 8), (120, -120), 'lb')], fs=22)
save(R.titled(a, 'The cleats: the P4 V6\'s design',
              f'Lift {CLT.hook():.0f} mm to unhook (V5: 10). The stop keeps the bar from sliding along the wall cleat when a USB-C plug is pushed in.'), 'p3x2v6-6-cleats.png')

# the cable: the wall cleat from the wall side, the cable in its channel
R.MATS.update(cable=('plain', (0.85, 0.85, 0.82), 0.10, 40, 0.0))
ps = parts(knob=True, inside=False) + [R.Part('cc', cc.translate([-M.PANEL_CX, 0, 0]) + cc.translate([M.PANEL_CX, 0, 0]), 'petg'),
                                        R.Part('wc', wc, 'new'), R.Part('cable', M.cable(25.0), 'cable')]
sc = R.Scene(ps)
cam = persp((0.5, 1.3, 0.35), size=(1800, 1000), dist=820, target=CENTRE + np.array([20, 10, -10]))
a = sc.render(cam, ground=False, flip=True)
annotate(a, cam, [('from a right-angle plug in the right end', (M.PANEL_CX + 108, CLT.YW - 3, CLT.ZW0 + 8), (40, -200), 'mb'),
                  ('along the channel in the wall cleat\'s wall face (the wall closes it)', (90, CLT.YW, CLT.ZW0 + 8), (-40, -230), 'mb'),
                  ('down a slot in its floor: four to choose from', (25, CLT.YW, 12), (-160, 120), 'rt')], fs=22)
save(R.titled(a, 'The USB-C cable', 'Seen from the wall side (cable drawn pale, wall cleat orange). Behind the bar, into the wall cleat, down and out under the bar.'), 'p3x2v6-7-cable.png')

# the diffuser seam, from the front
R.set_face(zones=[(-1e9, 1e9, np.zeros((32, 128, 3), np.float32), R.FACE['zones'][0][3])], style='white')   # the printed diffuser, unlit: a drawing of the grid, not of a lit board
R.FACE['silver'] = None                                                # the part's own colour
sc = R.Scene(parts(chassis=False, knob=False, screws=False, clip=box(-14, 14, -50, 200, ZC - 12, ZC + 12)))
cam = ortho((0, -1, 0), (1200, 1000), 42.0, target=np.array([0, 10, ZC]))
a = sc.render(cam, ground=False, crease=0.0)
annotate(a, cam, [(f'each half ends in its own {M.panel.P["rib"]:g} mm grid wall: the seam rib is two walls, closed on both sides', (0, 12, ZC + 6), (40, -120), 'lb')], fs=22)
save(R.titled(a, 'The diffuser seam', 'Front view at the panel seam (walnut cut away above and below): no open or half cell either side.'), 'p3x2v6-4-diffuser-seam.png')
