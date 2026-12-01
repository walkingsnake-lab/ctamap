"""Pictures cut from a folder of render_site.py output, for layouts narrower than the 1440 x 900 shots:

    python3 site_crops.py <dir holding site-*.png>

Writes <dir>/m/m-*.png (each board cropped to its own outline plus a margin; the three clock boards stacked; the two
sizes stacked at one scale) and <dir>/half-stand.png, half-wall.png (the two halves of the desk-or-wall split). Needs
the shots it reads to exist: hero side knob alert radar bus back wait stand wall, the color-* set, phone-clock-1..3,
phone-board, phone-wide."""
import sys, os, numpy as np
from PIL import Image
R = sys.argv[1]; os.makedirs(f'{R}/m', exist_ok=True)
def bbox(n, thr=34, rows=None):
    im = Image.open(f'{R}/site-{n}.png').convert('RGB'); a = np.asarray(im).astype(int)
    m = np.abs(a - a[8, 8]).max(2) > thr
    if rows: m = m[:rows]
    ys, xs = np.where(m); return im, xs.min(), xs.max(), ys.min(), ys.max(), tuple(int(v) for v in a[8, 8])
def crop(n, p=48):
    im, x0, x1, y0, y1, g = bbox(n)
    return im.crop((max(0, x0 - p), max(0, y0 - p), min(1440, x1 + p), min(900, y1 + p))), g
for n, out in (('hero', 'm-hero'), ('side', 'm-side'), ('knob', 'm-knob'), ('alert', 'm-alert'), ('radar', 'm-radar'), ('bus', 'm-bus1'), ('back', 'm-back'),
               ('wait', 'm-wait'), ('stand', 'm-stand'), ('color-green', 'm-cg'), ('color-blue', 'm-cb'), ('color-chocolate', 'm-cc'), ('color-caramel', 'm-ck'), ('color-red', 'm-cr')):
    crop(n)[0].save(f'{R}/m/{out}.png')
cs = [crop(f'phone-clock-{i}', 36) for i in (1, 2, 3)]; w, sw = 1000, 660
ims = [c.resize((sw, round(c.height * sw / c.width)), Image.LANCZOS) for c, _ in cs]
o = Image.new('RGB', (w, sum(i.height for i in ims)), cs[0][1]); y = 0
for k, i in enumerate(ims): o.paste(i, (0 if k % 2 == 0 else w - sw, y)); y += i.height
o.save(f'{R}/m/m-clocks.png')
(b, g), (wd, _) = crop('phone-board', 36), crop('phone-wide', 36)
o = Image.new('RGB', (wd.width, b.height + wd.height), g); o.paste(b, (0, 0)); o.paste(wd, (0, b.height)); o.save(f'{R}/m/m-compare.png')
im, x0, x1, y0, y1, g = bbox('stand', 40); cx = (x0 + x1) // 2; im.crop((cx - 280, 0, cx + 280, 900)).save(f'{R}/half-stand.png')
im, x0, x1, _, _, g = bbox('wall', 40, rows=480); a = np.asarray(im).astype(int); m = np.abs(a - a[8, 8]).max(2) > 40
rows = np.where(m[:, x0:x1].any(1))[0]; cx = (x0 + x1) // 2; xl = max(0, min(1440 - 880, cx - 440))
im.crop((xl, 0, xl + 880, 900)).save(f'{R}/half-wall.png')
im.crop((max(0, x0 - 40), max(0, rows.min() - 40), min(1440, x1 + 40), 760)).save(f'{R}/m/m-wall.png')
print('ok')
