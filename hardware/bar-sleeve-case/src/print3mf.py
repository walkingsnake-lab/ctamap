"""Ready-to-slice 3MFs for Bambu Studio, made from the print set's STLs: one file per plate, each part with its walls,
infill, layer height and filament slot.

    python3 print3mf.py <out dir>                     # every plate of both models, from ../stl
    python3 print3mf.py <out dir> right-end sleeve    # only the plates whose name has one of these words
    python3 print3mf.py <out dir> --128 <dir>         # the 128's STLs from <dir> (a build with V6_SLEEVE_SHRINK set, say)
    python3 print3mf.py <out dir> --64 <dir>

The files are not committed: they are made in seconds, and every write is read back and checked against its STLs (check()).
To change a setting, change PLATES below, not the file.

**How Bambu Studio treats them** (read from its source, 2.08.02 to 2.09.02; the layout opened with its settings in the
owner's copy, Dec 31):
- A 3MF that says it is from Bambu Studio but holds no presets (plates128.py's, Nov 6) is an "invalid config" to 2.08.00 -
  2.08.02, which then wipe every per-object setting but the filament slot. So these don't claim to be, and it may still say
  "not from Bambu Lab" on opening. That is only a note.
- **REGION settings** (walls, infill, layer height...) go in a height range over the whole object, which no version wipes.
  They show under the object as a height range, and are changed there.
- **OBJECT settings** (brim, seam, elephant foot, wall generator) can't go in a range. They are kept from 2.08.03 on.
- **The first layer's height belongs to the whole plate** and can't be in a file without presets: the slicer's own is used.
  Set it by hand where a plate's name says so (the diffuser: 0.24, its face).
- The printer, filaments, temperatures and speeds stay whatever is selected. Slot 1 and 2 are the first two filaments in the
  list; each plate's note says what goes in them."""
import os, sys, zipfile
from xml.etree import ElementTree
from xml.sax.saxutils import quoteattr as q
import numpy as np
import trimesh

HERE = os.path.dirname(os.path.abspath(__file__))
STL = os.path.join(HERE, '..', 'stl')
BED = 256.0
GAP = 6.0                                   # between two objects' brims
REGION = {'wall_loops', 'sparse_infill_density', 'sparse_infill_pattern', 'layer_height', 'top_shell_layers',
          'bottom_shell_layers', 'bottom_surface_pattern'}
OBJECT = {'brim_type', 'brim_width', 'brim_object_gap', 'elefant_foot_compensation', 'seam_position', 'wall_generator'}

BRIM = dict(brim_type='outer_only', brim_width=5, brim_object_gap=0.1)
# README, Print settings, and the split shells' rule (P4-BUILD.md, P3-128-BUILD.md: one fixed 0.16 layer, since variable
# layers banded two halves differently; seam Aligned, scarf off, which is a filament setting)
SHELL2 = dict(wall_loops=4, sparse_infill_density='15%', layer_height=0.16, seam_position='aligned', elefant_foot_compensation=0.15)
SHELL1 = dict(wall_loops=4, sparse_infill_density='15%', layer_height=0.2, seam_position='back', elefant_foot_compensation=0.15)
CHASSIS = dict(wall_loops=4, sparse_infill_density='15%', sparse_infill_pattern='gyroid', layer_height=0.24, top_shell_layers=4,
               bottom_shell_layers=4, bottom_surface_pattern='monotonic', elefant_foot_compensation=0.15)
CLEAT = dict(wall_loops=4, sparse_infill_density='40%', sparse_infill_pattern='gyroid', layer_height=0.24)   # infill open: 40% or solid
DIFFUSER = dict(layer_height=0.2, bottom_surface_pattern='monotonic', elefant_foot_compensation=0, wall_generator='classic')
SOLID = dict(wall_loops=4, sparse_infill_density='100%', layer_height=0.2)

SHELL_PLA, PETG = 'the shell\'s PLA', 'black PETG'


