"""Check prints for the square frame, to run before any full part (each is minutes, not hours).
  check_plate  1.2 mm sheet, panel-sized: a 4.5 mm hole over each of the eight brass inserts (photo estimates) and windows
               over the two headers. Lay it on the panel's back: an M3 should drop into every insert through its hole and
               both headers should show through their windows. Any miss: measure that insert from two edges and send it.
  corner       one corner of the diffuser and one of the mat, same frame as the full parts: snap the diffuser corner onto
               a panel corner, push the mat corner over it, check the lip covers no LEDs and the mat slides on with no play
  keyhole      a piece of the cross bar with one keyhole: hang it on the screw you will use, check the head passes the entry and the
               slot holds it
"""
from frame import *
from manifold3d import Manifold


def check_plate():
    t = 1.2
    s = box(-PAN / 2, PAN / 2, Y_PB, Y_PB + t, -PAN / 2, PAN / 2)
    for k, (x, z) in INSERTS.items():
        s -= cyl_y(x, z, Y_PB - 1, Y_PB + t + 1, 4.0)       # tighter than the frame's 5.0: a pass here leaves the frame +/-0.5 to spare
    for (x, z), (w, h) in ((HDR_IN, HDR_IN_SIZE), (HDR_PWR, HDR_PWR_SIZE)):
        s -= box(x - w / 2, x + w / 2, Y_PB - 1, Y_PB + t + 1, z - h / 2, z + h / 2)
    # big lightening windows keep it quick; ribs stay over every insert and a 5 mm border round each header window
    keep = Manifold()
    for (x, z), (w, h) in ((HDR_IN, HDR_IN_SIZE), (HDR_PWR, HDR_PWR_SIZE)):
        keep += box(x - w / 2 - 5, x + w / 2 + 5, 0, 99, z - h / 2 - 5, z + h / 2 + 5) - box(x - w / 2, x + w / 2, 0, 99, z - h / 2, z + h / 2)
    for cx in (-43, 43):
        for cz in (-40, 40):
            s -= box(cx - 30, cx + 30, Y_PB - 1, Y_PB + t + 1, cz - 30, cz + 30) - keep
    # a notch marks the top edge (the panel's arrows point up and right)
    s -= box(-4, 4, Y_PB - 1, Y_PB + t + 1, PAN / 2 - 4, PAN / 2 + 1)
    s -= box(76, 84, Y_PB - 1, Y_PB + t + 1, PAN / 2 - 4, PAN / 2 + 1)     # second notch: top-left when you look at the panel's back
    return s


def corner(part):
    """the top-right corner, 60 x 60 mm, of the diffuser or the mat"""
    k = box(PAN / 2 - 50, 200, -5, 99, PAN / 2 - 50, 200)
    return (diffuser() if part == 'diffuser' else mat()) ^ k


def keyhole_coupon():
    x = KEY_X
    return box(x - 15, x + 15, Y_BF, Y_WALL, XBAR[0], XBAR[1]) - keyhole(x)


def rings():
    """2.5 mm slices all the way round: the diffuser's skirt (with its snap bumps) and the mat's bore. They test the fits
    across the whole 192 mm, which the corners cannot."""
    y1 = Y_DIF + DIF_T + SK_D
    return diffuser() ^ box(-200, 200, y1 - 2.5, y1 + 1, -200, 200), mat() ^ box(-200, 200, 8.0, 10.5, -200, 200)


def post_coupon():
    """one corner of the back frame: a long post with its screw seat, a piece of fence with a vent window and a mat-screw hole"""
    return back_frame() ^ box(60, 200, 0, 99, 62, 200)


def standoff_coupon():
    x, z = s3_xz(*S3_HOLES_B[0])
    return back_frame() ^ box(x - 8, x + 8, 0, 99, z - 8, z + 8)


def wall_template():
    """a strip to mark the two wall screws: 3 mm holes at the keyholes' hanging positions, a straight top edge for a level"""
    t = 1.2; z = 0.0
    s = box(-KEY_X - 12, KEY_X + 12, 0, t, z - 10, z + 10)
    for sx in (-1, 1): s -= cyl_y(sx * KEY_X, z, -1, t + 1, 3.0)
    return s - box(-1, 1, -1, t + 1, z + 6, z + 11)      # centre mark


def diffuser_corner_parts():
    """the diffuser corner as two objects, one per filament (white face, black grid), registered to each other"""
    k = box(PAN / 2 - 50, 200, -5, 99, PAN / 2 - 50, 200)
    return diffuser('face') ^ k, diffuser('grid') ^ k, diffuser() ^ k
