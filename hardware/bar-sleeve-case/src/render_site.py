"""Key frames for the product page, rendered from the case CAD (the P3 V6 and the 128 P3 V6):

    python3 render_site.py <out dir> [shot ...] [--small]

Each shot is one 1440 x 900 PNG on a flat background, so a page can lay text straight over it. No shot names: all of
them. --small renders 720 x 450 without supersampling, for checking a camera quickly. Needs pyrender on EGL
(headless), like the other render_*.py, and the 128's chassis frames in ../stl/p3x2-v6/frames.

What differs from the build renders (render_v6p3.py, render_v6p3x2.py):
- the shell is a plain matte colour from PAL (Bambu PLA Matte's listed hex), not walnut, its collar the same colour and
  its knob the partner colour in KNOB; the grounds come from BRAND, the page's palette;
- the face is a glossy near-black sheet, darker than any shell, as behind smoke acrylic: lit cells are solid squares
  on the P3's 3 mm pitch with a little bloom, and a soft reflection is painted across it (rend.py's own diffuser_face
  draws the P4's 4 mm window on a white face);
- the rubber bumpers (3M SJ5312) are on the case's underside and the plinth's;
- the screens are ../site-screens/*.png, drawn by the board's reference renderer (node scripts/site-screens.js), so
  they are what the board shows for those payloads;
- a shot can hold several boards side by side, each with its own shell and screen.
Nothing here is a build drawing: no labels, no sections."""
import os, sys, math

ARGS = [a for a in sys.argv[1:] if not a.startswith('--')]
SMALL = '--small' in sys.argv
OUT = ARGS[0] if ARGS else '.'
WHICH = ARGS[1:]
HERE = os.path.dirname(os.path.abspath(__file__))
STL128 = os.path.join(HERE, '..', 'stl', 'p3x2-v6')
SCREENS = os.path.join(HERE, '..', 'site-screens')
sys.argv = [sys.argv[0], STL128, '--chassis']       # v6p3x2 reads its stage from argv when it is imported

import numpy as np
import trimesh
from PIL import Image
from manifold3d import Manifold, Mesh, OpType
import rend as R
import case as C
import v6p3 as M
import knob as KN

os.makedirs(OUT, exist_ok=True)
SIZE = (720, 450) if SMALL else (1440, 900)
SS = 1 if SMALL else 2
PITCH, ROWS = 3.0, 32
SHEEN = 0.026                                        # the brightest the painted reflection gets (linear)
EMIT = 1.3                                           # LED brightness against the reference renderer's colours
GLOW = 0.5                                           # bloom round lit cells, against rend.py's 1 for a white diffuser
FOOT_OD, FOOT_H = 12.7, 3.6                          # 3M SJ5312, as in plinth_v6.py
PROUD = FOOT_H - C.FOOT_DEPTH                        # below the case: 2.1
FEET_X_128 = 127.0                                   # v6p3x2.FEET_X

# Bambu PLA Matte, by its listed hex (the six shells), and a neutral grey for the frames that show the inside
PAL = dict(charcoal='#1B1B1D', green='#68724D', blue='#042F56', chocolate='#4D3324', caramel='#AE835B', red='#BB3D43')
# The page's own palette, for the grounds. It starts out equal to the shells but is not tied to them: a shell colour can
# change without the page changing, and these can be tuned. Keep a board off a ground close to its own colour.
BRAND = dict(PAL, grey='#D5D8DC')
# The knob's colour for each shell, all Bambu PLA Matte (owner, Nov 30, evening): Nardo Gray on Charcoal, Ivory White on
# Dark Green, Dark Blue and Caramel, Charcoal on Dark Chocolate and Dark Red. By the listed hex, except the white: a printed
# matte white is not #FFFFFF, so it is drawn a little dimmer. The collar is printed from the shell's own spool.
IVORY = '#E4E1D9'
KNOB = dict(charcoal='#757575', green=IVORY, blue=IVORY, caramel=IVORY, chocolate=PAL['charcoal'], red=PAL['charcoal'])
R.MATS.update(
    petg=('plain', (0.16, 0.16, 0.175), 0.06, 40, 0.008),
    screw=('plain', (0.035, 0.035, 0.04), 0.30, 70, 0.05),
    pcb=('plain', (0.08, 0.36, 0.24), 0.05, 30, 0.0),
    brass=('plain', (0.72, 0.58, 0.28), 0.30, 60, 0.08),
    rubber=('plain', (0.045, 0.045, 0.05), 0.04, 12, 0.0),
    diffuser=('diffuser', (0.010, 0.010, 0.012), 0.55, 260, 0.012),     # the face behind dark acrylic: near black, glossy
)


