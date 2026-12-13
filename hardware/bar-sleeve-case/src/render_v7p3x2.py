"""Drawings and renders of the 128 P3 V7 (v7p3x2.py):  python3 render_v7p3x2.py <out dir> [section closing apart back module]
Writes p3x2-v7-1-section.png, -2-closing.png, -3-apart.png, -4-back.png, -5-module.png (img/p3x2-v7-*.png are these).
It builds the parts the way v7p3x2.py does (the V6 base first, in a temporary folder; V7_BASE=<folder> reuses one).
Sections are drawn with matplotlib; the 3D views with rend.py (pyrender on EGL). Springs are thin, so they are drawn as
zigzags in the sections and as coils of heavier wire in the 3D views (each image says so). Nothing here is printed."""
import os, sys, math, shutil
OUT = sys.argv[1]
SHOTS = set(sys.argv[2:]) or {'section', 'closing', 'apart', 'back', 'module'}
import numpy as np
import trimesh
from manifold3d import Manifold, Mesh
import v7p3x2 as V

os.makedirs(OUT, exist_ok=True)
box = V.box
ZC, Z0, Z1, Z_TOP, D = V.ZC, V.Z0, V.Z1, V.Z_TOP, V.D
BOT = -1.0                                              # the sleeve's underside (its frames sit 1 mm low: z -1 to 114.3)
XA = -183.25                                            # the section: through panel A's outer pair of standoffs
XU = -170.0                                             # ... and through the screw from below beside it
XM = -8.75                                              # an inner corner standoff on a splice plate (top row), for the spring close-up
PANEL_Y = 18.1                                          # inside the panel's front board (y 16.9 to 19.4 in the section)

vb = V.base_dir()
if not os.environ.get('V7_BASE'):                       # a fresh base: removed when this script ends
    import atexit
    atexit.register(shutil.rmtree, vb, True)
P = V.base(vb)
N = V.sleeve(P)
K = V.stack(P)
DR = V.doors(P)
UNDER = V.under(P)
WIN = V.b_window()
PLACES = V.sprung_places()                              # the standoffs with a spring (V7_SPRINGS)
ALL_PLACES = V.standoff_places()


def rim_tip_z(x, top):
    """the rim's tip at x, from the sleeve's mesh (as v7p3x2.rim_tip)"""
    return V.rim_tip(N['a'] + N['b'], x, top)


def spring_end(x, z, deg=0.0, dy=0.0, dz=0.0):
    """y of the back end of the spring on the standoff at (x, z): at free length, or where it meets its land on a door
    turned deg about the hinge and moved (dy, dz) (the land's face taken as a plane)"""
    y0 = [p[2] for p in ALL_PLACES if abs(p[0] - x) < 0.01 and abs(p[1] - z) < 0.01][0]
    free = y0 + V.SP_FREE
    a = math.radians(deg)
    ly, lz = V.land_y(x, z) - V.Y_LIP, z - V.Z1                    # the land's centre about the hinge, turned and moved
    py, pz = ly * math.cos(a) - lz * math.sin(a) + V.Y_LIP + dy, ly * math.sin(a) + lz * math.cos(a) + V.Z1 + dz
    seat = py - (z - pz) * math.tan(a)
    return y0, min(free, seat)


