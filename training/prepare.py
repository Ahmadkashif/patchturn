"""Cuts the road part out of each photo, at the size the detector sees, and writes the labels beside it."""
import io, json, os, sys, threading, zipfile
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
AREA = 832 * 320
ONE = threading.Lock()  # a zip can only be read by one thread at a time
def region(w, h):
    """Top of the road part, as a share of the height. Wide photos: the lower two thirds. Upright ones: the lower 60%."""
    return 1 / 3 if w >= h else .4
def shape(w, h, area=AREA):
    a = w / (h * (1 - region(w, h))); hh = (area / a) ** .5; return max(32, round(hh * a / 32) * 32), max(32, round(hh / 32) * 32)
def cut(im, area=AREA):
    w, h = im.size; t = round(h * region(w, h)); return im.crop((0, t, w, h)).resize(shape(w, h, area), Image.LANCZOS if w > 900 else Image.BICUBIC), t
def boxes(lines, w, h, t, keep):
    """YOLO lines (centre and size) or corners (four points), to centre and size in shares of the road part."""
    out = []
    for l in lines:
        p = [float(x) for x in l.split()]
        if not p or int(p[0]) not in keep: continue
        if len(p) == 9: xs, ys = p[1::2], p[2::2]; x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
        else: x0, x1, y0, y1 = p[1] - p[3] / 2, p[1] + p[3] / 2, p[2] - p[4] / 2, p[2] + p[4] / 2
        k = t / h; y0, y1 = (y0 - k) / (1 - k), (y1 - k) / (1 - k); x0, x1, y0, y1 = max(x0, 0), min(x1, 1), max(y0, 0), min(y1, 1)
        if x1 > x0 and y1 > y0: out.append([(x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0])
    return out
def job(zf, name, out, lines, keep, area):
    with ONE: raw = zf.read(name)
    im = Image.open(io.BytesIO(raw)).convert('RGB'); w, h = im.size; c, t = cut(im, area); c.save(out, quality=93); return {'f': out, 'full': [w, h], 'top': t, 'box': boxes(lines, w, h, t, keep)}
if __name__ == '__main__':
    which, s, D = sys.argv[1:4]; area = int(1.6 * AREA); split = json.load(open(f'{D}/split.json'))[which]; os.makedirs(f'{D}/cut/{which}-{s}', exist_ok=True); rows = []
    if which == 'br':
        z = zipfile.ZipFile(f'{D}/dl/br-{s}.zip'); files = {os.path.basename(n)[:6]: n for n in z.namelist() if n.endswith('.jpg')}
        todo = [(files[i], f'{D}/cut/br-{s}/{i}.jpg', open(f'{D}/br/labels/{s}/{i}.txt').read().splitlines(), {0}) for i in split[s]]
    else:
        z = zipfile.ZipFile(f'{D}/dl/iq.zip'); todo = [(n, f'{D}/cut/iq-{s}/{os.path.basename(n)}', z.read(n.replace('images', 'labels').rsplit('.', 1)[0] + '.txt').decode().splitlines(), {3}) for n in split[s]]
    with ThreadPoolExecutor(4) as ex: rows = list(ex.map(lambda a: job(z, a[0], a[1], a[2], a[3], area), todo))
    json.dump(rows, open(f'{D}/cut/{which}-{s}.json', 'w')); print(which, s, len(rows), 'photos', sum(len(r['box']) for r in rows), 'potholes in', sum(bool(r['box']) for r in rows))