def rgb(h):
    return tuple(int(h[i:i + 2], 16) / 255.0 for i in (1, 3, 5))


_FR = {}


def screen(name):
    """a screen PNG from site-screens/, one pixel per LED: (32, cols, 3) in 0..1"""
    if name == 'off':
        return np.zeros((ROWS, 64, 3), np.float32)
    if name not in _FR:
        _FR[name] = np.asarray(Image.open(os.path.join(SCREENS, name + '.png')).convert('RGB')).astype(np.float32) / 255.0
    return _FR[name]


ZONES = []                                           # (x min, x max, frame, the frame's left edge): one per board


def face(Pl, Nl, base, lit):
    """rend.diffuser_face for these renders: a glossy dark face, lit cells as solid squares. Each board's meshes are
    moved in x before meshing, so a point's x says whose face it is."""
    x, z = Pl[:, 0], Pl[:, 2]
    alb = np.tile(base, (len(x), 1)).astype(np.float32)
    em = np.zeros_like(alb); mask = np.zeros(len(x), np.float32)
    front = Nl[:, 1] < -0.7
    for x_lo, x_hi, f, x0 in ZONES:
        sel = front & (x >= x_lo) & (x < x_hi)
        if not sel.any():
            continue
        xs, zs = x[sel], z[sel]
        cols = f.shape[1]
        fi = (xs - x0) / PITCH
        fj = (M.ZC + ROWS * PITCH / 2 - zs) / PITCH
        i = np.floor(fi).astype(np.int32); j = np.floor(fj).astype(np.int32)
        inwin = (i >= 0) & (i < cols) & (j >= 0) & (j < ROWS)
        m = np.maximum(np.abs(fi - i - 0.5), np.abs(fj - j - 0.5)) * PITCH
        cell = np.clip((1.36 - m) / 0.10, 0, 1)      # 2.7 mm squares, a hair of grid between them
        c = f[np.clip(j, 0, ROWS - 1), np.clip(i, 0, cols - 1)]
        on = inwin & (c.max(1) > 0.01) & lit
        # a gloss cue: two soft diagonal bands of reflected light across the sheet, painted on (rend.py has no mirror)
        t = (xs - x0) / (ROWS * PITCH) * 0.5 + (zs - M.ZC) / (ROWS * PITCH) * 0.5
        band = np.exp(-((t - 0.62) / 0.085) ** 2) + 0.45 * np.exp(-((t - 0.86) / 0.03) ** 2)
        em[sel] = np.where(on[:, None], R.s2l(np.clip(c, 0, 1)) * EMIT, (SHEEN * band)[:, None])
        mask[sel] = np.where(on, cell * 0.97, 0.9 * np.clip(band, 0, 1))
    return alb, em.astype(np.float32), mask.astype(np.float32)


R.diffuser_face = face


def knob_at(kx, ky, h):
    t = trimesh.load(os.path.join(HERE, '..', 'stl', 'bar-knob.stl'))
    k = Manifold(Mesh(vert_properties=np.asarray(t.vertices, np.float32), tri_verts=np.asarray(t.faces, np.uint32)))
    b = k.bounding_box()
    return k.translate([kx - (b[0] + b[3]) / 2, ky - (b[1] + b[4]) / 2, h + KN.SKIRT_Z - b[2]])


def bumpers(xy, z_top):
    """SJ5312 bumpers, tops at z_top (the bottom of their recess), tapering a little to the floor"""
    r = FOOT_OD / 2
    return Manifold.batch_boolean([Manifold.cylinder(FOOT_H, r - 0.6, r, 64).translate([x, y, z_top - FOOT_H]) for x, y in xy], OpType.Add)


# ------------------------------------------------------------------ the two models: (name, manifold, material, group)
_M = {}


