"""Key frames for the product page, rendered from the case CAD (the P3 V6 and the 128 P3 V6):

    python3 render_site.py <out dir> [shot ...] [--small]

Each shot is one 1440 x 900 PNG on a flat background in one of the shell colours, so a page can lay text straight over
it. No shot names: all of them. --small renders 720 x 450 without supersampling, for checking a camera quickly.
Needs pyrender on EGL (headless), like the other render_*.py, and the 128's chassis frames in ../stl/p3x2-v6/frames.

What differs from the build renders (render_v6p3.py, render_v6p3x2.py):
- the shell is a plain matte colour from PAL (Bambu PLA Matte's listed hex), not walnut;
- the face is a glossy near-black sheet, darker than any shell, as behind smoke acrylic: lit cells are solid squares
  on the P3's 3 mm pitch with little bloom, and a soft reflection is painted across it (rend.py's own diffuser_face
  draws the P4's 4 mm window on a white face);
- the screens are the design mockups in docs/board, read back one colour per LED, so they are pictures of screens and
  not firmware output.
Nothing here is a build drawing: no labels, no sections."""
import os, sys, math

ARGS = [a for a in sys.argv[1:] if not a.startswith('--')]
SMALL = '--small' in sys.argv
OUT = ARGS[0] if ARGS else '.'
WHICH = ARGS[1:]
HERE = os.path.dirname(os.path.abspath(__file__))
STL128 = os.path.join(HERE, '..', 'stl', 'p3x2-v6')
DOCS = os.path.join(HERE, '..', '..', '..', 'docs', 'board')
sys.argv = [sys.argv[0], STL128, '--chassis']       # v6p3x2 reads its stage from argv when it is imported

import numpy as np
import trimesh
from PIL import Image
from manifold3d import Manifold, Mesh
import rend as R
import v6p3 as M
import knob as KN

os.makedirs(OUT, exist_ok=True)
SIZE = (720, 450) if SMALL else (1440, 900)
SS = 1 if SMALL else 2
PITCH, ROWS = 3.0, 32
SHEEN = 0.026                                        # the brightest the reflection gets (linear)
GLOW = 0.3                                           # behind acrylic the cells stay crisp: a little bloom, no haze

# Bambu PLA Matte, by its listed hex (the six shells), and a neutral grey for the frames that show the inside
PAL = dict(charcoal='#1B1B1D', green='#68724D', blue='#042F56', chocolate='#4D3324', caramel='#AE835B', red='#BB3D43',
           grey='#D5D8DC')
R.MATS.update(
    petg=('plain', (0.16, 0.16, 0.175), 0.06, 40, 0.008),
    screw=('plain', (0.035, 0.035, 0.04), 0.30, 70, 0.05),
    pcb=('plain', (0.08, 0.36, 0.24), 0.05, 30, 0.0),
    brass=('plain', (0.72, 0.58, 0.28), 0.30, 60, 0.08),
    diffuser=('diffuser', (0.010, 0.010, 0.012), 0.55, 260, 0.012),     # the face behind dark acrylic: near black, glossy
)


def rgb(h):
    return tuple(int(h[i:i + 2], 16) / 255.0 for i in (1, 3, 5))


def frame(rel):
    """a mockup PNG (round LEDs, any scale) back to one colour per LED: (32, cols, 3) in 0..1"""
    a = np.asarray(Image.open(os.path.join(DOCS, rel)).convert('RGB')).astype(np.float32)
    s = a.shape[0] // ROWS
    cols = a.shape[1] // s
    out = np.zeros((ROWS, cols, 3), np.float32)
    for y in range(ROWS):
        for x in range(cols):
            c = a[y * s:(y + 1) * s, x * s:(x + 1) * s].reshape(-1, 3)
            out[y, x] = c[c.sum(1).argmax()]
    out[out.sum(2) < 70] = 0                         # the mockups' unlit LEDs are dark grey: off
    return out / 255.0


SCREENS = dict(
    trains='previews/mock-transit-weather.png',
    alert='previews/mock-transit-alert.png',
    weather='mockups/weather/1-hourly-bars.png',
    wide='mockups/w128/chrono.png',
    radar='mockups/w128/radar-p2-city.png',
)
_FR = {}
FACE = dict(f=None, x0=-96.0)                        # the frame on the face now, and its left edge (case x)


def screen(name):
    if name == 'off':
        return np.zeros((ROWS, 128, 3), np.float32)
    if name not in _FR:
        _FR[name] = frame(SCREENS[name])
    return _FR[name]