def ob(name, files, st, n=1, turn=0):
    """one object: files [(STL, slot)] in one frame; n copies; turned `turn` degrees on the bed from the STL"""
    return dict(name=name, files=[(f, s) for f, s in files], st=st, n=n, turn=turn)


# {model: [(file name, {slot: filament}, note, objects)]}, in the order to print them
PLATES = {
    '128': [
        ('128-coupon-right-end', {1: SHELL_PLA}, 'measure its height (113.3 as drawn) before the sleeves',
         [ob('Right-end coupon', [('coupons/coupon-p3x2-v6-right-end-B-walnut', 1)], SHELL2)]),
        ('128-coupon-seam', {1: SHELL_PLA}, '',
         [ob('Seam coupon A', [('coupons/coupon-p3x2-v6-seam-A-walnut', 1)], {**SHELL2, **BRIM}),
          ob('Seam coupon B', [('coupons/coupon-p3x2-v6-seam-B-walnut', 1)], {**SHELL2, **BRIM}),
          ob('Seam coupon key', [('coupons/coupon-p3x2-v6-seam-key-pla', 1)], SOLID)]),
        ('128-coupon-underside', {1: SHELL_PLA}, '',
         [ob('Underside coupon', [('coupons/coupon-p3x2-v6-underside-B-walnut', 1)], {**SHELL2, **BRIM})]),
        ('128-coupon-seam-posts', {1: PETG}, 'measure its height on the board (106.8 as drawn): the PETG\'s shrink',
         [ob('Seam-posts coupon', [('coupons/coupon-p3x2-v6-seam-posts-black', 1)], CHASSIS)]),
        ('128-diffusers-first-layer-0.24', {1: 'dark gray PETG', 2: PETG}, 'SET THE INITIAL LAYER HEIGHT TO 0.24 (the face)',
         [ob('Diffuser half (first layer 0.24)', [('p3x2-v6-diffuser-thinwall-face024-A-black', 2),
                                                  ('p3x2-v6-diffuser-thinwall-face024-A-face', 1)], DIFFUSER, n=2)]),
        ('128-chassis-right', {1: PETG, 2: 'translucent PETG'}, '',
         [ob('Chassis, right piece', [('p3x2-v6-chassis-right-black', 1), ('p3x2-v6-chassis-right-window-translucent', 2)], CHASSIS)]),
        ('128-chassis-spine', {1: PETG}, '', [ob('Chassis spine', [('p3x2-v6-chassis-spine-black', 1)], CHASSIS)]),
        ('128-case-cleats', {1: PETG}, 'infill is open: 40% here, or 100%',
         [ob('Case cleat', [('p3x2-v6-cleat-case-black-x2', 1)], {**CLEAT, **BRIM, 'seam_position': 'back'}, n=2, turn=180)]),
        ('128-wall-cleat', {1: PETG}, 'main nozzle only (243 mm square)', [ob('Wall cleat', [('p3x2-v6-cleat-wall-black', 1)], CLEAT)]),
        ('128-collar-and-seam-keys', {1: SHELL_PLA}, '',
         [ob('Seam key, top', [('p3x2-v6-seam-key-top-pla', 1)], SOLID), ob('Seam key, bottom', [('p3x2-v6-seam-key-bottom-pla', 1)], SOLID),
          ob('Encoder collar', [('p3x2-v6-encoder-collar-pla', 1)], SOLID)]),
        ('128-knob', {1: 'the knob\'s PLA'}, 'the printed knob', [ob('Knob', [('p3x2-v6-knob-pla', 1)], SOLID)]),
        ('128-sleeve-A', {1: SHELL_PLA}, 'after the right-end coupon is measured', [ob('Sleeve half A', [('p3x2-v6-sleeve-A-walnut', 1)], {**SHELL2, **BRIM})]),
        ('128-sleeve-B', {1: SHELL_PLA}, 'after the right-end coupon is measured', [ob('Sleeve half B', [('p3x2-v6-sleeve-B-walnut', 1)], {**SHELL2, **BRIM})]),
    ],
    '64': [
        ('64-diffuser', {1: 'white PETG', 2: PETG}, 'initial layer height 0.2 (the face)',
         [ob('Diffuser', [('p3-v6-diffuser-grid-black', 2), ('p3-v6-diffuser-face-white', 1)], DIFFUSER)]),
        ('64-chassis', {1: PETG, 2: 'translucent PETG'}, '',
         [ob('Chassis', [('p3-v6-chassis-black', 1), ('p3-v6-chassis-window-translucent', 2)], CHASSIS)]),
        ('64-case-cleat', {1: PETG}, 'infill is open: 40% here, or 100%',
         [ob('Case cleat', [('p3-v6-cleat-case-black', 1)], {**CLEAT, **BRIM, 'seam_position': 'back'}, turn=180)]),
        ('64-wall-cleat', {1: PETG}, '', [ob('Wall cleat', [('p3-v6-cleat-wall-black', 1)], CLEAT)]),
        ('64-collar', {1: SHELL_PLA}, '', [ob('Encoder collar', [('p3-v6-encoder-collar-pla', 1)], SOLID)]),
        ('64-knob', {1: 'the knob\'s PLA'}, 'the printed knob', [ob('Knob', [('p3-v6-knob-pla', 1)], SOLID)]),
        # turned so its bottom right corner (seen from the front) faces the back of the bed, where the seam goes
        ('64-sleeve', {1: SHELL_PLA}, 'variable layer height, if wanted, is turned on in the slicer',
         [ob('Sleeve', [('p3-v6-sleeve-walnut', 1)], {**SHELL1, **BRIM}, turn=135)]),
    ],
}
SETS = {'128': 'p3x2-v6', '64': 'p3-v6'}

