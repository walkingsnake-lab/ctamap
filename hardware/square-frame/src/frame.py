"""Square wall frame for one Waveshare RGB-Matrix-P3-64x64 (192 x 192 mm) and a Matrix Portal S3. A personal build,
separate from the Trackside boards. Draft 4, Dec 12 2026: fit-checked here (checks.py), nothing printed, nothing measured.
Panel numbers marked EST come from Waveshare's drawing or product photo, or from the bar builds, and must be checked on
the real panel before a full print (coupons.py has the check prints). The S3 is sized from Adafruit's 5778 CAD model.

Frame: x right seen from the front, z up, y back from the mat's front face (y = 0). Panel centre at x = z = 0. Units mm.

Three prints: diffuser (white face + black grid), mat, back frame. Assembly is in ../README.md.
The back frame prints on its wall face with no supports: a 12 mm fence with vent windows, a spine and cross bar on the
bed, and posts, stand-offs, locating tabs and the cable saddle rising from them.
"""
import manifold3d
from manifold3d import Manifold, CrossSection

ADD = manifold3d.OpType.Add

# ---- panel (Waveshare RGB-Matrix-P3-64x64)
PAN = 192.0                  # outline, square (drawing)
PAN_T = 14.0                 # LED faces to the back rim (drawing; EST to 0.5: the 64x32 measured 14.5)
PITCH, COLS = 3.0, 64
# brass M3 inserts on the panel back, front-view (x, z).
# Corners: the owner's steel-rule measurements on the panel (Dec 13): 173 across (top pair and bottom pair), 158 up (left
# pair and right pair), the top-left insert's near edge 6 from the back's left edge and 13 from its top edge. Taken as centred.
# The other four and the headers: the Dec 12 photo's positions, scaled by 173/176.15 in x and 158/159.8 in z. That photo was
# scaled to a 192 mm outline, but the back of the housing is about 190 x 189 (the LED face is 192), so it read 1.8% wide and
# 1.1% tall: 176 x 160, and a back frame printed to it did not go on. Good to about 0.5 mm; HOLE's float is sized for that.
INSERTS = {'left': (-85.6, 0.0), 'right': (85.6, 0.0), 'top': (-7.3, 86.9), 'bottom': (7.3, -86.9),
           'tl': (-86.5, 79.0), 'tr': (86.5, 79.0), 'bl': (-86.5, -79.0), 'br': (86.5, -79.0)}
PICKUPS = ('tl', 'tr', 'bl', 'br')          # the back frame bolts to the four outer corners: widest spread, clear of the S3
HDR_IN, HDR_IN_SIZE = (55.8, 50.0), (14.0, 36.0)     # data-in header centre, front view, and its window: it stands upright (owner's photo)
HDR_PWR, HDR_PWR_SIZE = (-13.7, 45.7), (17.0, 25.0)  # 4-pin power header

# ---- diffuser (the bar's proven numbers)
SKIN, GRID_H = 0.2, 1.5      # one first layer of white; black grid behind it
RIB = 0.7                    # two 0.4-nozzle lines (bar, Dec 4)
SK_T, SK_D, SK_CLR, BUMP = 1.2, 3.0, 0.15, 0.2     # skirt wall, depth behind the grid, clearance to the panel, snap bump
DIF_HALF = PAN / 2 + SK_CLR + SK_T                 # 97.35: the diffuser's outline
DIF_T = SKIN + GRID_H                              # 1.7

# ---- mat
BORDER = 12.0
MAT_HALF = PAN / 2 + BORDER                        # 108: a 216 square
LIP_T = 1.2                                        # front lip: the diffuser face sits this far behind the mat's face
LIP_HALF = 96.6                                    # lip opening: covers 0.75 of the diffuser's rim, 0.6 clear of the edge pixels
MAT_CLR = 0.3
BORE_HALF = DIF_HALF + MAT_CLR                     # 97.65
EDGE_R, CHAMF = 1.0, 0.6                           # outer corner radius seen from the front; front outer chamfer