def single():
    if 'p3' not in _M:
        P = M.build()
        enc = dict(shaft=M.cyl_z(0, M.KY, M.H + 6.0, M.H + KN.TIP_Z, 6.0),
                   nut=Manifold.cylinder(2.2, 11.0 / math.sqrt(3), 11.0 / math.sqrt(3), 6).translate([0, M.KY, M.H + M.CO.FL_T])
                   - M.cyl_z(0, M.KY, M.H, M.H + 9, 7.0))
        enc = {k: M.at_knob(m) for k, m in enc.items()}
        _M['p3'] = dict(
            items=[('sleeve', P['sleeve'], 'shell', 'sleeve'), ('chassis', P['chassis'], 'petg', 'chassis'),
                   ('panel', P['panel'], 'panel', 'panel'), ('standoffs', P['standoffs'], 'brass', 'panel'),
                   ('s3', P['s3'], 'pcb', 'chassis'), ('diffuser', P['diffuser'], 'diffuser', 'sleeve'),
                   ('encoder', P['encoder'], 'pcb', 'enc'), ('enc_shaft', enc['shaft'], 'steel', 'enc'),
                   ('nut', enc['nut'], 'steel', 'nut'), ('collar', P['collar'], 'ring', 'collar'),
                   ('knob', knob_at(M.KX, M.KY, M.H), 'knob', 'knob'), ('under', P['screws']['under'], 'screw', 'sleeve'),
                   ('back', P['screws']['back'], 'screw', 'chassis'),
                   ('feet', bumpers(C.FEET, C.FOOT_DEPTH), 'rubber', 'sleeve')],
            x0=-96.0, hx=M.HW, centre=np.array([0, M.D / 2, M.H / 2]))
    return _M['p3']


def wide():
    if 'p3x2' not in _M:
        import v6p3x2 as W
        P = W.build(os.path.join(STL128, 'frames'))
        b = P['panel'].bounding_box()
        feet = [(math.copysign(FEET_X_128, fx), fy) for fx, fy in C.FEET]
        items = [(k, P[k], mat, k) for k, mat in (('sleeve_a', 'shell'), ('sleeve_b', 'shell'), ('keys', 'shell'),
                                                   ('chassis_a', 'petg'), ('chassis_b', 'petg'), ('panel', 'panel'),
                                                   ('diffuser', 'diffuser'), ('collar', 'ring')) if not P[k].is_empty()]
        items += [('knob', knob_at(W.S.KX + W.PANEL_CX, W.KY, W.H), 'knob', 'knob'), ('feet', bumpers(feet, C.FOOT_DEPTH), 'rubber', 'feet')]
        _M['p3x2'] = dict(items=items, x0=(b[0] + b[3]) / 2 - 64 * PITCH, hx=(b[3] - b[0]) / 2 + 14, centre=np.array([0, W.D / 2, W.H / 2]))
    return _M['p3x2']


_PARTS = {}


def board(model, dx, k):
    """a board's parts, its meshes moved dx in x (so the face can tell boards apart); shell material shell<k>"""
    key = (model, dx)
    if key not in _PARTS:
        m = wide() if model == 'p3x2' else single()
        ps = []
        for name, man, mat, grp in m['items']:
            p = R.Part(name, man.translate([dx, 0, 0]) if dx else man, mat); p.grp = grp
            ps.append(p)
        _PARTS[key] = ps
    out = []
    for p in _PARTS[key]:
        q = p.moved()
        if q.mat in ('shell', 'knob', 'ring'):
            q.mat = f'{q.mat}{k}'
        out.append(q)
    return out


def on_plinth(ps, tilt=12.0):
    """the single on its desk plinth (plinth_v6.py), with the plinth's own bumpers: the parts, and the floor's height"""
    import plinth_v6 as PL
    wb, T, own, _info = PL.build(tilt)
    T4 = np.vstack([np.array(T, float), [0, 0, 0, 1]])
    pl = R.Part('plinth', wb, 'petg'); pl.grp = 'plinth'
    ft = R.Part('plinth_feet', bumpers(own, PL.OWN_DEPTH), 'rubber'); ft.grp = 'plinth'
    return [p.moved(T=T4) for p in ps] + [pl, ft], wb.bounding_box()[2] - PROUD