XML = '<?xml version="1.0" encoding="UTF-8"?>'
NS = 'http://schemas.microsoft.com/3dmanufacturing/core/2015/02'
TYPES = (XML + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
         '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
         '<Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>'
         '<Default Extension="config" ContentType="application/xml"/><Default Extension="xml" ContentType="application/xml"/></Types>')
RELS = (XML + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="model" '
        'Target="/3D/3dmodel.model" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>')


def load(path):
    t = trimesh.load(path)
    t.merge_vertices()
    assert t.is_watertight, f'{path}: not watertight'
    return t


def brim(o):
    return o['st'].get('brim_width', 0) + o['st'].get('brim_object_gap', 0)


def lay_out(objs, stls):
    """[(object, [(part name, mesh in bed coordinates, slot)])]: rows across the bed, the lot centred"""
    items, x, y, row, w = [], 0.0, 0.0, 0.0, 0.0
    for o in objs:
        for _ in range(o['n']):
            ps = []
            for f, slot in o['files']:
                m = stls[f].copy()
                m.apply_transform(trimesh.transformations.rotation_matrix(np.radians(o['turn']), [0, 0, 1]))
                ps.append([os.path.basename(f), m, slot])
            lo, hi = np.min([m.bounds[0] for _, m, _ in ps], axis=0), np.max([m.bounds[1] for _, m, _ in ps], axis=0)
            b, (dx, dy) = brim(o), (hi - lo)[:2]
            if x and x + dx + 2 * b > BED:
                x, y, row = 0.0, y + row + GAP, 0.0
            for p in ps:
                p[1].apply_translation([x + b - lo[0], y + b - lo[1], -lo[2]])
            x, row = x + dx + 2 * b + GAP, max(row, dy + 2 * b)
            w = max(w, x - GAP)
            items.append((o, [tuple(p) for p in ps]))
    for _, ps in items:
        for _, m, _ in ps:
            m.apply_translation([(BED - w) / 2, (BED - y - row) / 2, 0.0])
    return items


