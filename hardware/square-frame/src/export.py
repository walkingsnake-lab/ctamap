"""Writes every print file to ../stl, in print orientation. Multi-part prints (diffuser face + grid) share one origin."""
import os, numpy as np, trimesh, frame as F, coupons as C
OUT = '../stl'; os.makedirs(OUT, exist_ok=True)
R = lambda a, ax: trimesh.transformations.rotation_matrix(np.radians(a), ax)
up_front, up_back = R(90, [1, 0, 0]), R(-90, [1, 0, 0])      # front face on the bed / wall face on the bed
def tm(m, rot):
    g = m.to_mesh(); t = trimesh.Trimesh(g.vert_properties[:, :3], g.tri_verts); t.apply_transform(rot); return t
def save(name, m, rot, ref=None):
    """ref: zero against this manifold's bounds instead of the part's own (keeps multi-part prints registered)"""
    t = tm(m, rot); o = tm(ref, rot).bounds[0] if ref is not None else t.bounds[0]
    t.apply_translation(-o); t.export(os.path.join(OUT, name + '.stl')); print(name, t.bounds.round(2).tolist(), t.is_watertight)
both = F.diffuser(); dr, mr = C.rings()
save('1-check-plate', C.check_plate(), up_front)
cf, cg, cb = C.diffuser_corner_parts()
save('2-coupon-diffuser-corner-face', cf, up_front, cb)
save('2-coupon-diffuser-corner-grid', cg, up_front, cb)
save('2-coupon-diffuser-ring', dr, up_front)
save('3-coupon-mat-corner', C.corner('mat'), up_front)
save('3-coupon-mat-ring', mr, up_front)
save('4-coupon-keyhole', C.keyhole_coupon(), up_back)
save('4-coupon-post-corner', C.post_coupon(), up_back)
save('4-coupon-standoff', C.standoff_coupon(), up_back)
save('5-diffuser-face', F.diffuser('face'), up_front, both)
save('5-diffuser-grid', F.diffuser('grid'), up_front, both)
save('6-mat', F.mat(), up_front)
save('7-back-frame', F.back_frame(), up_back)
save('0-wall-template', C.wall_template(), up_front)