# ---------------------------------------------------------------------------------------------------------- sections
if SHOTS & {'section', 'closing'}:
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    from matplotlib.path import Path
    from matplotlib.patches import PathPatch, FancyArrowPatch
    plt.rcParams['font.family'] = 'DejaVu Sans'
    COL = dict(sleeve='#5f6b48', keys='#d9a441', sheet='#8592a6', diffuser='#cfc6b4', panel='#2f6b4a', splice='#9a9aa2',
               end_plate='#9a9aa2', carrier='#9a9aa2', standoffs='#c9a14a', door='#3a3a40', under='#aab0b8', encoder='#2f6b4a',
               collar='#5f6b48', s3='#2f6b4a')
    SPRING = '#e8701a'
    FS = 17                                             # label size
    TS = 19                                             # panel title size

    def cut_x(m, x0):
        cs = (m ^ box(x0 - 0.1, x0 + 0.1, -50, 300, -50, 300)).rotate([0, 90, 0]).project()
        return [np.array(p)[:, ::-1] for p in cs.to_polygons()]

    def patch(ax, rings, col, lw=0.6, alpha=1.0, z=2):
        verts, codes = [], []
        for r in rings:
            verts += list(r) + [r[0]]
            codes += [Path.MOVETO] + [Path.LINETO] * (len(r) - 1) + [Path.CLOSEPOLY]
        if verts:
            ax.add_patch(PathPatch(Path(verts, codes), fc=col, ec='#111111', lw=lw, alpha=alpha, zorder=z))

    def fixed(x0):
        """{colour key: manifold} of everything but the doors and springs, for a section at x0"""
        return dict(sleeve=N['a'] + N['b'], keys=K['keys'], sheet=K['sheet'], diffuser=K['diffuser'], panel=K['panel'],
                    splice=K['splice'], end_plate=K['end_plate'], carrier=K['carrier'], standoffs=K['standoffs'],
                    encoder=K['encoder'], collar=K['collar'], s3=K['s3'], under=UNDER)

    FIX = fixed(XA)

    def frame(ax, xlim, ylim):
        ax.set_xlim(*xlim); ax.set_ylim(*ylim); ax.set_aspect('equal'); ax.set_xticks([]); ax.set_yticks([])
        for s in ax.spines.values():
            s.set_visible(False)

    def draw(ax, at, door_tf=None, doors=True, keys=None):
        for k, m in FIX.items():
            if keys is None or k in keys:
                patch(ax, cut_x(m, at), COL[k])
        if doors:
            d = DR['a'] + DR['b']
            patch(ax, cut_x(door_tf(d) if door_tf else d, at), COL['door'])

    def coil(ax, y0, y1, z, lw=2.0, pitch=3.0):
        """a spring drawn as a zigzag across its standoff, y0 to y1, at height z"""
        n = max(3, int(round((y1 - y0) / pitch)))
        ys = np.linspace(y0, y1, 2 * n + 1)
        r = V.SP_OD / 2 - V.SP_WIRE / 2                  # to the wire's centre
        zs = np.array([z + r * (1 if i % 2 else -1) for i in range(2 * n + 1)])
        zs[0], zs[-1] = z - r, z + r
        ax.plot(ys, zs, '-', color=SPRING, lw=lw, solid_joinstyle='round', solid_capstyle='round', zorder=6)

    def springs(ax, at, lw=2.0, pose=None, pitch=3.0):
        for x, z, _ in PLACES:
            if abs(x - at) < 0.5:
                y0, y1 = spring_end(x, z, *(pose or (0.0, 0.0, 0.0))) if pose is not None else (spring_end(x, z)[0], V.land_y(x, z))
                coil(ax, y0, y1, z, lw, pitch)

    def note(ax, text, xy, xytext, ha='left', fs=FS):
        """a label at xytext (data units) with a leader to xy"""
        ax.annotate(text, xy=xy, xytext=xytext, ha=ha, va='center', fontsize=fs, linespacing=1.15,
                    arrowprops=dict(arrowstyle='-', lw=1.2, color='#222222', shrinkA=0, shrinkB=0),
                    bbox=dict(boxstyle='round,pad=0.35', fc='white', ec='#aaaaaa', lw=0.8), zorder=10)
        ax.plot([xy[0]], [xy[1]], 'o', ms=5, color='#111111', zorder=11)

    def title(ax, text):
        ax.set_title(text, loc='left', fontsize=TS, pad=10, fontweight='bold')