# ---- stack along y, front to wall
Y_DIF = LIP_T
Y_LED = Y_DIF + DIF_T
Y_PB = Y_LED + PAN_T                               # panel back rim: 16.9
# S3 (draft 3): flat, component face toward the PANEL (ribbon header, USB-C and the tall parts are all on that face: user,
# Dec 12), bare socket toward the wall. USB-C edge down.
S3_L, S3_W = 63.5, 44.45
S3_HOLES_B = ((7.62, 15.875), (7.62, 35.56), (48.26, 35.56), (48.26, 15.875))   # board frame: bx from the USB edge, by across
S3_IDC_B = (57.15, 22.23)                          # 2x8 header / socket centre (Adafruit board file)
S3_USB_BY = 8.255
S3_USB_Z = -52.0                                   # the board's USB edge (bx = 0), front-view z
S3_BY0_X = 22.2                                    # by = 0 edge, front-view x; by runs toward -x (the board is seen from its back)
HDR_H = 10.64                                      # shrouded ribbon header above the board (Adafruit's 5778 model)
FRONT_ENV = 16.0                                   # header + the ribbon plug standing out of it + the ribbon's bend (plug part EST)
COMP_ENV = 5.8
SOCK_ENV, SOCK_HALF, SOCK_LEN = 5.6, 2.2, 12.8     # the socket on the back: height, half width, half length (Adafruit's 5778 model)
USB_UP, USB_H = 1.1, 3.2                           # USB-C: its centre and its shell's top above the component face (model)
Y_S3C = Y_PB + FRONT_ENV + 1.0                     # component face: 31.9
Y_S3B = Y_S3C + 1.6                                # back face: 33.5
STANDOFF = 3.0
Y_BF = Y_S3B + STANDOFF                            # bed parts' front face: 36.5. The socket (to 42.0) goes through a window
BED_T = 8.0
Y_WALL = Y_BF + BED_T                              # 44.5: the frame's total depth off the wall
FENCE = 12.0
MAT_D = Y_WALL - FENCE                             # mat depth: 32.5
POST_GAP = 0.5                                     # posts stop this short of the panel rim; the panel screws pull the panel back
                                                   # onto them. No foam washers: fits panels 13.5-14.5 thick (PAN_T is the number to set)

# ---- back frame
BF_HALF = MAT_HALF - 1.5                           # fence outline 2 mm inside the mat's: a shadow line, never proud
RING_IN = 90.0                                     # fence inner edge: the band sits on the mat's back edge and 7.65 inside the bore
VENT_H = (MAT_D + 3.0, MAT_D + 8.0)               # vent windows through the fence (y): 18 mm bridges (review: 36-48 sagged)
BAR_W = 14.0
HOLE = 5.0                                         # under M3 flanged button heads (flange 6.9): +/-1.0 mm float (bar: 4.5, +/-0.75)
MAT_HOLE = 4.0                                     # mat screws: +/-0.5, so the back frame can follow the panel's inserts
TIP_D, TIP_H = 8.5, 2.0                             # the post's last 2 mm: the round boss beside each corner insert may stand proud
POST_D, CBORE = 13.0, 9.5                          # long posts to the panel: OD, and the bore a driver and flange head go down
SEAT_T = 3.0                                       # post floor the head sits on
PILOT_M25, LEAD = 2.4, 0.5                         # M2.5 into PETG with a lead-in (bar)
INSERT_D, INSERT_DEPTH = 4.0, 8.0                  # M3 heat-set inserts in the mat's back corners (EST: match the insert's spec)
CORNER = 102.0                                     # mat screws at (+/-, +/-) this; the 6.5 counterbore leaves 1.25 of fence outside it
MAT_CBORE = 6.5
KEY_X, KEY_Z = 58.0, 60.0                          # keyhole entries (x +/-), in the cross bar; the slot runs up from here
XBAR = (52.0, 82.0)                                # the cross bar (z)
KEY_ENTRY, KEY_SLOT, KEY_TRAVEL = 10.0, 4.8, 12.0
KEY_SLOT_WIDE = 5.6                                # the right-hand keyhole: +/-1 mm on the 116 screw spacing
VENTS = ((-54.0, -36.0), (-30.0, -12.0), (12.0, 30.0), (36.0, 54.0))
LOC_T, LOC_CLR = 3.0, 0.6                          # locating tabs: the back frame drops into the mat's bore before any screw   # bar v2/v3 keyholes (entry 8.0 there), travel doubled (review: 6 was too little)
KEY_HEAD, KEY_LIP = 10.5, 1.6                      # head pocket (a #8 pan head is up to ~8.4) and the lip in front of the wall
USB_NOTCH_W = 9.0                                  # cable notch in the mat's bottom wall, open to its back edge


