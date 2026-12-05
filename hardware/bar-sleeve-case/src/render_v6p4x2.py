"""Renders of the 128 P4 V6 (v6p4x2.py):  python3 render_v6p4x2.py <out dir> [which ...]
which: closed parts back inside joint (default: all). Needs pyrender on EGL (headless) and rend.py.
Writes p4x2-v6-1-closed.png ... (img/p4x2-v6-*.png are these). V6P4X2_KNOB=0 draws the no-knob version (-noknob)."""
import os, sys, math
import numpy as np
from PIL import Image, ImageDraw
from manifold3d import Manifold
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import rend as R
import v6p4x2 as M
from v6p4x2 import box, H, D, HW, ZC, KY, DR, KNOB, KNOB_X, JOINTS, SEAMS, u

OUT = sys.argv[1] if len(sys.argv) > 1 else '.'
WHICH = sys.argv[2:] or ['closed', 'parts', 'back', 'inside', 'joint']
os.makedirs(OUT, exist_ok=True)
SUF = '' if KNOB else '-noknob'
CENTRE = np.array([0, D / 2, H / 2])
R.MATS.update(petgL=('plain', (0.30, 0.30, 0.325), 0.06, 40, 0.008), petgM=('plain', (0.37, 0.385, 0.42), 0.06, 40, 0.008),
              petgR=('plain', (0.44, 0.47, 0.53), 0.06, 40, 0.008), screw=('plain', (0.035, 0.035, 0.04), 0.30, 70, 0.05),
              pcb=('plain', (0.08, 0.36, 0.24), 0.05, 30, 0.0), brass=('plain', (0.72, 0.58, 0.28), 0.30, 60, 0.08),
              key=('plain', (0.93, 0.50, 0.10), 0.04, 30, 0.0), jack=('plain', (0.62, 0.63, 0.66), 0.35, 60, 0.10),
              diffuser=('diffuser', (0.66, 0.66, 0.65), 0.03, 30, 0.006))                  # the gray-over-white face
FRAME = np.asarray(Image.open(os.path.join(HERE, '..', 'site-screens', 'wide-trains.png')).convert('RGB')).astype(np.float32) / 255.0


def face(Pl, Nl, base, lit):
    """rend.diffuser_face for a 128 x 32 frame on 4 mm cells (a real frame from the board's reference renderer)"""
    x, z = Pl[:, 0], Pl[:, 2]
    fi = (x + 256.0) / 4.0; fj = (ZC + 64.0 - z) / 4.0
    i = np.floor(fi).astype(np.int32); j = np.floor(fj).astype(np.int32)
    inwin = (Nl[:, 1] < -0.7) & (i >= 0) & (i < 128) & (j >= 0) & (j < 32)
    m = np.maximum(np.abs(fi - i - 0.5), np.abs(fj - j - 0.5)) * 4.0
    cell = np.clip((1.95 - m) / 0.55, 0, 1); cell = cell * cell * (3 - 2 * cell)
    alb = np.tile(base, (len(x), 1)).astype(np.float32) * np.where(inwin, 1.0 - 0.035 * (1 - cell), 1.0)[:, None]
    em = np.zeros_like(alb); mask = np.zeros(len(x), np.float32)
    if lit:
        c = FRAME[np.clip(j, 0, 31), np.clip(i, 0, 127)]
        on = inwin & (c.max(1) > 0.05)
        em = R.s2l(np.clip(0.03 + 0.97 * c, 0, 1))
        mask = np.where(on, cell * (0.80 + 0.20 * np.clip(1 - m / 1.6, 0, 1)) * 0.96, 0).astype(np.float32)
    return alb, em.astype(np.float32), mask


R.diffuser_face = face
P = M.build()
CC, WC = M.cleats()
DIF_W = {k[0]: u(m for kk, m in P['diffuser'].items() if kk[0] == k[0] and kk[1] != 'black') for k in P['diffuser']}
DIF_B = {k[0]: m for k, m in P['diffuser'].items() if k[1] == 'black'}