def on_wall(ground, model, exit_x):
    """a board hung on its cleat: the wall behind it (the ground's colour, so only the shadow shows) and the USB-C cable
    as the case's cable() routes it: a right-angle plug at the right end turning back to the wall, behind the bar to the
    wall cleat's channel, along it, and down out of the slot at exit_x. Only the plug and the drop show from the front."""
    import cleat as CLT
    mod = __import__('v6p3x2') if model == 'p3x2' else M
    R.MATS['wall'] = ('plain', rgb(BRAND[ground]), 0.0, 4, 0.0)
    R.MATS['cord'] = ('plain', (0.035, 0.035, 0.04), 0.10, 30, 0.0)
    d = mod.CABLE_D
    y = CLT.YW - d / 2 - 0.3
    zc = CLT.ZW0 + mod.CABLE_CH[0] + mod.CABLE_CH[2] / 2
    xe = max(m_.bounding_box()[3] for _n, m_, mat, _g in (wide() if model == 'p3x2' else single())['items'] if mat == 'shell')
    py, pz = M.DR.PORT_Y, M.DR.PORT_Z
    ball = lambda x, yy, z: Manifold.sphere(d / 2, 24).translate([x, yy, z])
    seg = lambda a, b: Manifold.batch_hull([ball(*a), ball(*b)])
    plug = M.box(xe - 1, xe + 9.5, py - 3.5, py + 3.5, pz - 6.4, pz + 6.4) + M.box(xe + 2.5, xe + 9.5, py, y - 4, pz - 5, pz + 5)
    cord = (mod.cable(exit_x) + M.cyl_z(exit_x, y, -1500.0, 0.0, d, 24) + plug
            + seg((xe + 6, y - 6, pz), (xe + 4, y, pz - 14)) + seg((xe + 4, y, pz - 14), (xe + 3.5, y, zc)))
    w = R.Part('wall', M.box(-3000, 3000, CLT.YW, CLT.YW + 4, -3000, 3000), 'wall'); w.grp = 'wall'
    c = R.Part('cord', cord, 'cord'); c.grp = 'wall'
    return [w, c]


# ------------------------------------------------------------------ shots
def shot(name, ground, eye, dist, boards, target=(0, 0, 0), off=None, floor=True, flip=False, plinth=False, wall=False):
    """boards: [(model, shell, screen, dx), ...]. eye: the direction from the target to the camera; target: an offset
    from the first board's centre (mm). off: {part group: (dx, dy, dz)} where it comes apart; floor: a shadow under it."""
    R.BG_LIN = R.s2l(np.array(rgb(BRAND[ground])))     # rend.py paints the background and the floor from this
    ZONES.clear()
    ps = []
    for k, (model, shell, scr, dx) in enumerate(boards):
        m = wide() if model == 'p3x2' else single()
        R.MATS[f'shell{k}'] = R.MATS[f'ring{k}'] = ('plain', rgb(PAL[shell]), 0.025, 10, 0.004)
        R.MATS[f'knob{k}'] = ('plain', rgb(KNOB[shell]), 0.025, 10, 0.004)
        ZONES.append((dx - m['hx'] - 5, dx + m['hx'] + 5, screen(scr), m['x0'] + dx))
        ps += board(model, dx, k)
    if off:
        ps = [p.moved(offset=off.get(p.grp, (0, 0, 0))) for p in ps]
    gz = -PROUD - 0.3
    if plinth:
        ps, z0 = on_plinth(ps)
        gz = z0 - 0.3
    if wall:
        ps += on_wall(ground, boards[0][0], wall)
        floor = False
    first = wide() if boards[0][0] == 'p3x2' else single()
    e = np.array(eye, float); e /= np.linalg.norm(e)
    t = first['centre'] + np.array(target, float)
    cam = R.Cam(R.look_at(t + dist * e, t), SIZE, yfov=0.42)
    sc = R.Scene(ps, ground=gz) if floor else R.Scene(ps)
    im = sc.render(cam, ss=SS, ground=floor, flip=flip, glow=GLOW)
    p = os.path.join(OUT, f'site-{name}.png')
    im.save(p)
    print('wrote', p, flush=True)