def box(x0, x1, y0, y1, z0, z1):
    return Manifold.cube([x1 - x0, y1 - y0, z1 - z0]).translate([x0, y0, z0])


def cyl_y(x, z, y0, y1, d, n=48):
    """cylinder along +y"""
    return Manifold.cylinder(y1 - y0, d / 2, d / 2, n).rotate([-90, 0, 0]).translate([x, y0, z])


def rsq_y(half, r, y0, y1, n=32):
    """rounded square in x-z, extruded along y"""
    cs = CrossSection.square([2 * (half - r), 2 * (half - r)], center=True).offset(r, manifold3d.JoinType.Round, circular_segments=n)
    return Manifold.extrude(cs, y1 - y0).rotate([-90, 0, 0]).translate([0, y0, 0])


def s3_xz(bx, by):
    return S3_BY0_X - by, S3_USB_Z + bx


# ------------------------------------------------------------------ diffuser
def diffuser(part='both'):
    """part: 'face' (white, the first layer), 'grid' (black, the rest) or 'both'. Prints face down."""
    h, g, y0 = DIF_HALF, PAN / 2, Y_DIF
    face = box(-h, h, y0, y0 + SKIN, -h, h)
    if part == 'face':
        return face
    border = box(-h, h, y0 + SKIN - 0.01, y0 + DIF_T, -h, h) - box(-g + 0.3, g - 0.3, y0, y0 + 5, -g + 0.3, g - 0.3)
    skirt = box(-h, h, y0 + DIF_T - 0.01, y0 + DIF_T + SK_D, -h, h) - box(-g - SK_CLR, g + SK_CLR, y0, y0 + 20, -g - SK_CLR, g + SK_CLR)
    ribs = []
    for i in range(1, COLS):
        p = -g + i * PITCH
        ribs.append(box(p - RIB / 2, p + RIB / 2, y0 + SKIN - 0.01, y0 + DIF_T, -g + 0.3, g - 0.3))
        ribs.append(box(-g + 0.3, g - 0.3, y0 + SKIN - 0.01, y0 + DIF_T, p - RIB / 2, p + RIB / 2))
    d = border + skirt + Manifold.batch_boolean(ribs, ADD)
    yb = y0 + DIF_T + SK_D - 1.2                   # snap bumps 1.2 short of the skirt's tip, as on the bar
    for c in (-g / 2, g / 2):
        for sx in (-1, 1):
            b = Manifold.cylinder(6, 0.9, 0.9, 32, True).translate([sx * (g + SK_CLR), yb, c])
            lo, hi = sorted((sx * (g + SK_CLR - BUMP), sx * (g + SK_CLR + 0.3)))
            d += b ^ box(lo, hi, yb - 1, yb + 1, c - 3, c + 3)
        b = Manifold.cylinder(6, 0.9, 0.9, 32, True).rotate([0, 90, 0]).translate([c, yb, -g - SK_CLR])
        d += b ^ box(c - 3, c + 3, yb - 1, yb + 1, -g - SK_CLR - 0.3, -g - SK_CLR + BUMP)
    return d - face if part == 'grid' else d + face