def parts(skin=True, chassis=True, inside=True, front=True, knob=True, screws=True, colour=False, cleat=False, keys=False):
    out = []
    def add(name, m, mat, grp, **kw):
        if m is None or m.is_empty():
            return
        p = R.Part(name, m, mat, **kw); p.grp = grp
        out.append(p)
    if skin:
        for i, (k, m) in enumerate(P['skin'].items()):
            add(k, m, 'walnut', k, seed=i + 1)
    if keys:
        add('key_top', P['keys'][1], 'key', 'key_top'); add('key_bottom', P['keys'][-1], 'key', 'key_bottom')
    if chassis:
        for k, mat in (('left', 'petgL'), ('middle', 'petgM'), ('right', 'petgR')):
            add('chassis_' + k, P['chassis_' + k], mat if colour else 'black', 'c' + k[0])
    if inside:
        add('panel', P['panel'], 'panel', 'core'); add('standoffs', P['standoffs'], 'brass', 'core')
        add('s3', P['s3'], 'pcb', 'cr'); add('sensor', P['sensor'], 'pcb', 'cr'); add('jack', P['jack'], 'jack', 'cm')
        add('encoder', P.get('encoder'), 'steel', 'cr')
    if front:
        for k in 'amb':
            add('diffuser_' + k, DIF_W[k], 'diffuser', 'd' + k); add('grid_' + k, DIF_B[k], 'black', 'd' + k)
    if knob:
        add('ring', P.get('ring'), 'ring', 'knob'); add('knob', P.get('knob'), 'knob', 'knob')
    if screws:
        if skin:
            add('skin_screws', P['screws']['skin'], 'screw', 'screws'); add('knob_screws', P['screws']['knob'], 'screw', 'knob')
        if chassis:
            add('back_screws', P['screws']['back'], 'screw', 'screws')
    if cleat:
        add('case_cleat', CC, 'petgL' if colour else 'black', 'cleat')
    return out


def persp(eye_dir, size=(2200, 1000), dist=1120, target=CENTRE, yfov=0.42):
    e = np.array(eye_dir, float); e /= np.linalg.norm(e)
    return R.Cam(R.look_at(np.array(target) + dist * e, target), size, yfov=yfov)


def ortho(direction, size, pxmm, target=CENTRE, up=(0, 0, 1)):
    d = np.array(direction, float)
    return R.Cam(R.look_at(np.array(target) + 900 * d, target, up), size, xmag=size[0] / pxmm / 2)


def annotate(img, cam, notes, fs=26):
    d = ImageDraw.Draw(img); f = R.font(fs)
    for text, pt, (dx, dy), anchor in notes:
        x, y = cam.project(pt); tx, ty = x + dx, y + dy
        for col, w in ((R.BG, 7), (R.INK, 2)):
            d.line([x, y, tx, ty], fill=col, width=w)
        d.ellipse([x - 5, y - 5, x + 5, y + 5], fill=R.INK, outline=R.BG)
        R.label(d, (tx + (10 if anchor[0] == 'l' else -10 if anchor[0] == 'r' else 0), ty), text, f, anchor=anchor)
    return img


def save(img, name):
    p = os.path.join(OUT, f'p4x2-v6-{name}{SUF}.png')
    img.save(p); print('wrote', p, flush=True)


def moved(ps, off):
    return [p.moved(offset=off.get(p.grp, (0, 0, 0))) for p in ps]


b = (P['skin']['top_left'] + P['skin']['bottom_right']).bounding_box()
SIZE = f'{b[3] - b[0]:.0f} x {b[5] - b[2]:.0f} x {b[4] - b[1]:.0f} mm'
if 'closed' in WHICH:
    sc = R.Scene(parts(), ground=-0.3)
    a = sc.render(persp((-0.62, -1.3, 0.42)))
    cam = ortho((0, -1, 0), (2200, 760), 3.6)
    f = annotate(sc.render(cam, ground=False), cam, [('Centre joint', (0, 0, H - 2), (-40, -78), 'rm'), ('Diffuser seam', (SEAMS[1], 16, ZC + 66), (60, -64), 'lm'),
                                                    ('Diffuser seam', (SEAMS[0], 16, ZC + 66), (-60, -64), 'rm'), ('End line', (HW, 30, ZC), (-10, 96), 'rm')])
    cam = R.Cam(R.look_at(CENTRE + np.array([0, 0, 900.0]), CENTRE, (0, 1, 0)), (2200, 470), xmag=2200 / 3.6 / 2)
    notes = [('Flat head', (-M.XE, KY, H), (90, 70), 'lm'), ('Centre joint, no screw', (0, KY, H), (70, 70), 'lm')]
    notes += [('Knob', (KNOB_X, KY, H + 16), (-90, 70), 'rm')] if KNOB else [('Flat head', (M.XE, KY, H), (-90, 70), 'rm')]
    t = annotate(sc.render(cam, ground=False), cam, notes)
    save(R.titled(R.stack([a, f, t]), '128 P4 V6: closed' + ('' if KNOB else ', no knob'),
                  f'{SIZE}, {M.WALL:g} mm wall. Four walnut quarters, glued in pairs over a seam key; a {M.v6.SKIN_GAP:g} mm line round each end. Not printed.'), '1-closed')