# The hood leans out over the top of the screen (12 mm at the top, 3 at the bottom): from above it hides the top rows,
# so the screen shots sit at eye level or a little below, and the hood itself is shown from the side.
HERO = (-0.55, -1.3, 0.10)
LOW = (-0.35, -1.3, -0.04)
PROFILE = (-1.35, -0.62, 0.10)
KNOB_T = (M.KX + 16, M.KY - M.D / 2 - 14, M.H / 2 + 24)
APART = dict(panel=(0, 120, 0), chassis=(0, 250, 0), enc=(0, 250, 0), collar=(0, 0, 34), nut=(0, 0, 50), knob=(0, 0, 74))
SLID = dict(chassis=(0, 70, 0), enc=(0, 70, 0))
P3, W2 = 'p3', 'p3x2'
# Before the page's color picker every board is Charcoal (the clocks line-up aside); after it, the picked color, shown
# here as Dark Red on grounds that set it off.
SHOTS = dict(
    hero=dict(ground='green', eye=HERO, dist=640, boards=[(P3, 'charcoal', 'trains', 0)]),
    # first-screen experiments: close and cropped; dark on dark, so only the lit face reads
    hero_close=dict(ground='green', eye=(-0.45, -1.3, 0.06), dist=420, target=(-150, 0, -2), boards=[(P3, 'charcoal', 'trains', 0)]),
    hero_night=dict(ground='charcoal', eye=(-0.3, -1.3, 0.04), dist=600, target=(0, 0, -14), boards=[(P3, 'charcoal', 'trains', 0)]),
    wall=dict(ground='blue', eye=(0.42, -1.3, -0.06), dist=1250, target=(0, 0, -70), wall=25.0, boards=[(W2, 'caramel', 'wide-morse', 0)]),
    stand=dict(ground='caramel', eye=(-0.5, -1.3, 0.1), dist=900, target=(0, 5.5, -20), plinth=True, boards=[(P3, 'charcoal', 'trains', 0)]),
    alert=dict(ground='caramel', eye=(-0.22, -1.0, -0.02), dist=500, target=(-78, 0, 4), boards=[(P3, 'charcoal', 'alerts', 0)]),
    knob=dict(ground='red', eye=(0.3, -1.25, 0.38), dist=660, target=(-20, 0, 8), boards=[(P3, 'charcoal', 'weather-days', 0)]),
    buses=dict(ground='blue', eye=(-0.12, -1.3, 0.08), dist=860, target=(0, 0, -4),
               boards=[(P3, 'charcoal', 'buses', -125), (P3, 'charcoal', 'metra', 125)]),
    # three other takes on the page (Nov 30): a day with it; close-ups; one board that stays put while its screen changes
    morning=dict(ground='caramel', eye=HERO, dist=640, boards=[(P3, 'charcoal', 'trains-am', 0)]),
    macro=dict(ground='red', eye=(-0.45, -1.3, 0.04), dist=215, target=(14, -M.D / 2 + 12, 4), floor=False, boards=[(P3, 'charcoal', 'trains', 0)]),
    night=dict(ground='charcoal', eye=HERO, dist=640, boards=[(P3, 'charcoal', 'trains', 0)]),             # dark on dark: only the face reads
    knobtop=dict(ground='blue', eye=(0.42, -1.0, 0.92), dist=380, target=KNOB_T, boards=[(P3, 'charcoal', 'weather-days', 0)]),
    tryweather=dict(ground='green', eye=HERO, dist=640, boards=[(P3, 'charcoal', 'weather-hours', 0)]),
    # one board per beat through the middle of the page: the other clock faces and Metra are shown as flat screens
    clock=dict(ground='chocolate', eye=HERO, dist=640, boards=[(P3, 'charcoal', 'skyline-dusk', 0)]),
    bus=dict(ground='blue', eye=HERO, dist=640, boards=[(P3, 'charcoal', 'buses', 0)]),
    radar=dict(ground='green', eye=LOW, dist=600, boards=[(P3, 'charcoal', 'radar', 0)]),
    clocks=dict(ground='chocolate', eye=(-0.12, -1.3, 0.06), dist=1240, target=(0, 0, -6),
                boards=[(P3, 'green', 'seventies', -250), (P3, 'red', 'skyline-night', 0), (P3, 'caramel', 'analog', 250)]),
    side=dict(ground='caramel', eye=PROFILE, dist=560, target=(0, 4, 0), boards=[(P3, 'charcoal', 'trains', 0)]),
    desk=dict(ground='caramel', eye=(-0.75, -1.25, 0.1), dist=620, target=(0, 5.5, 5.35), plinth=True,
              boards=[(P3, 'charcoal', 'trains', 0)]),
    compare=dict(ground='blue', eye=(-0.1, -1.3, 0.12), dist=1500, target=(248, 0, 10),
                 boards=[(P3, 'red', 'trains', 0), (W2, 'red', 'wide-morse', 400)]),
    both=dict(ground='green', eye=(-0.1, -1.3, 0.12), dist=1300, target=(250, 0, 2),          # the first screen: one station, both sizes
              boards=[(P3, 'charcoal', 'belmont', 0), (W2, 'charcoal', 'wide-trains', 400)]),
    open=dict(ground='grey', eye=(-1.15, -0.55, 0.62), dist=1080, target=(0, 125, 12), off=APART, floor=False,
              boards=[(P3, 'red', 'off', 0)]),
    half=dict(ground='grey', eye=(-1.15, -0.55, 0.62), dist=820, target=(0, 40, 0), off=SLID, boards=[(P3, 'charcoal', 'ticker', 0)]),
    back=dict(ground='caramel', eye=(0.85, 1.25, 0.5), dist=640, flip=True, boards=[(P3, 'red', 'trains', 0)]),
    wait=dict(ground='blue', eye=HERO, dist=640, boards=[(P3, 'red', 'trains', 0)]),
    world=dict(ground='chocolate', eye=(0.55, -1.3, 0.08), dist=1020, boards=[(W2, 'caramel', 'wide-world', 0)]),
    words=dict(ground='charcoal', eye=(-0.5, -1.3, 0.06), dist=1020, boards=[(W2, 'red', 'wide-words', 0)]),
)
# for the phone layout, which stacks boards instead of setting them side by side: each board alone, all at one distance so
# they keep their true sizes against each other
for _n, _m, _shell, _scr, _g, _d in (('phone-clock-1', P3, 'green', 'seventies', 'chocolate', 700), ('phone-clock-2', P3, 'red', 'skyline-night', 'chocolate', 700),
                                     ('phone-clock-3', P3, 'caramel', 'analog', 'chocolate', 700), ('phone-board', P3, 'red', 'trains', 'blue', 1020),
                                     ('phone-wide', W2, 'red', 'wide-morse', 'blue', 1020),
                                     ('phone-both-1', P3, 'charcoal', 'belmont', 'green', 1020), ('phone-both-2', W2, 'charcoal', 'wide-trains', 'green', 1020),
                                     ('phone-bus', P3, 'charcoal', 'buses', 'blue', 700), ('phone-metra', P3, 'charcoal', 'metra', 'blue', 700)):
    SHOTS[_n] = dict(ground=_g, eye=(-0.1, -1.3, 0.12), dist=_d, boards=[(_m, _shell, _scr, 0)])