def write(path, items):
    res, build, conf, ranges, oid = [], [], [], [], 1
    for k, (o, ps) in enumerate(items, 1):                          # height ranges go by the object's place in the file, from 1
        ids = []
        for n, m, _ in ps:
            oid += 1
            ids.append(oid)
            res.append(f'<object id="{oid}" name={q(n if len(ps) > 1 else o["name"])} type="model"><mesh><vertices>'
                       + ''.join(f'<vertex x="{a:.6f}" y="{b:.6f}" z="{c:.6f}"/>' for a, b, c in m.vertices) + '</vertices><triangles>'
                       + ''.join(f'<triangle v1="{a}" v2="{b}" v3="{c}"/>' for a, b, c in m.faces) + '</triangles></mesh></object>')
        if len(ps) > 1:
            oid += 1
            res.append(f'<object id="{oid}" name={q(o["name"])} type="model"><components>'
                       + ''.join(f'<component objectid="{i}"/>' for i in ids) + '</components></object>')
        build.append(f'<item objectid="{oid}"/>')
        conf.append(f'<object id="{oid}"><metadata key="name" value={q(o["name"])}/><metadata key="extruder" value="{ps[0][2]}"/>'
                    + ''.join(f'<metadata key="{a}" value={q(str(v))}/>' for a, v in o['st'].items() if a != 'layer_height')
                    + ''.join(f'<part id="{i}" subtype="normal_part"><metadata key="name" value={q(n)}/><metadata key="extruder" value="{s}"/></part>'
                              for i, (n, _, s) in zip(ids, ps)) + '</object>')
        top = np.ceil(max(m.bounds[1][2] for _, m, _ in ps)) + 1
        ranges.append(f'<object id="{k}"><range min_z="0" max_z="{top:.0f}"><option opt_key="extruder">0</option>'      # 0: the parts' own
                      + ''.join(f'<option opt_key="{a}">{v}</option>' for a, v in o['st'].items() if a in REGION) + '</range></object>')
    files = {'[Content_Types].xml': TYPES, '_rels/.rels': RELS,
             'Metadata/model_settings.config': f'{XML}<config>{"".join(conf)}</config>',
             'Metadata/layer_config_ranges.xml': f'{XML}<objects>{"".join(ranges)}</objects>',
             '3D/3dmodel.model': f'{XML}<model unit="millimeter" xmlns="{NS}"><resources>{"".join(res)}</resources><build>{"".join(build)}</build></model>'}
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as z:      # fixed timestamps: a file only changes with its parts
        for n, s in files.items():
            z.writestr(zipfile.ZipInfo(n, date_time=(2026, 1, 1, 0, 0, 0)), s, compress_type=zipfile.ZIP_DEFLATED)