if 'section' in SHOTS:
    fig = plt.figure(figsize=(26.0, 20.0), dpi=100)
    gs = fig.add_gridspec(3, 3, width_ratios=[1.6, 1.0, 1.0], left=0.01, right=0.99, top=0.955, bottom=0.01, wspace=0.06, hspace=0.16)
    # the whole section
    ax = fig.add_subplot(gs[:, 0])
    draw(ax, XA)
    springs(ax, XA)
    frame(ax, (-50.0, 120.0), (BOT - 4.0, Z_TOP + 8.0))
    title(ax, 'Cut through the case near its left end\n(front of the screen at the left)')
    L, Rx = -49.0, 80.0
    note(ax, 'sleeve, PLA Matte,\n5 mm wall: the only\nstructure', (36.0, Z_TOP - 2.5), (L, Z_TOP + 2.0))
    note(ax, "the sleeve's own rim:\nthe front stop", (10.6, Z1 - 0.8), (L, ZC + 34.0))
    note(ax, 'acrylic, 3.2 mm', (13.6, ZC + 18.0), (L, ZC + 18.0))
    note(ax, 'diffuser half', (16.05, ZC + 4.0), (L, ZC + 4.0))
    note(ax, 'LED panel A', (PANEL_Y, ZC - 10.0), (L, ZC - 10.0))
    note(ax, 'end plate A (PETG)\nunder the standoffs', (32.2, ZC - 29.0 + 4.0), (L, ZC - 30.0))
    note(ax, 'standoff,\nM3 x 30', (45.0, ZC - 29.0), (L, ZC - 48.0))
    note(ax, 'door A (PETG):\nhooked in at the top', (V.Y_OUT - 1.2, Z1 - 20.0), (Rx, Z1 - 12.0))
    note(ax, f'spring over the\nstandoff (one of {V.N_SPRINGS})', (52.0, ZC + 31.0 + 4.0), (Rx, ZC + 15.0))
    note(ax, 'land and stop\non the door', (V.Y_IN - 0.4, ZC - 29.0), (Rx, ZC - 12.0))
    note(ax, 'bottom edge: screwed\nfrom below (close-up\nat the bottom right)', (V.Y_IN - 1.0, Z0 + 4.0), (Rx, Z0 + 10.0))
    ax.add_patch(FancyArrowPatch((60.0, ZC + 4.0), (36.0, ZC + 4.0), arrowstyle='-|>', mutation_scale=30, lw=3.2, color='#b03a2e', zorder=8))
    ax.text(48.0, ZC - 4.0, 'springs push\nthe stack onto\nthe rim', color='#b03a2e', fontsize=FS, va='center', ha='center', fontweight='bold', zorder=8)

    # front, top and bottom edges, in the full-depth span
    XF = -100.0
    FIX_F = fixed(XF)
    shb = K['sheet'].bounding_box()

    def overlap_mark(ax, z_tip, z_edge, y, text, ty, tz):
        for z_ in (z_tip, z_edge):
            ax.plot([y - 1.2, 12.6], [z_, z_], ':', color='#b03a2e', lw=1.4, zorder=7)
        ax.add_patch(FancyArrowPatch((y, z_tip), (y, z_edge), arrowstyle='<|-|>', mutation_scale=16, lw=1.8, color='#b03a2e', zorder=8))
        ax.text(ty, tz, text, color='#b03a2e', fontsize=FS, va='center', ha='left', fontweight='bold', zorder=9)

    for row, top in ((0, True), (1, False)):
        ax = fig.add_subplot(gs[row, 1])
        for k in ('sleeve', 'sheet', 'diffuser', 'panel'):
            patch(ax, cut_x(FIX_F[k], XF), COL[k])
        if top:
            frame(ax, (-6.5, 22.0), (Z1 - 8.5, Z_TOP + 4.0))
            title(ax, 'Front, top edge: the rim over the acrylic')
            tip, edge = rim_tip_z(XF, True), shb[5]
            overlap_mark(ax, tip, edge, 6.6, f'overlap\n{edge - tip:.1f}', -6.0, Z1 - 1.4)
            note(ax, 'rim, part of the sleeve:\n2.4 into the bore, 55° seat', (8.7, Z1 - 1.0), (-6.0, Z_TOP + 2.0))
            note(ax, 'acrylic (sheet centred)', (13.6, Z1 - 6.0), (-6.0, Z1 - 6.8))
        else:
            frame(ax, (-6.5, 22.0), (BOT - 4.0, Z0 + 8.5))
            title(ax, 'Front, bottom edge: the rim under the acrylic')
            tip, edge = rim_tip_z(XF, False), shb[2]
            overlap_mark(ax, edge, tip, 6.6, f'overlap\n{tip - edge:.1f}', -6.0, Z0 + 1.4)
            note(ax, 'rim: 1.9 into the bore,\n55° seat, behind the lip', (10.0, Z0 + 1.0), (-6.0, BOT - 2.5))
            note(ax, 'acrylic (sheet centred)', (13.6, Z0 + 6.0), (-6.0, Z0 + 6.8))

    # a spring, its land and the stop pedestal
    ax = fig.add_subplot(gs[0, 2])
    zt = max(z for x, z, _ in PLACES if abs(x - XM) < 0.01)
    FIX_M = fixed(XM)
    for k in ('panel', 'standoffs', 'sleeve'):
        patch(ax, cut_x(FIX_M[k], XM), COL[k])
    patch(ax, cut_x(DR['a'], XM), COL['door'])
    springs(ax, XM, lw=2.6, pitch=2.6)
    frame(ax, (47.0, 77.0), (zt - 10.0, zt + 9.5))
    title(ax, 'One spring, close up')
    yl, ys_ = V.land_y(XM, zt), V.stop_y(XM, zt)
    note(ax, "standoff's end", (61.2, zt - 1.8), (47.5, zt - 7.6))
    note(ax, 'spring bought: 8.0\nacross, cut to 37.0,\n32.6 shut', (57.0, zt + 3.9), (47.5, zt + 7.3))
    note(ax, 'pedestal:\nthe stop,\n1.75 behind\nthe standoff', (ys_ + 0.1, zt - 0.8), (69.2, zt - 6.0))
    note(ax, "land: the\nspring's seat", (yl - 0.05, zt + 5.0), (64.7, zt + 7.3))
    note(ax, 'door', (V.Y_OUT - 0.8, zt + 1.0), (69.2, zt + 1.5))

    # back, top edge: the hook
    ax = fig.add_subplot(gs[1, 2])
    draw(ax, XA)
    frame(ax, (60.5, 72.3), (Z1 - 4.5, Z_TOP + 0.8))
    title(ax, "Back top edge: the door's hook")
    note(ax, 'groove in the top wall,\n2 deep, 3 of wall over it', (66.3, Z1 + 1.72), (60.7, Z_TOP - 1.2))
    note(ax, f'room round the tongue:\n{V.HOOK_ROOM} behind and in front,\n{V.ROOM_OVER:.1f} over it', (V.Y_OUT + V.GR_RELIEF / 2, Z1 + 1.6), (67.6, Z1 - 1.2))
    note(ax, f'lip\'s tip: {V.LIP_FLAT} upright,\nthen 45° over {V.HOOK_RUN}', (V.Y_LIP + 0.15, Z1 + 0.25), (60.7, Z1 - 3.9))
    note(ax, f"tongue, {V.TONGUE:.1f} up: only\nthe 45° faces bear", (66.6, Z1 + 0.8), (60.7, Z1 - 2.1))
    note(ax, 'lip', (70.5, Z1 + 0.5), (70.9, Z1 + 3.6))
    note(ax, 'door A', (V.Y_IN + 1.8, Z1 - 3.0), (69.3, Z1 - 3.6))

    # back, bottom edge at a screw
    ax = fig.add_subplot(gs[2, 1])
    FIX_U = fixed(XU)
    for k in ('sleeve', 'under'):
        patch(ax, cut_x(FIX_U[k], XU), COL[k])
    patch(ax, cut_x(DR['a'], XU), COL['door'])
    frame(ax, (45.0, 80.0), (BOT - 7.0, BOT + 21.0))
    title(ax, 'Back bottom edge: a screw from below')
    note(ax, 'block on the door, with\nan M3 heat-set insert', (V.UNDER_Y - 3.5, 12.0), (45.5, 17.5))
    note(ax, 'M3 x 10 flat head\n(six in one line)', (V.UNDER_Y, 1.5), (45.5, BOT - 3.5))
    note(ax, 'door', (V.Y_IN + 1.2, 12.0), (70.0, 17.5))
    note(ax, 'sleeve', (72.0, 1.0), (72.0, BOT - 4.5))
    fig.suptitle('128 P3 V7, in section: springs press the stack onto the rim, and two hooked doors close the back',
                 x=0.01, y=0.985, ha='left', fontsize=25, fontweight='bold')
    fig.savefig(f'{OUT}/p3x2-v7-1-section.png'); plt.close(fig); print('wrote section', flush=True)