if 'parts' in WHICH:
    off = dict(top_left=(-18, 0, 95), top_right=(18, 0, 95), bottom_left=(-18, 0, -95), bottom_right=(18, 0, -95), key_top=(0, 0, 60), key_bottom=(0, 0, -60),
               knob=(18, 0, 150), cl=(-30, 60, 0), cm=(0, 60, 0), cr=(30, 60, 0), da=(-22, -70, 0), dm=(0, -70, 0), db=(22, -70, 0), core=(0, -10, 0), screws=(0, 0, 0))
    ps = moved([p for p in parts(colour=True, keys=True) if p.grp != 'screws'], off)
    cam = persp((-0.62, -1.3, 0.8), size=(2200, 1500), dist=1560, target=CENTRE + np.array([0, 10, 0]))
    im = R.Scene(ps).render(cam, ground=False)
    save(R.titled(im, '128 P4 V6: the parts', 'Skin in four quarters and two seam keys (orange); chassis in three pieces; diffuser in three; two P4 panels on twelve standoffs.'), '2-parts')

if 'back' in WHICH:
    sc = R.Scene(parts(colour=True, cleat=True, front=False), ground=-0.3)
    a = sc.render(persp((0.55, 1.3, 0.45)), flip=True)
    cam = ortho((0, 1, 0), (2200, 760), 3.6)
    jx = M.JACK_X
    bk = annotate(sc.render(cam, ground=False, flip=True), cam, [('USB-C pocket', (jx, D, M.POCKET_Z0 + 20), (-70, 90), 'rm'), ('Joint', (JOINTS[0], D, ZC + 30), (60, -150), 'lm'),
                                                              ('Joint', (JOINTS[1], D, ZC + 30), (-60, -150), 'rm'), ('Case cleat', (0, D + 10, DR.CLEAT_ZTOP - 6), (0, -110), 'mm'),
                                                              ('Status light', (DR.S3_NEO[0], D, DR.S3_NEO[1]), (-70, 100), 'rm'), ('Boot', (DR.S3_BOOT[0], D, DR.S3_BOOT[1]), (-90, 50), 'rm')])
    save(R.titled(R.stack([a, bk]), '128 P4 V6: the back', 'Chassis pieces in three greys. The jack sits over the pocket, mouth down: the plug goes up into it and the cable leaves down the back.'), '3-back')

if 'inside' in WHICH:
    ps = parts(skin=False, front=False, knob=False, colour=True)
    ps = [p for p in ps if p.name not in ('panel', 'standoffs')]
    sc = R.Scene(ps)
    cam = ortho((0, -1, 0), (2200, 700), 3.9)
    notes = [('S3', (M.S3_XU + 30, 40, DR.S3_Z0 + 22), (40, 150), 'lm'), ('Jack on its shelf', (M.JACK_X, 55, M.POCKET_Z0 + M.POCKET_H + 16), (-60, 170), 'rm'),
             ('Tie loop', (M.TIE_X, 62, ZC + 31), (-80, -80), 'rm'), ('Ribbon hooks', (0, 60, ZC), (-90, 130), 'rm'), ('Sensor', (M.SN.SX if hasattr(M, 'SN') else 188.0, 46, ZC + 68), (-70, 70), 'rm')]
    notes += [('Encoder', (KNOB_X, 46, ZC + 68), (20, 110), 'lm')] if KNOB else []
    im = annotate(sc.render(cam, ground=False), cam, notes)
    b2 = R.Scene(ps).render(persp((-0.5, -1.3, 0.55), size=(2200, 900), dist=1150), ground=False)
    save(R.titled(R.stack([im, b2]), '128 P4 V6: inside the chassis', 'From the front, panels out. Twelve posts for the standoffs; the S3 on the right piece with its USB edge toward the jack.'), '4-inside')

if 'joint' in WHICH:
    off = dict(top_left=(-26, 0, 0), top_right=(26, 0, 0), key_top=(0, 0, -34))
    ps = moved([p for p in parts(chassis=False, inside=False, front=False, knob=False, screws=False, keys=True) if p.grp in off], off)
    sc = R.Scene(ps)
    cam = persp((0.9, -0.8, -0.75), size=(1500, 1000), dist=330, target=(0, 36, H - 14))
    im = annotate(sc.render(cam, ground=False), cam, [('Key', (0, 45, H - M.WALL - 34), (150, 90), 'lm'), ('Rebate', (-56, 45, H - M.WALL + 1), (-110, 130), 'rm'),
                                                    ('Land, left dry', (-26, 40, H - 0.6), (-150, -60), 'rm'), ('Hollow', (-26, 40, H - 2.5), (-170, 40), 'rm')])
    save(R.titled(im, '128 P4 V6: the centre joint', f'Seen from below and in front: the top quarters apart, the key under its rebate. Faces relieved {M.HOLLOW:g} except a {M.LAND:g} mm land; key {2 * M.KEY_HX:g} x {M.KEY_Y[1] - M.KEY_Y[0]:.0f} x {M.KEY_T:g}.'), '5-joint')
