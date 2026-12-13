"""Renders: python3 render.py. Uses the bar case's renderer (../../bar-sleeve-case/src/rend.py) as a library; writes ../img/frame.png."""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '..', 'bar-sleeve-case', 'src'))
import numpy as np
from PIL import ImageDraw
from manifold3d import Manifold
import rend as R
import frame as F

OUT = os.path.join(HERE, '..', 'img'); os.makedirs(OUT, exist_ok=True)
R.MATS.update(
    petg=('plain', (0.055, 0.055, 0.06), 0.06, 30, 0.01),
    pcb=('plain', (0.06, 0.06, 0.16), 0.08, 30, 0.0),
    part=('plain', (0.55, 0.56, 0.58), 0.25, 50, 0.05),
    wall=('plain', (0.90, 0.895, 0.875), 0.0, 5, 0.0),
    cable=('plain', (0.08, 0.08, 0.08), 0.05, 20, 0.0),
    ribbon=('plain', (0.62, 0.62, 0.64), 0.03, 20, 0.0))

# the lit face: a made-up abstract picture on the 64 x 64 grid (not real album art)
j, i = np.mgrid[0:64, 0:64].astype(np.float32)
ART = np.zeros((64, 64, 3), np.float32)
t = j / 63.0
ART[:] = np.array((0.10, 0.07, 0.36)) * (1 - t)[..., None] + np.array((0.86, 0.20, 0.42)) * t[..., None]
sun = np.clip((17.5 - np.hypot(i - 40, j - 26)) / 1.2, 0, 1)[..., None]
ART = ART * (1 - sun) + np.array((1.0, 0.72, 0.22)) * sun
for k, row in enumerate((44, 49, 54, 59)):
    ART = np.where(((j >= row) & (j < row + 2 + k // 2))[..., None], np.array((0.07, 0.05, 0.22)), ART)


def face64(Pl, Nl, base, lit):
    x, z = Pl[:, 0], Pl[:, 2]
    front = Nl[:, 1] < -0.7
    fi = (x + 96) / 3.0; fj = (96 - z) / 3.0
    ii = np.floor(fi).astype(np.int32); jj = np.floor(fj).astype(np.int32)
    inwin = front & (ii >= 0) & (ii < 64) & (jj >= 0) & (jj < 64)
    m = np.maximum(np.abs(fi - ii - 0.5), np.abs(fj - jj - 0.5)) * 3.0
    cell = np.clip((1.45 - m) / 0.42, 0, 1); cell = cell * cell * (3 - 2 * cell)
    alb = np.tile(base, (len(x), 1)).astype(np.float32)
    alb *= np.where(inwin, 1.0 - 0.035 * (1 - cell), 1.0)[:, None]
    em = np.zeros_like(alb); mask = np.zeros(len(x), np.float32)
    if lit:
        c = ART[np.clip(jj, 0, 63), np.clip(ii, 0, 63)]
        em = R.s2l(np.clip(0.03 + 0.97 * c, 0, 1))
        mask = np.where(inwin, cell * 0.96, 0).astype(np.float32)
    return alb, em.astype(np.float32), mask


R.diffuser_face = face64

dif, mat, bf, slab = F.diffuser(), F.mat(), F.back_frame(), F.panel_slab()
s3 = F.s3_parts(); plug, cable = F.usb_plug()


def parts(explode=0.0, wall=True, s3_on=True):
    e = explode
    P = [R.Part('mat', mat.translate([0, -3 * e, 0]), 'walnut', axis=(0, 0, 1), seed=3),
         R.Part('diffuser', dif.translate([0, -2 * e, 0]), 'diffuser'),
         R.Part('panel', slab.translate([0, -1 * e, 0]), 'panel'),
         R.Part('back', bf.translate([0, 0.0, 0]), 'petg')]
    if s3_on:
        P += [R.Part('s3', s3['pcb'], 'pcb'), R.Part('s3p', Manifold.batch_boolean([s3['comps'], s3['sock'], s3['idc']], __import__('manifold3d').OpType.Add), 'part'),
              R.Part('idc', s3['idc'], 'black'), R.Part('usb', plug, 'cable'), R.Part('cable', cable, 'cable')]
    if wall:
        P.append(R.Part('wall', F.box(-600, 600, F.Y_WALL, F.Y_WALL + 14, -600, 500), 'wall'))
    return P


def persp(eye_dir, target, size, dist=900, yfov=0.42):
    v = np.array(eye_dir, float); v /= np.linalg.norm(v)
    return R.Cam(R.look_at(np.array(target) + dist * v, target), size, yfov=yfov)


def ortho(direction, target, size, pxmm):
    return R.Cam(R.look_at(np.array(target) + 900 * np.array(direction, float), target), size, xmag=size[0] / pxmm / 2)


def cap(img, text):
    ImageDraw.Draw(img).text((22, img.height - 44), text, fill=R.GREY, font=R.font(22)); return img


# 1: on the wall, lit; 2: side to scale; 3: from behind, off the wall; 4: exploded
sc = R.Scene(parts())
hero = cap(sc.render(persp((-0.95, -1.15, 0.12), (0, 26, 0), (1040, 900)), ground=False), 'On the wall (made-up picture)')
side_cam = ortho((-1, 0, 0), (0, 26, 8), (520, 900), 2.8)
side = sc.render(side_cam, ground=False, lit=False)
d = ImageDraw.Draw(side); f = R.font(20)
for k, (text, y0, y1) in enumerate((('mat %g' % F.MAT_D, 0, F.MAT_D), ('back frame 12', F.MAT_D, F.Y_WALL), ('%g off the wall' % F.Y_WALL, 0, F.Y_WALL))):
    zt = F.MAT_HALF + 10 + k * 14
    (xa, ya), (xb, _) = side_cam.project((0, y0, zt)), side_cam.project((0, y1, zt))
    d.line([xa, ya, xb, ya], fill=R.INK, width=2)
    for xx in (xa, xb): d.line([xx, ya - 6, xx, ya + 6], fill=R.INK, width=2)
    d.text(((xa + xb) / 2, ya - 6), text, fill=R.INK, font=f, anchor='mb')
cap(side, 'Side, to scale')
sb = R.Scene(parts(wall=False))
back = cap(sb.render(persp((0.55, 1.25, 0.35), (0, 26, 0), (1040, 900), dist=880), ground=False, flip=True, lit=False), 'Back, off the wall: fence, keyholes, S3')
se = R.Scene(parts(explode=38, wall=False))
expl = cap(se.render(persp((-1.25, -0.9, 0.45), (0, -20, 0), (1040, 900), dist=1150), ground=False, lit=False), 'Exploded: mat, diffuser, panel, back frame')
R.titled(R.row([hero, side, back, expl]), 'Square frame, draft 4',
         'S3 sized from the Adafruit model; build-review fixes. 46.5 mm off the wall. Fit-checked in CAD; nothing printed or measured.').save(os.path.join(OUT, 'frame.png'))
print('wrote', os.path.join(OUT, 'frame.png'))