if 'closing' in SHOTS:
    steps = [('1  Tilt it about 16°; top edge in\n    low, forward of the lip', V.HOOK_PATH[0]),
             ('2  Slide it up the groove\'s slope:\n    now hooked', (10, 0.0, 0.0)),
             ('3  Swing it shut against the\n    springs; screws from below', (0, 0.0, 0.0))]
    fig, axs = plt.subplots(1, 3, figsize=(26.0, 13.5), dpi=100, gridspec_kw=dict(left=0.01, right=0.99, top=0.84, bottom=0.01, wspace=0.04))
    door = DR['a']
    for i, (ax, (text, (deg, dy, dz))) in enumerate(zip(axs, steps)):
        tf = lambda m, deg=deg, dy=dy, dz=dz: V.swing(m, deg).translate([0, dy, dz])
        for k in ('sleeve', 'keys', 'sheet', 'diffuser', 'panel', 'end_plate', 'standoffs'):
            patch(ax, cut_x(FIX[k], XA), COL[k])
        patch(ax, cut_x(tf(door), XA), COL['door'])
        for x, z, _ in PLACES:
            if abs(x - XA) < 0.5:
                y0, y1 = spring_end(x, z, deg, dy, dz)
                coil(ax, y0, y1, z, 2.0)
        if i == 2:
            blk = door ^ box(XU - 6, XU + 6, 0, V.Y_IN, -5, 16)
            patch(ax, cut_x(blk, XU), COL['door'])
            patch(ax, cut_x(UNDER, XU), COL['under'])
        frame(ax, (-4.0, 110.0), (BOT - 16.0, Z_TOP + 6.0))
        title(ax, text)
    note(axs[0], 'springs stand out\nat free length', (V.Y_IN + 3.0, ZC - 29.0), (75.0, ZC - 6.0))
    note(axs[0], 'the tongue goes in\nunder the lip', (V.Y_LIP - 1.5, Z1 - 2.5), (78.0, Z_TOP + 1.0))
    note(axs[1], 'hooked: the top cannot\ndrop out (lowering it\nhere collides)', (V.Y_LIP, Z1 + 0.5), (73.0, Z_TOP + 0.5))
    note(axs[1], 'the door meets the\nsprings as it swings', (70.0, ZC + 31.0), (73.0, ZC + 8.0))
    note(axs[2], f'springs squeezed\n{V.SP_SQUEEZE:.2f} mm, about\n{V.SP_SQUEEZE * V.SP_RATE:.1f} N each (estimate)', (55.0, ZC - 29.0 + 4.3), (36.0, ZC - 8.0))
    note(axs[2], 'M3 x 10 from below\n(beside this cut)', (V.UNDER_Y, 2.0), (70.0, BOT - 9.5))
    fig.suptitle('128 P3 V7: putting a door on (door A shown; door B goes on first, the same way)',
                 x=0.01, y=0.975, ha='left', fontsize=25, fontweight='bold')
    fig.text(0.01, 0.905, 'Cut near the left end, front of the screen at the left. Springs drawn as zigzags. Checked pose by pose: nothing collides on the way; the springs meet the door by design.',
             fontsize=18, color='#444444')
    fig.savefig(f'{OUT}/p3x2-v7-2-closing.png'); plt.close(fig); print('wrote closing', flush=True)