# the first screen's wall of boards: each on the ground its tile has, so its shadow is rendered, not cut out and re-laid
# (the other three tiles are hero, color-blue and this one's neighbours)
for _n, _m, _shell, _scr, _g, _d in (('tile-wide-1', W2, 'caramel', 'wide-world', 'blue', 1060), ('tile-wide-2', W2, 'red', 'wide-trains', 'charcoal', 1060),
                                     ('tile-wide-3', W2, 'green', 'wide-seventies', 'chocolate', 1060), ('tile-dial', P3, 'chocolate', 'analog', 'grey', 640)):
    SHOTS[_n] = dict(ground=_g, eye=HERO, dist=_d, boards=[(_m, _shell, _scr, 0)])
# the hero view once per shell, each on a ground it stands out against and with a different screen
# (charcoal's is the hero itself)
for _shell, _ground, _scr in (('green', 'chocolate', 'weather-hours'), ('blue', 'caramel', 'skyline'), ('chocolate', 'caramel', 'analog'),
                              ('caramel', 'blue', 'seventies'), ('red', 'blue', 'alerts')):      # Dark Red's knob is Charcoal: keep it off a charcoal ground
    SHOTS[f'color-{_shell}'] = dict(ground=_ground, eye=HERO, dist=640, boards=[(P3, _shell, _scr, 0)])

if __name__ == '__main__':
    bad = [w for w in WHICH if w not in SHOTS]
    if bad:
        sys.exit(f'unknown shot: {", ".join(bad)} (have: {", ".join(SHOTS)})')
    for name in (WHICH or SHOTS):
        shot(name, **SHOTS[name])