def face(Pl, Nl, base, lit):
    """rend.diffuser_face for these renders: a dark face, lit cells as solid squares"""
    x, z = Pl[:, 0], Pl[:, 2]
    f = FACE['f']
    cols = f.shape[1]
    front = Nl[:, 1] < -0.7
    fi = (x - FACE['x0']) / PITCH
    fj = (M.ZC + ROWS * PITCH / 2 - z) / PITCH
    i = np.floor(fi).astype(np.int32); j = np.floor(fj).astype(np.int32)
    inwin = front & (i >= 0) & (i < cols) & (j >= 0) & (j < ROWS)
    m = np.maximum(np.abs(fi - i - 0.5), np.abs(fj - j - 0.5)) * PITCH
    cell = np.clip((1.36 - m) / 0.10, 0, 1)          # 2.7 mm squares, a hair of grid between them
    alb = np.tile(base, (len(x), 1)).astype(np.float32)
    c = f[np.clip(j, 0, ROWS - 1), np.clip(i, 0, cols - 1)]
    on = inwin & (c.max(1) > 0.08) & lit
    em = R.s2l(np.clip(c, 0, 1)).astype(np.float32)
    mask = np.where(on, cell * 0.97, 0).astype(np.float32)
    # a gloss cue: two soft diagonal bands of reflected light across the sheet, painted on (rend.py has no mirror)
    t = (x - FACE['x0']) / (ROWS * PITCH) * 0.5 + (z - M.ZC) / (ROWS * PITCH) * 0.5
    band = np.exp(-((t - 0.62) / 0.085) ** 2) + 0.45 * np.exp(-((t - 0.86) / 0.03) ** 2)
    sheen = np.where(front, SHEEN * band, 0).astype(np.float32)
    em = np.where(on[:, None], em, sheen[:, None])
    mask = np.where(on, mask, np.where(front, 0.9 * np.clip(band, 0, 1), 0)).astype(np.float32)
    return alb, em.astype(np.float32), mask


R.diffuser_face = face


def knob_at(kx, ky, h):
    t = trimesh.load(os.path.join(HERE, '..', 'stl', 'bar-knob.stl'))
    k = Manifold(Mesh(vert_properties=np.asarray(t.vertices, np.float32), tri_verts=np.asarray(t.faces, np.uint32)))
    b = k.bounding_box()
    return k.translate([kx - (b[0] + b[3]) / 2, ky - (b[1] + b[4]) / 2, h + KN.SKIRT_Z - b[2]])


# ------------------------------------------------------------------ the two models (built when first asked for)
_M = {}


def single():
    if 'p3' not in _M:
        P = M.build()
        enc = dict(shaft=M.cyl_z(0, M.KY, M.H + 6.0, M.H + KN.TIP_Z, 6.0),
                   nut=Manifold.cylinder(2.2, 11.0 / math.sqrt(3), 11.0 / math.sqrt(3), 6).translate([0, M.KY, M.H + M.CO.FL_T])
                   - M.cyl_z(0, M.KY, M.H, M.H + 9, 7.0))
        enc = {k: M.at_knob(m) for k, m in enc.items()}
        ps = []

        def add(name, m, mat, grp):
            p = R.Part(name, m, mat); p.grp = grp; ps.append(p)
        add('sleeve', P['sleeve'], 'shell', 'sleeve')
        add('chassis', P['chassis'], 'petg', 'chassis')
        add('panel', P['panel'], 'panel', 'panel')
        add('standoffs', P['standoffs'], 'brass', 'panel')
        add('s3', P['s3'], 'pcb', 'chassis')
        add('diffuser', P['diffuser'], 'diffuser', 'sleeve')
        add('encoder', P['encoder'], 'pcb', 'enc')
        add('enc_shaft', enc['shaft'], 'steel', 'enc')
        add('nut', enc['nut'], 'steel', 'nut')
        add('collar', P['collar'], 'ring', 'collar')
        add('knob', knob_at(M.KX, M.KY, M.H), 'knob', 'knob')
        add('under', P['screws']['under'], 'screw', 'sleeve')
        add('back', P['screws']['back'], 'screw', 'chassis')
        _M['p3'] = dict(parts=ps, x0=-96.0, centre=np.array([0, M.D / 2, M.H / 2]))
    return _M['p3']


def wide():
    if 'p3x2' not in _M:
        import v6p3x2 as W
        P = W.build(os.path.join(STL128, 'frames'))
        b = P['panel'].bounding_box()
        ps = []

        def add(name, m, mat):
            if not m.is_empty():
                p = R.Part(name, m, mat); p.grp = name; ps.append(p)
        add('sleeve_a', P['sleeve_a'], 'shell'); add('sleeve_b', P['sleeve_b'], 'shell'); add('keys', P['keys'], 'shell')
        add('chassis_a', P['chassis_a'], 'petg'); add('chassis_b', P['chassis_b'], 'petg')
        add('panel', P['panel'], 'panel'); add('diffuser', P['diffuser'], 'diffuser')
        add('collar', P['collar'], 'ring'); add('knob', knob_at(W.S.KX + W.PANEL_CX, W.KY, W.H), 'knob')
        _M['p3x2'] = dict(parts=ps, x0=(b[0] + b[3]) / 2 - 64 * PITCH, centre=np.array([0, W.D / 2, W.H / 2]))
    return _M['p3x2']