# ---------------------------------------------------------------------------------------------------------- 3D views
if SHOTS & {'apart', 'back', 'module'}:
    import rend as R
    from PIL import ImageDraw
    import knob as KN
    R.MATS.update(
        sleeve=('plain', (0.330, 0.380, 0.250), 0.03, 18, 0.0),
        petg=('plain', (0.25, 0.25, 0.275), 0.06, 40, 0.008),
        pale=('plain', (0.62, 0.62, 0.66), 0.06, 40, 0.008),
        spring=('plain', (0.93, 0.47, 0.10), 0.25, 50, 0.04),
        key=('plain', (0.98, 0.76, 0.30), 0.04, 30, 0.0),
        acrylic=('plain', (0.36, 0.40, 0.47), 0.25, 80, 0.06),
        white=('plain', (0.93, 0.93, 0.91), 0.03, 30, 0.0),
        pcb=('plain', (0.10, 0.38, 0.26), 0.05, 30, 0.0),
        brass=('plain', (0.72, 0.58, 0.28), 0.30, 60, 0.08),
        screw=('plain', (0.035, 0.035, 0.04), 0.30, 70, 0.05),
        window=('plain', (0.95, 0.95, 0.85), 0.05, 30, 0.0),
        door=('plain', (0.50, 0.50, 0.54), 0.06, 40, 0.008),
        head=('plain', (0.80, 0.81, 0.84), 0.35, 60, 0.10),
    )
    t = trimesh.load(os.path.join(V.HERE, '..', 'stl', 'bar-knob.stl'))
    KNOB = Manifold(Mesh(vert_properties=np.asarray(t.vertices, np.float32), tri_verts=np.asarray(t.faces, np.uint32)))
    b, cb = KNOB.bounding_box(), K['collar'].bounding_box()
    KNOB = KNOB.translate([(cb[0] + cb[3]) / 2 - (b[0] + b[3]) / 2, (cb[1] + cb[4]) / 2 - (b[1] + b[4]) / 2, Z_TOP + KN.SKIRT_Z - b[2]])

    def helix(x, z, y0, y1, od=V.SP_OD, wire=1.1, pitch=3.2, seg=20, ring=8):
        """a coil spring along y (x, z its axis) as a closed tube mesh: wire drawn heavier than the real 0.6 so it reads"""
        r = od / 2 - wire / 2
        turns = max(2.0, (y1 - y0 - wire) / pitch)
        n = int(turns * seg) + 1
        th = np.linspace(0, 2 * math.pi * turns, n)
        ys = np.linspace(y0 + wire / 2, y1 - wire / 2, n)
        C = np.column_stack([x + r * np.cos(th), ys, z + r * np.sin(th)])
        T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]
        Nn = np.column_stack([np.cos(th), np.zeros(n), np.sin(th)])
        Bn = np.cross(T, Nn)
        a = np.linspace(0, 2 * math.pi, ring, endpoint=False)
        Vv = (C[:, None, :] + wire / 2 * (np.cos(a)[None, :, None] * Nn[:, None, :] + np.sin(a)[None, :, None] * Bn[:, None, :])).reshape(-1, 3)
        F = []
        for i in range(n - 1):
            for j in range(ring):
                p, q = i * ring + j, i * ring + (j + 1) % ring
                F += [[p, q, q + ring], [p, q + ring, p + ring]]
        c0, c1 = len(Vv), len(Vv) + 1
        Vv = np.vstack([Vv, C[0], C[-1]])
        for j in range(ring):
            F += [[c0, (j + 1) % ring, j], [c1, (n - 1) * ring + j, (n - 1) * ring + (j + 1) % ring]]
        return trimesh.Trimesh(Vv, np.array(F), process=False)

    def coils(free=True, dy=0.0):
        ms = []
        for x, z, y0 in PLACES:
            ms.append(helix(x, z, y0 + dy, y0 + dy + (V.SP_FREE if free else V.land_y(x, z) - y0)))
        return trimesh.util.concatenate(ms)

    def save(img, name):
        p = os.path.join(OUT, name); img.save(p); print('wrote', p, img.size, flush=True)

    def callouts(img, cam, notes, fs=30, rel=True):
        """notes: [(text, world point, (label x, label y) in pixels, from the point if rel, anchor)] drawn with leaders"""
        d = ImageDraw.Draw(img)
        f = R.font(fs)
        for text, pt, (tx, ty), anchor in notes:
            x, y = cam.project(pt)
            if rel:
                tx, ty = x + tx, y + ty
            ex = tx - 12 if anchor[0] == 'l' else tx + 12 if anchor[0] == 'r' else tx
            for col, w in ((R.BG, 7), (R.INK, 2)):
                d.line([x, y, ex, ty], fill=col, width=w)
            d.ellipse([x - 6, y - 6, x + 6, y + 6], fill=R.INK, outline=R.BG)
            R.label(d, (tx, ty), text, f, anchor=anchor, pad=7)
        return img

    def column(img, cam, notes, side, x, top, bottom, fs=31, gap=74):
        """labels in a column at pixel x ('l': text to the right of x, 'r': to its left), each as near its point's height as
        the others allow (gap apart, between top and bottom), with a leader to the point: notes [(text, world point)]"""
        d = ImageDraw.Draw(img)
        f = R.font(fs)
        pts = sorted([(cam.project(pt), text) for text, pt in notes], key=lambda q: q[0][1])
        ys = []
        for (px, py), _ in pts:
            ys.append(max(py, top if not ys else ys[-1] + gap))
        over = ys[-1] - bottom if ys else 0
        if over > 0:                                         # pushed past the bottom: pull up from the end
            ys[-1] = bottom
            for i in range(len(ys) - 2, -1, -1):
                ys[i] = min(ys[i], ys[i + 1] - gap)
        for ((px, py), text), ty in zip(pts, ys):
            ex = x - 12 if side == 'l' else x + 12
            for col, w in ((R.BG, 7), (R.INK, 2)):
                d.line([px, py, ex, ty], fill=col, width=w)
            d.ellipse([px - 6, py - 6, px + 6, py + 6], fill=R.INK, outline=R.BG)
            R.label(d, (x, ty), text, f, anchor='lm' if side == 'l' else 'rm', pad=7)
        return img

    def P_(name, m, mat, grp=None, **kw):
        p = R.Part(name, m, mat, **kw); p.grp = grp or name
        return p