# ------------------------------------------------------------------ mat
def mat():
    outer = rsq_y(MAT_HALF, EDGE_R, CHAMF, MAT_D) + Manifold.batch_hull(
        [rsq_y(MAT_HALF - CHAMF, max(EDGE_R - CHAMF, 0.2), 0, 0.01), rsq_y(MAT_HALF, EDGE_R, CHAMF, CHAMF + 0.01)])
    m = outer - box(-LIP_HALF, LIP_HALF, -1, MAT_D + 1, -LIP_HALF, LIP_HALF) - box(-BORE_HALF, BORE_HALF, LIP_T, MAT_D + 1, -BORE_HALF, BORE_HALF)
    for sx in (-1, 1):
        for sz in (-1, 1):
            m -= cyl_y(sx * CORNER, sz * CORNER, MAT_D - INSERT_DEPTH, MAT_D + 1, INSERT_D, 32)
    ux, _ = s3_xz(0, S3_USB_BY)                   # USB-C cable notch, bottom wall, open to the back edge (hidden from the front)
    m -= box(ux - USB_NOTCH_W / 2, ux + USB_NOTCH_W / 2, Y_S3C - USB_UP - 3.5, MAT_D + 1, -MAT_HALF - 1, -BORE_HALF + 1)
    return m


# ------------------------------------------------------------------ back frame
def keyhole(x, slot=None):
    """cut into the cross bar from its wall face: entry hole, a slot running up, a pocket behind the lip for the head"""
    z0, z1 = KEY_Z, KEY_Z + KEY_TRAVEL; slot = slot or KEY_SLOT
    pocket = Manifold.hull(cyl_y(x, z0, Y_BF + 1.0, Y_WALL - KEY_LIP, KEY_HEAD + 1) + cyl_y(x, z1, Y_BF + 1.0, Y_WALL - KEY_LIP, KEY_HEAD + 1))
    slot = Manifold.hull(cyl_y(x, z0, Y_WALL - KEY_LIP - 1, Y_WALL + 1, slot) + cyl_y(x, z1, Y_WALL - KEY_LIP - 1, Y_WALL + 1, slot))
    return pocket + slot + cyl_y(x, z0, Y_WALL - KEY_LIP - 1, Y_WALL + 1, KEY_ENTRY)


BRIDGE_LH = 0.2                                    # the back frame's layer height: the screw seats below are drawn for it


def seat_bridge(x, z, seat, bore_d, hole_d, y_tip):
    """Everything cut for one screw seat that prints as a bridge (wall face down, the bore opening onto the bed).
    A floor with a round hole in it sags into strands round the hole, and a skin left over the hole strings across the
    bore. Sequential bridging, as on the bar's tray posts (drawer.floor_bridge_cuts, Nov 3): the seat's first layer is
    cut as a slot the hole's width right across the bore, so every strand runs wall to wall; the second as a square the
    hole's size, bridging the other way over the first; the round hole starts above."""
    h = hole_d / 2
    bore = cyl_y(x, z, seat, Y_WALL + 1, bore_d)
    slot = box(x - h, x + h, seat - BRIDGE_LH, seat + 0.01, z - bore_d, z + bore_d) ^ cyl_y(x, z, seat - BRIDGE_LH, seat + 0.01, bore_d)
    sq = box(x - h, x + h, seat - 2 * BRIDGE_LH, seat - BRIDGE_LH + 0.01, z - h, z + h)
    return bore + slot + sq + cyl_y(x, z, y_tip, seat - 2 * BRIDGE_LH + 0.01, hole_d, 32)


