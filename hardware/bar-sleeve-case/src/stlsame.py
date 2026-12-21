"""Does a fresh build match a committed STL set?  python3 stlsame.py <built dir> <committed dir> [--tol 1e-4]

The same files in both (folders included), and each file either byte for byte the same or the same solid: both
watertight, volumes within 1e-3 mm3, bounds within tol, and every vertex of each within tol of the other's surface.
Why (Dec 20): manifold can triangulate a large flat face with holes differently on another machine (an extra vertex on a
long edge, a different fan), so CI's build of the V6.1 sleeves differed byte for byte from the same code's build here,
with the same pins and the same volume. V6.0's sleeves happened not to. A byte compare still passes first; this only
decides whether bytes that differ are the same part."""
import os, sys
import numpy as np
import trimesh

VOL_TOL = 1e-3


def files(root):
    out = []
    for d, _, fs in os.walk(root):
        out += [os.path.relpath(os.path.join(d, f), root) for f in fs]
    return sorted(out)


def same_solid(a, b, tol):
    """(ok, what): a and b are the same solid to tol"""
    ta, tb = trimesh.load(a), trimesh.load(b)
    if not (ta.is_watertight and tb.is_watertight):
        return False, f'watertight {ta.is_watertight} / {tb.is_watertight}'
    dv = abs(ta.volume - tb.volume)
    db = float(np.abs(ta.bounds - tb.bounds).max())
    if dv > VOL_TOL or db > tol:
        return False, f'volume {ta.volume:.4f} / {tb.volume:.4f}, bounds {db:.2e} apart'
    d = max(float(np.abs(trimesh.proximity.closest_point(q, p.vertices)[1]).max()) for p, q in ((ta, tb), (tb, ta)))
    return d <= tol, f'{len(ta.faces)} / {len(tb.faces)} faces, volume {dv:.1e} apart, vertices at most {d:.1e} off the other surface'


def main(argv):
    tol = 1e-4
    if '--tol' in argv:
        i = argv.index('--tol')
        tol, argv = float(argv[i + 1]), argv[:i] + argv[i + 2:]
    built, kept = argv[:2]
    fb, fk = files(built), files(kept)
    bad = 0
    for f in sorted(set(fb) ^ set(fk)):
        print(f'only in {built if f in fb else kept}: {f}')
        bad += 1
    for f in sorted(set(fb) & set(fk)):
        pa, pb = os.path.join(built, f), os.path.join(kept, f)
        if open(pa, 'rb').read() == open(pb, 'rb').read():
            continue
        if not f.endswith('.stl'):
            print(f'differs: {f}')
            bad += 1
            continue
        ok, what = same_solid(pa, pb, tol)
        print(f'{"same solid" if ok else "DIFFERS"}: {f} ({what})')
        bad += not ok
    print('match' if not bad else f'{bad} file(s) do not match')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