if 'module' in SHOTS:
    ps = [P_('diffuser', K['diffuser'], 'white'), P_('panel', K['panel'], 'panel'), P_('splice', K['splice'], 'pale'),
          P_('standoffs', K['standoffs'], 'brass'), P_('carrier', K['carrier'], 'pale'), P_('s3', K['s3'], 'pcb'),
          P_('end_plate', K['end_plate'], 'pale')]
    size = (2600, 1350)
    e = np.array((0.30, 1.0, 0.55)); e /= np.linalg.norm(e)
    tgt = np.array([0.0, 40.0, ZC - 2.0])
    cam = R.Cam(R.look_at(tgt + 1000 * e, tgt), size, yfov=0.32)
    im = R.Scene(ps).render(cam, ground=False)
    top_l = [(x, z, y0) for x, z, y0 in PLACES if x < -180 and z > ZC][0]
    cb, eb = K['carrier'].bounding_box(), K['end_plate'].bounding_box()
    sp = [(x, z, y0) for x, z, y0 in ALL_PLACES if abs(x + 108.7) < 0.1][0]
    notes = [
        ('two P3 panels, joined by splice plates', (0.0, 40.0, ZC + 38.0), (-60, -330), 'mm'),
        (f'12 standoffs: springs go over {V.N_SPRINGS} of them\nonce the module is in the case (none on\nthe mid-panel ones, like this one)', (sp[0], sp[2] + 29.0, sp[1]), (80, -200), 'lm'),
        ('diffuser halves (the pale edge) on the front', (150.0, 18.0, 108.8), (-130, -330), 'mm'),
        ('S3 on its carrier (PETG)', (165.0, 55.6, 60.0), (-60, -330), 'rm'),
        ('end plate A (PETG) and its bumper', (eb[0] + 6.0, eb[4], 88.0), (0, 380), 'mm'),
    ]
    im = callouts(im, cam, notes)
    im = column(im, cam, [('USB-C frame, at the end wall', (cb[3] - 1.0, 40.0, 42.0)), ('bumper: 0.2 off the end wall', (cb[3], 39.0, 28.0))],
                'l', 600, 1100, size[1] - 60, gap=90)
    save(R.titled(im, '128 P3 V7: the module, wired and tested on the bench before it goes into the case',
                  'Seen from behind (the S3 end is on the left here). Part of the module but not drawn: the cables and the encoder on its cable.'),
         'p3x2-v7-5-module.png')