def check(path, objs, stls):
    """Read the file back as the slicer does and hold it against the STLs and PLATES. Returns [problem]."""
    bad, n = [], '{' + NS + '}'
    with zipfile.ZipFile(path) as z:
        root, conf, rng = (ElementTree.fromstring(z.read(f)) for f in ('3D/3dmodel.model', 'Metadata/model_settings.config', 'Metadata/layer_config_ranges.xml'))
    if any(m.get('name') == 'Application' for m in root.iter(n + 'metadata')):
        bad.append('names an application: Bambu Studio would look for presets')
    obj = {o.get('id'): o for o in root.iter(n + 'object')}
    want = [o for o in objs for _ in range(o['n'])]
    built = [obj[i.get('objectid')] for i in root.iter(n + 'item')]
    if len(built) != len(want):
        return bad + [f'{len(built)} objects, not {len(want)}']
    boxes = []
    for k, (o, e) in enumerate(zip(want, built), 1):
        nm = f'{o["name"]} ({k})'
        ids = [c.get('objectid') for c in e.iter(n + 'component')] or [e.get('id')]
        c = next((c for c in conf if c.get('id') == e.get('id')), None)
        r = next((r for r in rng if r.get('id') == str(k)), None)
        if c is None or r is None or len(ids) != len(o['files']):
            bad.append(f'{nm}: settings or parts missing')
            continue
        ms, frame = [], None
        for i, (f, slot) in zip(ids, o['files']):
            v = np.array([[float(p.get(a)) for a in 'xyz'] for p in obj[i].iter(n + 'vertex')])
            t = np.array([[int(p.get(a)) for a in ('v1', 'v2', 'v3')] for p in obj[i].iter(n + 'triangle')])
            m = trimesh.Trimesh(v, t, process=False)
            s = stls[f].copy()
            s.apply_transform(trimesh.transformations.rotation_matrix(np.radians(o['turn']), [0, 0, 1]))
            d = m.bounds - s.bounds
            frame = d[0] if frame is None else frame
            if not m.is_watertight or abs(m.volume - s.volume) > 0.05 or np.abs(d - frame).max() > 1e-3:
                bad.append(f'{nm}: {f} is not its STL (volume {m.volume:.2f} / {s.volume:.2f}, moved {np.round(d, 3).tolist()})')
            part = next((p for p in c.iter('part') if p.get('id') == i), None)
            if part is None or part.find("metadata[@key='extruder']").get('value') != str(slot):
                bad.append(f'{nm}: {f} is not on filament {slot}')
            ms.append(m)
        lo, hi = np.min([m.bounds[0] for m in ms], axis=0), np.max([m.bounds[1] for m in ms], axis=0)
        if abs(lo[2]) > 1e-4:
            bad.append(f'{nm}: {lo[2]:.3f} off the bed')
        b = brim(o)
        if (lo[:2] - b).min() < -1e-6 or (hi[:2] + b).max() > BED + 1e-6:
            bad.append(f'{nm}: over the bed\'s edge with its brim ({np.round(lo[:2] - b, 1).tolist()} to {np.round(hi[:2] + b, 1).tolist()})')
        for m2, lo2, hi2, b2 in boxes:
            if max((lo2 - hi)[:2].max(), (lo - hi2)[:2].max()) < b + b2 + GAP - 1e-3:
                bad.append(f'{nm}: too close to {m2}')
        boxes.append((nm, lo, hi, b))
        g = r.find('range')
        got = {x.get('opt_key'): x.text for x in g}
        own = {x.get('key'): x.get('value') for x in c.findall('metadata')}
        if float(g.get('min_z')) != 0 or float(g.get('max_z')) < hi[2]:
            bad.append(f'{nm}: the height range stops short of its top')
        if 'layer_height' not in got or got.get('extruder') != '0':
            bad.append(f'{nm}: a height range needs a layer height, and extruder 0')
        for a, v in o['st'].items():
            if a not in REGION | OBJECT:
                bad.append(f'{nm}: {a} is not a setting these files can carry')
            elif a in REGION and got.get(a) != str(v):
                bad.append(f'{nm}: {a} {v} is not in the height range')
            elif a in OBJECT and own.get(a) != str(v):
                bad.append(f'{nm}: {a} {v} is not on the object')
    return bad


def main(argv):
    dirs = {m: os.path.join(STL, d) for m, d in SETS.items()}
    for m in dirs:
        if f'--{m}' in argv:
            i = argv.index(f'--{m}')
            dirs[m] = argv[i + 1]
            del argv[i:i + 2]
    if not argv:
        sys.exit(__doc__)
    out, words = argv[0], argv[1:]
    os.makedirs(out, exist_ok=True)
    fails = made = 0
    for m, plates in PLATES.items():
        for name, slots, note, objs in plates:
            if words and not any(w in name for w in words):
                continue
            stls = {f: load(os.path.join(dirs[m], f + '.stl')) for o in objs for f, _ in o['files']}
            path = os.path.join(out, name + '.3mf')
            write(path, lay_out(objs, stls))
            bad = check(path, objs, stls)
            made, fails = made + 1, fails + bool(bad)
            print(f'{"FAIL" if bad else "ok  "} {name}.3mf: ' + ', '.join(f'{s} = {f}' for s, f in slots.items()) + (f'. {note}' if note else ''))
            for b in bad:
                print('       ' + b)
    print(f'{made} files, {fails} failed')
    return 1 if fails or not made else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