def back_frame():
    xs = [s3_xz(bx, by)[0] for bx, by in S3_HOLES_B]; zs = [s3_xz(bx, by)[1] for bx, by in S3_HOLES_B]
    ux, _ = s3_xz(0, S3_USB_BY); ix, iz = s3_xz(*S3_IDC_B)
    fence = rsq_y(BF_HALF, EDGE_R, MAT_D, Y_WALL) - box(-RING_IN, RING_IN, 0, 99, -RING_IN, RING_IN)
    parts = [fence,
             box(-BAR_W / 2, BAR_W / 2, Y_BF, Y_WALL, -RING_IN - 1, RING_IN + 1),              # spine
             box(-RING_IN - 1, RING_IN + 1, Y_BF, Y_WALL, XBAR[0], XBAR[1]),                   # cross bar: the keyholes
             box(min(xs) - 7, max(xs) + 7, Y_BF, Y_WALL, S3_USB_Z - 4, max(zs) + 7),           # S3 pad
             box(ux - 9, ux + 9, Y_BF, Y_WALL, -93, -82),                                      # cable-tie tab under the plug
             box(ux - 3, ux + 3, Y_S3C - USB_UP + 2.2, Y_BF + 0.01, -93, -88)]                 # saddle: the cable lies on it, 0.2 clear
    b = BORE_HALF - LOC_CLR                                                                 # locating tabs into the mat's bore
    parts += [box(-12, 12, MAT_D - LOC_T, MAT_D + 0.01, b - 3.5, b), box(-30, -8, MAT_D - LOC_T, MAT_D + 0.01, -b, -b + 3.5),
              box(b - 3.5, b, MAT_D - LOC_T, MAT_D + 0.01, -12, 12), box(-b, -b + 3.5, MAT_D - LOC_T, MAT_D + 0.01, -12, 12)]
    for k in PICKUPS:                                                                       # posts toward the panel's inserts
        x, z = INSERTS[k]
        parts.append(cyl_y(x, z, Y_PB + POST_GAP + TIP_H, Y_WALL, POST_D))
        parts.append(cyl_y(x, z, Y_PB + POST_GAP, Y_PB + POST_GAP + TIP_H + 0.01, TIP_D))   # necked tip: lands on the insert's own boss only
        parts.append(box(min(x, 0), max(x, 0), Y_BF, Y_WALL, z - 4, z + 4) ^ box(-RING_IN - 1, RING_IN + 1, 0, 99, -99, 99))
    for bx, by in S3_HOLES_B:                                                               # stand-offs under the board's back face
        x, z = s3_xz(bx, by)
        parts.append(cyl_y(x, z, Y_S3B, Y_BF + 0.01, 6.0))
    bf = Manifold.batch_boolean(parts, ADD)
    for a, b in VENTS:                                                                      # vents: 18 mm windows, the same on all four sides
        bf -= box(a, b, VENT_H[0], VENT_H[1], RING_IN - 1, BF_HALF + 1) + box(a, b, VENT_H[0], VENT_H[1], -BF_HALF - 1, -RING_IN + 1)
        bf -= box(RING_IN - 1, BF_HALF + 1, VENT_H[0], VENT_H[1], a, b) + box(-BF_HALF - 1, -RING_IN + 1, VENT_H[0], VENT_H[1], a, b)
    bf -= box(ix - SOCK_LEN - 1.2, ix + SOCK_LEN + 1.2, Y_BF - 1, Y_WALL + 1, iz - SOCK_HALF - 1.0, iz + SOCK_HALF + 1.0)   # window for the socket
    bf -= box(ux - USB_NOTCH_W / 2, ux + USB_NOTCH_W / 2, MAT_D - 1, MAT_D + 2.0, -BF_HALF - 1, -RING_IN + 1)   # cable relief in the fence
    for sx in (-1, 1):                                                                      # two slots for a cable tie
        bf -= box(ux + sx * 5.0 - 1.2, ux + sx * 5.0 + 1.2, Y_BF - 1, Y_WALL + 1, -91.0, -85.0)
    bf -= box(ux - 6.2, ux + 6.2, Y_WALL - 1.5, Y_WALL + 1, -91.0, -85.0)                    # the strap lies in this channel, below the wall face
    for bx, by in S3_HOLES_B:                       # M2.5 x 8 from the board's component face into pilots, with a lead-in
        x, z = s3_xz(bx, by)
        bf -= cyl_y(x, z, Y_S3B - 1, Y_S3B + 8, PILOT_M25, 24)
        bf -= Manifold.cylinder(LEAD + 0.01, PILOT_M25 / 2 + LEAD, PILOT_M25 / 2, 24).rotate([-90, 0, 0]).translate([x, Y_S3B - 0.01, z])
    seat = Y_PB + POST_GAP + SEAT_T
    for k in PICKUPS:                               # M3 x 8 flanged button heads go down the bore onto a floor at the panel end
        x, z = INSERTS[k]
        bf -= seat_bridge(x, z, seat, CBORE, HOLE, Y_PB)
    for sx in (-1, 1):
        bf -= keyhole(sx * KEY_X, KEY_SLOT if sx < 0 else KEY_SLOT_WIDE)
        for sz in (-1, 1):                          # mat screws: M3 x 10 from the wall face, heads in a counterbore
            bf -= seat_bridge(sx * CORNER, sz * CORNER, MAT_D + 4.0, MAT_CBORE, MAT_HOLE, MAT_D - 1)
    return bf


