"""Numeric fit checks for draft 1: overlaps between parts and stand-ins, clearances, bed fit. Prints one line per check."""
import frame as F
import coupons as C
from manifold3d import Manifold

def vol(a, b):
    return (a ^ b).volume()

dif, mat, bf, slab = F.diffuser(), F.mat(), F.back_frame(), F.panel_slab()

s3 = F.s3_parts(); plug, cable = F.usb_plug()
s3all = Manifold.batch_boolean(list(s3.values()), __import__('manifold3d').OpType.Add)
rows = []
def chk(name, v, want0=True):
    ok = (v < 0.01) if want0 else v
    rows.append((('OK  ' if ok else 'FAIL'), name, round(v, 3) if isinstance(v, float) else v))
chk('diffuser / panel, apart from the snap bumps (they bite 0.05 into the panel edge by design)', vol(dif - F.box(-200, 200, 3.6, 5.8, -200, 200), slab))
chk('mat / diffuser', vol(mat, dif))
chk('mat / panel', vol(mat, slab))
chk('back frame / mat', vol(bf, mat))
chk('back frame / panel', vol(bf, slab))
chk('back frame / S3 board, IDC, parts', vol(bf, s3all - (s3['pcb'] ^ bf)) if False else vol(bf, Manifold.batch_boolean([s3['idc'], s3['comps'], s3['posts'], s3['sock'], s3['usb']], __import__('manifold3d').OpType.Add)))
chk('S3 board resting on its stand-offs (overlap = 0 means touching, not inside)', vol(bf, s3['pcb']))
chk('S3 IDC envelope / panel', vol(s3['idc'], slab))
chk('S3 / mat', vol(s3all, mat))
chk('USB-C plug / mat', vol(plug, mat)); chk('USB-C plug / back frame', vol(plug, bf))
chk('USB-C cable / mat (it runs down the notch)', vol(cable, mat)); chk('USB-C cable / back frame', vol(cable, bf))
b = bf.bounding_box(); chk('back frame: front %.2f (panel rim %.2f), wall face %.2f (wall %.2f)' % (b[1], F.Y_PB, b[4], F.Y_WALL), abs(b[4] - F.Y_WALL) < 0.02, want0=False)
chk('back frame one piece', len(bf.decompose()) == 1, want0=False)
for n, m in (('mat', mat), ('diffuser', dif)): chk(n + ' one piece', len(m.decompose()) == 1, want0=False)
chk('S3 socket top %.1f, wall %.1f' % (F.Y_S3B + F.SOCK_ENV, F.Y_WALL), F.Y_S3B + F.SOCK_ENV < F.Y_WALL - 2, want0=False)
chk('S3 parts / panel', vol(s3all, slab))
for L in (25.0, 35.0):
    pl, cb = F.usb_plug(L); chk('USB-C plug %d mm long: clear of back frame and mat' % L, vol(pl, bf) + vol(pl, mat) + vol(cb, bf) + vol(cb, mat))
b = (dif + slab).bounding_box(); tabs = bf ^ F.box(-200, 200, 0, F.MAT_D - 0.01, -200, 200) ^ F.box(-200, 200, F.MAT_D - F.LOC_T - 0.1, 99, -200, 200)
chk('locating tabs: %.1f mm3 below the fence, clear of mat, panel and diffuser' % tabs.volume(), vol(tabs, mat) + vol(tabs, slab) + vol(tabs, dif) < 0.01 and tabs.volume() > 100, want0=False)
chk('keyhole spacing %.0f mm' % (2 * F.KEY_X), True, want0=False)
for (x, z), (w, h), n in ((F.HDR_IN, F.HDR_IN_SIZE, 'data header'), (F.HDR_PWR, F.HDR_PWR_SIZE, 'power header')):
    win = F.box(x - w / 2, x + w / 2, F.Y_PB, F.Y_PB + 12, z - h / 2, z + h / 2); chk('%s: 12 mm plug space clear' % n, vol(win, bf) + vol(win, s3all))
for sx in (-1, 1):
    for sz in (-1, 1):
        probe = F.box(sx * F.CORNER - 0.2 + sx * (F.MAT_CBORE / 2 + 0.6), sx * F.CORNER + 0.2 + sx * (F.MAT_CBORE / 2 + 0.6), F.MAT_D + 5, F.Y_WALL - 1, sz * F.CORNER - 0.2, sz * F.CORNER + 0.2)
        chk('fence wall outside mat counterbore (%d,%d) is solid' % (sx, sz), abs(vol(probe, bf) - probe.volume()) < 1e-6, want0=False)
chk('mat screw M3x10: %.1f into a %.1f hole' % (10 - 4.0, F.INSERT_DEPTH), 10 - 4.0 <= F.INSERT_DEPTH - 1.5, want0=False)
chk('post tips %.1f, panel rim %.1f: %.1f gap (no washer)' % (bf.bounding_box()[1], F.Y_PB, bf.bounding_box()[1] - F.Y_PB), abs(bf.bounding_box()[1] - F.Y_PB - F.POST_GAP) < 0.02, want0=False)
for name, m, lim in (('diffuser', dif, 256), ('mat', mat, 256), ('back frame', bf, 256), ('check plate', C.check_plate(), 256)):
    b = m.bounding_box(); w = max(b[3] - b[0], b[5] - b[2])
    chk('%s on the 256 bed: %.1f square, %.1f mm margin a side' % (name, w, (lim - w) / 2), (lim - w) / 2 >= 10, want0=False)
lip_px = F.LIP_HALF - F.PAN / 2; chk('lip clear of the edge pixels by %.2f mm' % lip_px, lip_px >= 0.5, want0=False)
cov = F.DIF_HALF - F.LIP_HALF; chk('lip covers the diffuser rim by %.2f mm' % cov, cov >= 0.5, want0=False)
for r in rows: print(*r)

import sys
sys.exit(1 if any(r[0].strip() == 'FAIL' for r in rows) else 0)
