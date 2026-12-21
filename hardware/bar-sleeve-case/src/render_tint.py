"""Section through the front of the P3 V6 at x = 20, top and bottom edges, without and with the tint sheet (tint_sheet.py):
PARKED (Dec 20): the sheet is dropped and V6.1 (v6p3.py) asserts no sheet, so this runs at main c30acae only.
    python3 render_tint.py ../img/p3-v6-tint-section.png [TINT_T, default 1.6]
Each half is drawn by a run of this file with TINT_T set (case.py reads it at import)."""
import json, os, subprocess, sys

X0, X1 = 20.0, 20.2
COL = dict(sleeve='#8a5a3c', chassis='#2b2b2b', panel='#3d6b4f', diffuser='#e9e9e9', tint='#5b6470')


def polys():
    sys.argv = [sys.argv[0]]
    import v6p3 as S
    P = S.build()
    out = {}
    for k in ('sleeve', 'chassis', 'panel', 'diffuser', 'tint'):
        if k in P:
            cs = (P[k] ^ S.box(X0, X1, -5, 200, -5, 200)).rotate([0, 90, 0]).project()      # (z, y)
            out[k] = [[[float(a), float(b)] for a, b in p] for p in cs.to_polygons()]
    return dict(polys=out, H=S.H, D=S.D, y_face=S.Y_FACE, y_seat=S.C.Y_SEAT, tint=S.C.TINT_T)


if __name__ == '__main__':
    if os.environ.get('_TINT_DUMP'):
        print('JSON' + json.dumps(polys())); sys.exit()
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    out, t = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else '1.6')
    runs = []
    for tint in ('0', t):
        r = subprocess.run([sys.executable, __file__], env=dict(os.environ, TINT_T=tint, _TINT_DUMP='1'), capture_output=True, text=True, check=True)
        runs.append(json.loads(next(l for l in r.stdout.splitlines() if l.startswith('JSON'))[4:]))
    fig, axs = plt.subplots(2, 2, figsize=(11, 9), dpi=150)
    for c, R in enumerate(runs):
        for r, top in enumerate((True, False)):
            ax = axs[r][c]
            for k, pl in R['polys'].items():
                for p in pl:
                    ax.fill([q[1] for q in p], [q[0] for q in p], fc=COL[k], ec='k', lw=0.4)
            z0, z1 = (R['H'] - 12, R['H'] + 0.5) if top else (-0.5, 12)
            ax.set_xlim(-0.5, 24); ax.set_ylim(z0, z1); ax.set_aspect('equal'); ax.set_xlabel('depth from the hood\'s front edge, mm')
            name = f'with a {R["tint"]:g} mm tint sheet (case {R["D"]:.1f} deep)' if R['tint'] else f'as it is (case {R["D"]:.1f} deep)'
            ax.set_title(f'{"top" if top else "bottom"} edge, {name}', fontsize=10)
    fig.legend(handles=[plt.Rectangle((0, 0), 1, 1, fc=COL[k], ec='k') for k in COL], labels=['sleeve', 'chassis', 'panel', 'diffuser (white face, black grid)', 'tint sheet'], loc='lower center', ncol=5, fontsize=9)
    fig.savefig(out, bbox_inches='tight')
    print(out)