if 'apart' in SHOTS:
    SPRING_LABEL = ('6  eight springs (none on the\n    mid-panel standoffs)' if V.N_SPRINGS == 8 else '6  a spring over each standoff')
    off = dict(sleeve=(0, -330, 0), knob=(0, -330, 45), sheet=(0, -240, 0), diffuser=(0, -170, 0), module=(0, -80, 0),
               encoder=(0, -80, 175), springs=(0, -35, 0), door_a=(-14, 115, 0), door_b=(14, 115, 0), under=(0, 115, -40))
    groups = [('sleeve', N['a'], 'sleeve', 'sleeve'), ('sleeve_b', N['b'], 'sleeve', 'sleeve'), ('keys', K['keys'], 'key', 'sleeve'),
              ('collar', K['collar'], 'sleeve', 'sleeve'), ('knob', KNOB, 'knob', 'knob'),
              ('sheet', K['sheet'], 'acrylic', 'sheet'), ('diffuser', K['diffuser'], 'white', 'diffuser'),
              ('panel', K['panel'], 'panel', 'module'), ('standoffs', K['standoffs'], 'brass', 'module'), ('splice', K['splice'], 'pale', 'module'),
              ('carrier', K['carrier'], 'pale', 'module'), ('s3', K['s3'], 'pcb', 'module'), ('end_plate', K['end_plate'], 'pale', 'module'),
              ('encoder', K['encoder'], 'pcb', 'encoder'), ('springs', coils(), 'spring', 'springs'),
              ('door_a', DR['a'], 'petg', 'door_a'), ('door_b', DR['b'], 'petg', 'door_b'), ('window', WIN, 'window', 'door_b'),
              ('under', UNDER, 'screw', 'under')]
    ps = [P_(n, m, mat, grp).moved(offset=off[grp]) for n, m, mat, grp in groups]
    for p in ps:
        p.grp = [g for n, m, mat, g in groups if n == p.name][0]
    size = (2800, 1650)
    e = np.array((-0.62, 1.0, 0.78)); e /= np.linalg.norm(e)
    tgt = np.array([-30.0, -90.0, ZC + 5.0])
    cam = R.Cam(R.look_at(tgt + 1650 * e, tgt), size, yfov=0.40)
    im = R.Scene(ps).render(cam, ground=False)

    def at(grp, x, y, z):
        o = off[grp]
        return (x + o[0], y + o[1], z + o[2])
    left = [
        ('1  sleeve: two halves glued over two keys;\n    the collar into the knob hole', at('sleeve', 150.0, 60.0, Z_TOP)),
        ('4  sleeve face down: the acrylic in,\n    then the module', at('sheet', 150.0, 15.2, Z1 - 3.0)),
        ('    the module\'s diffuser halves,\n    on the panels\' front', at('diffuser', 120.0, 19.0, Z1 - 1.0)),
    ]
    right = [
        ('5  encoder up into its collar, nut on', at('encoder', 157.0, 45.0, 118.0)),
        ('2  the module, on the bench:\n    S3 carrier, standoffs, end plate A,\n    splice plates, diffuser halves,\n    cables, encoder\n3  bench test: lit, knob, WiFi', at('module', -60.0, 39.4, ZC + 30.0)),
        (SPRING_LABEL, at('springs', -183.25, 70.0, ZC + 35.0)),
        ('7  door B on first, then door A\n    over its edge', at('door_a', -120.0, V.Y_OUT, Z1 - 8.0)),
        ('    six M3 x 10 flat heads from below', at('under', -85.0, V.UNDER_Y, -6.0)),
    ]
    im = column(im, cam, left, 'r', 650, 150, size[1] - 60, gap=90)
    im = column(im, cam, right, 'l', 2090, 150, size[1] - 60, gap=90)
    save(R.titled(im, '128 P3 V7, apart: the parts in the order they go together',
                  'Seen from behind and above; the steps are the README\'s build order. Springs drawn in heavier wire; cables not drawn.'),
         'p3x2-v7-3-apart.png')