# ------------------------------------------------------------------ stand-ins for checks and renders
def panel_slab():
    return box(-PAN / 2, PAN / 2, Y_LED, Y_PB, -PAN / 2, PAN / 2)


def s3_box(bx0, bx1, by0, by1, y0, y1):
    (xa, za), (xb, zb) = s3_xz(bx0, by0), s3_xz(bx1, by1)
    return box(min(xa, xb), max(xa, xb), y0, y1, min(za, zb), max(za, zb))


def s3_parts():
    """stand-in from Adafruit's 5778 Matrix Portal S3 model (board frame: bx from the USB edge, by across; component face toward the panel)"""
    return dict(pcb=s3_box(0, S3_L, 0, S3_W, Y_S3C, Y_S3B),
                idc=s3_box(51.4, 62.9, 7.2, 37.2, Y_S3C - FRONT_ENV, Y_S3C),          # shrouded header 52.4-61.9 x 8.3-36.2 + the ribbon plug
                comps=s3_box(4.0, 54.0, 0.2, 44.2, Y_S3C - 5.7, Y_S3C),                # tallest other part 5.64 (model)
                posts=s3_box(55.5, 61.1, 1.7, 42.9, Y_S3C - 3.1, Y_S3C) - s3_box(50, 64, 7.3, 37.3, 0, 99),   # the two M3 power posts
                sock=s3_box(55.0, 59.3, 9.5, 34.95, Y_S3B, Y_S3B + SOCK_ENV),
                usb=s3_box(0, 7.93, 3.79, 12.73, Y_S3C - USB_H, Y_S3C))


def usb_plug(length=25.0):
    """the largest spec USB-C plug housing (12.85 x 7.0) seated in the S3, an overmould pointing down, then the cable"""
    ux, uz = s3_xz(0, S3_USB_BY); yc = Y_S3C - USB_UP
    plug = box(ux - 6.43, ux + 6.43, yc - 3.5, yc + 3.5, uz - length, uz - 0.5)
    cable = Manifold.cylinder(70, 2.0, 2.0, 24).rotate([180, 0, 0]).translate([ux, yc, uz - length])
    return plug, cable


if __name__ == '__main__':
    print(dict(Y_PB=Y_PB, Y_S3C=Y_S3C, MAT_D=MAT_D, Y_BF=Y_BF, Y_WALL=Y_WALL, MAT=2 * MAT_HALF, BORE=round(2 * BORE_HALF, 2),
               BF=2 * BF_HALF, CORNER=round(CORNER, 2)))