def on_plinth(ps, tilt=12.0):
    """the single on its desk plinth (plinth_v6.py): the case's parts moved onto it, the plinth, and the floor's height"""
    import plinth_v6 as PL
    wb, T, _own, _info = PL.build(tilt)
    T4 = np.vstack([np.array(T, float), [0, 0, 0, 1]])
    pl = R.Part('plinth', wb, 'petg'); pl.grp = 'plinth'
    return [p.moved(T=T4) for p in ps] + [pl], wb.bounding_box()[2]


# ------------------------------------------------------------------ shots
def shot(name, model, shell, ground, eye, dist, target=(0, 0, 0), scr='trains', off=None, floor=True, flip=False, plinth=False):
    """eye: the direction from the target to the camera; target: an offset from the case's centre (mm).
    off: {part group: (dx, dy, dz)} for the frames where it comes apart; floor: a shadow under it."""
    m = wide() if model == 'p3x2' else single()
    R.MATS['shell'] = ('plain', rgb(PAL[shell]), 0.025, 10, 0.004)
    R.BG_LIN = R.s2l(np.array(rgb(PAL[ground])))     # rend.py paints the background and the floor from this
    FACE['f'], FACE['x0'] = screen(scr), m['x0']
    ps, gz = list(m['parts']), -0.3
    if off:
        ps = [p.moved(offset=off.get(p.grp, (0, 0, 0))) for p in ps]
    if plinth:
        ps, z0 = on_plinth(ps); gz = z0 - 0.3
    e = np.array(eye, float); e /= np.linalg.norm(e)
    t = m['centre'] + np.array(target, float)
    cam = R.Cam(R.look_at(t + dist * e, t), SIZE, yfov=0.42)
    sc = R.Scene(ps, ground=gz) if floor else R.Scene(ps)
    im = sc.render(cam, ss=SS, ground=floor, flip=flip, glow=GLOW)
    p = os.path.join(OUT, f'site-{name}.png')
    im.save(p)
    print('wrote', p, flush=True)


HERO = (-0.55, -1.3, 0.28)                           # the three-quarter view the page opens and closes on
KNOB_T = (M.KX + 16, M.KY - M.D / 2 - 14, M.H / 2 + 24)
APART = dict(panel=(0, 120, 0), chassis=(0, 250, 0), enc=(0, 250, 0), collar=(0, 0, 34), nut=(0, 0, 50), knob=(0, 0, 74))
SLID = dict(chassis=(0, 70, 0), enc=(0, 70, 0))
SHOTS = dict(
    hero=dict(model='p3', shell='charcoal', ground='green', eye=HERO, dist=640),
    side=dict(model='p3', shell='charcoal', ground='caramel', eye=(-1.35, -0.62, 0.34), dist=600),
    knob=dict(model='p3', shell='charcoal', ground='red', eye=(0.42, -1.0, 0.92), dist=380, target=KNOB_T, scr='weather'),
    alert=dict(model='p3', shell='charcoal', ground='caramel', eye=(-0.22, -1.0, 0.07), dist=500, target=(-78, 0, 6), scr='alert'),
    half=dict(model='p3', shell='charcoal', ground='grey', eye=(-1.15, -0.55, 0.62), dist=820, target=(0, 40, 0), off=SLID),
    open=dict(model='p3', shell='charcoal', ground='grey', eye=(-1.15, -0.55, 0.62), dist=1080, target=(0, 125, 12), off=APART,
              floor=False, scr='off'),
    back=dict(model='p3', shell='red', ground='charcoal', eye=(0.85, 1.25, 0.5), dist=640, flip=True),
    desk=dict(model='p3', shell='green', ground='chocolate', eye=(-0.85, -1.2, 0.34), dist=640, target=(0, 5.5, 5.35), plinth=True),
    wide=dict(model='p3x2', shell='caramel', ground='blue', eye=(-0.5, -1.3, 0.26), dist=1020, scr='wide'),
    radar=dict(model='p3x2', shell='caramel', ground='blue', eye=(0.62, -1.25, 0.3), dist=1020, scr='radar'),
)
# the hero view once per shell, each on a ground it stands out against (charcoal's is the hero itself)
for _shell, _ground in (('green', 'chocolate'), ('blue', 'caramel'), ('chocolate', 'caramel'), ('caramel', 'blue'), ('red', 'charcoal')):
    SHOTS[f'color-{_shell}'] = dict(model='p3', shell=_shell, ground=_ground, eye=HERO, dist=640)

if __name__ == '__main__':
    bad = [w for w in WHICH if w not in SHOTS]
    if bad:
        sys.exit(f'unknown shot: {", ".join(bad)} (have: {", ".join(SHOTS)})')
    for name in (WHICH or SHOTS):
        shot(name, **SHOTS[name])