if 'back' in SHOTS:
    ps = [P_('sleeve_a', N['a'], 'sleeve'), P_('sleeve_b', N['b'], 'sleeve'), P_('collar', K['collar'], 'sleeve'), P_('knob', KNOB, 'knob'),
          P_('door_a', DR['a'], 'door'), P_('door_b', DR['b'], 'door'), P_('window', WIN, 'window'), P_('under', UNDER, 'head')]
    sc = R.Scene(ps, ground=None)
    tgt = np.array([0.0, 50.0, ZC])
    size = (2700, 1100)
    e1 = np.array((0.42, 1.0, 0.40)); e1 /= np.linalg.norm(e1)
    c1 = R.Cam(R.look_at(tgt + 1000 * e1, tgt), size, yfov=0.33)
    a = sc.render(c1, exposure=1.15)
    g = V.LAP_C / 2                                         # the split on the doors' outer face: the scarf's outer edge, then
    xo, zs = V.XS + V.LAP / 2 - g + V.LAP_C / 2, V.Z1 - V.SPLIT_TOP   # the plain cut over the top SPLIT_TOP
    split = [(xo, V.Y_OUT + 0.05, V.Z0 + 5.0), (xo, V.Y_OUT + 0.05, zs), (V.XS, V.Y_OUT + 0.05, zs), (V.XS, V.Y_OUT + 0.05, V.Z1 - 5.0)]   # (5 in from the bore: the sleeve's edge hides the rest)
    d = ImageDraw.Draw(a)
    d.line([tuple(c1.project(p)) for p in split], fill=(240, 200, 60), width=5)
    wx, wz = V.DR._xz(V.DR.S3_NEO)
    cl = sorted((m.bounding_box() for m in V.cleat_bosses(P)[0].decompose()), key=lambda b: b[0])[0]
    kb = KNOB.bounding_box()
    a = column(a, c1, [
        ('the knob', ((kb[0] + kb[3]) / 2, (kb[1] + kb[4]) / 2, kb[5])),
        ('USB-C slot in\nthe end wall', (V.BHX + 5.0, 40.0, 42.0)),
        ('door B, 178.8 wide:\non first', (120.0, V.Y_OUT, ZC + 18.0)),
        ('status window\nand Boot funnel', (V.W.PANEL_CX + wx, V.Y_OUT, wz)),
    ], 'r', 560, 170, size[1] - 70, gap=120)
    a = column(a, c1, [
        ('45° scarf (drawn yellow):\ndoor A over door B', (xo, V.Y_OUT, ZC - 25.0)),
        ('door A, 226.8 wide:\nacross the seam', (-90.0, V.Y_OUT, ZC + 5.0)),
        ('cleat insert (four),\nbetween the louvers', ((cl[0] + cl[3]) / 2, V.Y_OUT, (cl[2] + cl[5]) / 2)),
    ], 'l', 2170, 170, size[1] - 70, gap=120)
    c2 = R.Cam(R.look_at(tgt + np.array([0.0, 0.0, -900.0]), tgt, (0, -1, 0)), (2700, 760), xmag=225.0)
    b = sc.render(c2, exposure=1.5)
    b = column(b, c2, [
        ('six M3 x 10 flat heads, in one line along the back', (85.0, V.UNDER_Y, -1.0)),
    ], 'l', 1500, 690, 720, gap=90)
    b = column(b, c2, [('the seam between\nthe sleeve halves', (0.0, 20.0, -1.0))], 'r', 900, 690, 720)
    def headed(img, text):
        from PIL import Image
        out = Image.new('RGB', (img.width, img.height + 70), R.BG)
        out.paste(img, (0, 70))
        ImageDraw.Draw(out).text((30, 14), text, font=R.font(38, 'SemiBold'), fill=R.INK)
        return out
    a, b = headed(a, 'From behind and above'), headed(b, 'From below (front edge at the top, back edge at the bottom)')
    save(R.titled(R.stack([a, b]), '128 P3 V7, shut, from behind: two doors close the back, screwed from below',
                  "The doors (black PETG) drawn lighter so their edges show; the screw heads (black) drawn light. Doors 4.2 mm inside the back edge; cleat and labels not drawn."), 'p3x2-v7-4-back.png')
